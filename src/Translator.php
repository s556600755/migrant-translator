<?php
class TranslateException extends RuntimeException
{
    public function __construct(string $message, public readonly int $status = 502)
    {
        parent::__construct($message);
    }
}

/**
 * Windows 版 PHP 常常沒有設定 SSL 憑證清單，改用 Windows 系統內建的憑證。
 * 憑證驗證仍然開啟，千萬不要用關閉 SSL 驗證的方式解決。
 */
function trustedCertificateOptions(): array
{
    if (PHP_OS_FAMILY === 'Windows' && defined('CURLSSLOPT_NATIVE_CA')) {
        return [CURLOPT_SSL_OPTIONS => CURLSSLOPT_NATIVE_CA];
    }
    return [];
}

interface Translator
{
    public function translate(string $text, string $source, string $target): string;
}

/** 呼叫 Google Cloud Translation API（Basic / v2） */
class GoogleTranslator implements Translator
{
    /** @var callable(string $url, array $headers, string $body): array{0:int,1:string} */
    private $http;

    public function __construct(private string $apiKey, ?callable $http = null)
    {
        $this->http = $http ?? [$this, 'curlPost'];
    }

    public function translate(string $text, string $source, string $target): string
    {
        $body = json_encode(
            ['q' => $text, 'source' => $source, 'target' => $target, 'format' => 'text'],
            JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR
        );
        // 金鑰放在標頭而不是網址，避免被記錄在伺服器 log
        [$status, $response] = ($this->http)(
            'https://translation.googleapis.com/language/translate/v2',
            ['Content-Type: application/json', 'X-goog-api-key: ' . $this->apiKey],
            $body
        );
        $data = json_decode($response, true);
        $result = $data['data']['translations'][0]['translatedText'] ?? null;

        if ($status !== 200 || !is_string($result)) {
            error_log('Google Translate error ' . $status . ': ' . substr($response, 0, 500));
            throw new TranslateException(
                $status === 400 || $status === 403
                    ? '翻譯服務拒絕請求，請檢查 API 金鑰與是否已啟用 Cloud Translation API。'
                    : '翻譯服務暫時無法使用（代碼 ' . $status . '）。'
            );
        }
        return $result;
    }

    private function curlPost(string $url, array $headers, string $body): array
    {
        if (!function_exists('curl_init')) {
            throw new TranslateException('PHP 沒有啟用 curl 擴充功能，請在 php.ini 開啟。', 500);
        }
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_POSTFIELDS => $body,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => 10,
        ] + trustedCertificateOptions());
        $response = curl_exec($ch);
        if ($response === false) {
            error_log('curl error: ' . curl_error($ch));
            throw new TranslateException('連不上翻譯服務，請檢查網路。');
        }
        return [(int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE), $response];
    }
}

/** 沒有金鑰時使用：只認得固定例句，其他句子一律回報無法翻譯（不亂猜） */
class DemoTranslator implements Translator
{
    public function __construct(private array $phrases)
    {
    }

    public function translate(string $text, string $source, string $target): string
    {
        $wanted = self::normalize($text);
        foreach ($this->phrases as $phrase) {
            if (self::normalize($phrase[$source]) === $wanted) {
                return $phrase[$target];
            }
        }
        throw new TranslateException('示範模式只能翻譯畫面上的例句。填入 API 金鑰後才能翻譯任意內容。', 422);
    }

    private static function normalize(string $s): string
    {
        $s = preg_replace('/[\p{P}\s]+/u', '', $s);
        return function_exists('mb_strtolower') ? mb_strtolower($s, 'UTF-8') : strtolower($s);
    }
}
