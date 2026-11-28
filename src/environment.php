<?php
/** 檢查這台電腦能不能呼叫 Google 翻譯。不會傳送金鑰或任何文字。 */
function checkEnvironment(string $root, bool $hasKey): array
{
    $result = [
        'php' => PHP_VERSION,
        'curl' => function_exists('curl_init'),
        'storageWritable' => canWrite($root . '/storage/usage.json'),
        'hasApiKey' => $hasKey,
        'googleReachable' => false,
        'connectionError' => null,
    ];
    if ($result['curl']) {
        $ch = curl_init('https://translation.googleapis.com/language/translate/v2');
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => 8,
        ] + trustedCertificateOptions());
        // 沒帶金鑰會被拒絕，但只要收到回應就代表網路與 SSL 憑證正常
        if (curl_exec($ch) === false) {
            $result['connectionError'] = curl_error($ch);
        } else {
            $result['googleReachable'] = true;
        }
    }
    return $result;
}

/** 實際開檔測試。Windows 上 is_writable() 對資料夾的判斷不一定準確 */
function canWrite(string $file): bool
{
    $handle = @fopen($file, 'c');
    if ($handle === false) {
        return false;
    }
    fclose($handle);
    return true;
}
