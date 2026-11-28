<?php
/** 用一個 JSON 檔記錄用量：每分鐘次數（依 IP）與每月總字元數 */
class UsageLimiter
{
    public function __construct(
        private string $file,
        private int $monthlyCharLimit,
        private int $requestsPerMinute,
    ) {
    }

    public function hit(string $ip, ?int $now = null): void
    {
        $now ??= time();
        $this->update(function (array $data) use ($ip, $now) {
            $minute = intdiv($now, 60);
            if (($data['minute'] ?? null) !== $minute) {
                $data['minute'] = $minute;
                $data['hits'] = [];
            }
            $key = hash('sha256', $ip); // 不直接保存 IP
            $count = ($data['hits'][$key] ?? 0) + 1;
            if ($count > $this->requestsPerMinute) {
                throw new TranslateException('操作太頻繁，請一分鐘後再試。', 429);
            }
            $data['hits'][$key] = $count;
            return $data;
        });
    }

    /** 送出翻譯「之前」先預扣字元數，超過上限就不送出 */
    public function reserve(int $chars, ?int $now = null): void
    {
        $month = date('Y-m', $now ?? time());
        $this->update(function (array $data) use ($chars, $month) {
            if (($data['month'] ?? null) !== $month) {
                $data['month'] = $month;
                $data['chars'] = 0;
            }
            if ($data['chars'] + $chars > $this->monthlyCharLimit) {
                throw new TranslateException('本月翻譯字數已達上限。', 429);
            }
            $data['chars'] += $chars;
            return $data;
        });
    }

    private function update(callable $change): void
    {
        $handle = @fopen($this->file, 'c+');
        if ($handle === false) {
            throw new TranslateException('無法寫入 storage 資料夾，請檢查權限。', 500);
        }
        try {
            flock($handle, LOCK_EX); // 鎖住檔案，避免同時寫入
            $data = json_decode(stream_get_contents($handle) ?: '[]', true) ?: [];
            $data = $change($data);
            ftruncate($handle, 0);
            rewind($handle);
            fwrite($handle, json_encode($data));
        } finally {
            flock($handle, LOCK_UN);
            fclose($handle);
        }
    }
}
