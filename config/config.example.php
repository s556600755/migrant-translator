<?php
// 使用方式：把本檔複製一份，改名為 config.php，再填入金鑰。
// config.php 放在 public 之外，瀏覽器讀不到；也不要上傳到 GitHub。
return [
    // Google Cloud Translation API 金鑰。留空就是「示範模式」。
    'google_api_key' => '',

    // 每月最多送出的字元數。超過就停止翻譯，避免產生費用。
    'monthly_char_limit' => 450000,

    // 同一個 IP 每分鐘最多幾次翻譯
    'requests_per_minute' => 30,
];
