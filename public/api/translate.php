<?php
// 前端呼叫的唯一入口。GET：查詢目前模式；POST：翻譯。
declare(strict_types=1);

$root = dirname(__DIR__, 2);
require $root . '/src/Translator.php';
require $root . '/src/UsageLimiter.php';
require $root . '/src/TranslationService.php';

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function respond(int $status, array $body): never
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $configFile = $root . '/config/config.php';
    $config = is_file($configFile) ? require $configFile : require $root . '/config/config.example.php';
    $apiKey = trim((string) ($config['google_api_key'] ?? ''));
    $demo = $apiKey === '';
    $phrases = require $root . '/src/demo_phrases.php';

    // 環境檢查：只開放本機，網址加上 ?check=1
    if ($_SERVER['REQUEST_METHOD'] === 'GET' && isset($_GET['check'])) {
        if (!in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)) {
            respond(403, ['error' => '只能在架設伺服器的電腦上檢查。']);
        }
        require $root . '/src/environment.php';
        respond(200, checkEnvironment($root, $apiKey !== ''));
    }

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        respond(200, ['mode' => $demo ? 'demo' : 'google', 'samples' => $demo ? $phrases : []]);
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        respond(405, ['error' => '不支援的請求方式。']);
    }
    // 要求 JSON 格式，其他網站的表單就無法偷偷呼叫
    if (!str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) {
        respond(415, ['error' => '請用 JSON 格式傳送。']);
    }
    $input = json_decode((string) file_get_contents('php://input', false, null, 0, 10000), true);
    if (!is_array($input)) {
        respond(400, ['error' => '資料格式錯誤。']);
    }

    $limiter = null;
    if (!$demo) {
        $limiter = new UsageLimiter(
            $root . '/storage/usage.json',
            (int) ($config['monthly_char_limit'] ?? 450000),
            (int) ($config['requests_per_minute'] ?? 30),
        );
        $limiter->hit($_SERVER['REMOTE_ADDR'] ?? 'unknown');
    }

    $service = new TranslationService(
        $demo ? new DemoTranslator($phrases) : new GoogleTranslator($apiKey),
        require $root . '/src/languages.php',
        $limiter,
    );
    respond(200, $service->handle($input) + ['mode' => $demo ? 'demo' : 'google']);
} catch (TranslateException $e) {
    respond($e->status, ['error' => $e->getMessage()]);
} catch (Throwable $e) {
    error_log((string) $e);
    respond(500, ['error' => '伺服器發生錯誤。']);
}
