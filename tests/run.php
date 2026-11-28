<?php
// 執行：php tests/run.php（不會連網，也不會花費翻譯額度）
$root = dirname(__DIR__);
require $root . '/src/Translator.php';
require $root . '/src/UsageLimiter.php';
require $root . '/src/TranslationService.php';

$failed = 0;
function check(string $name, bool $ok): void
{
    global $failed;
    $failed += $ok ? 0 : 1;
    echo ($ok ? '通過 ' : '失敗 ') . $name . PHP_EOL;
}
function status(callable $fn): int
{
    try {
        $fn();
        return 200;
    } catch (TranslateException $e) {
        return $e->status;
    }
}

$languages = require $root . '/src/languages.php';
$phrases = require $root . '/src/demo_phrases.php';
$demo = new TranslationService(new DemoTranslator($phrases), $languages);

foreach (array_diff($languages, ['zh-TW']) as $lang) {
    foreach ($phrases as $i => $p) {
        $a = $demo->handle(['text' => $p['zh-TW'], 'source' => 'zh-TW', 'target' => $lang]);
        $b = $demo->handle(['text' => $p[$lang], 'source' => $lang, 'target' => 'zh-TW']);
        check("示範例句 $i 雙向 $lang", $a['translation'] === $p[$lang] && $a['back'] === $p['zh-TW']
            && $b['translation'] === $p['zh-TW']);
    }
}
check('示範模式忽略標點', $demo->handle(['text' => '你吃飯了嗎', 'source' => 'zh-TW', 'target' => 'id'])['translation'] === 'Kamu sudah makan?');
check('示範模式不亂翻', status(fn () => $demo->handle(['text' => '藥一天吃三次', 'source' => 'zh-TW', 'target' => 'id'])) === 422);
check('空字串', status(fn () => $demo->handle(['text' => '  ', 'source' => 'zh-TW', 'target' => 'id'])) === 400);
check('超過字數', status(fn () => $demo->handle(['text' => str_repeat('好', 501), 'source' => 'zh-TW', 'target' => 'id'])) === 400);
check('不支援語言', status(fn () => $demo->handle(['text' => 'a', 'source' => 'zh-TW', 'target' => 'xx'])) === 400);
check('相同語言', status(fn () => $demo->handle(['text' => 'a', 'source' => 'id', 'target' => 'id'])) === 400);
check('型別錯誤', status(fn () => $demo->handle(['text' => ['a'], 'source' => 'zh-TW', 'target' => 'id'])) === 400);

// 用假的 HTTP 函式測 Google 翻譯器
$sent = [];
$google = new GoogleTranslator('KEY123', function ($url, $headers, $body) use (&$sent) {
    $sent = compact('url', 'headers', 'body');
    return [200, '{"data":{"translations":[{"translatedText":"Halo"}]}}'];
});
check('Google 回應解析', $google->translate('你好', 'zh-TW', 'id') === 'Halo');
check('金鑰不在網址', !str_contains($sent['url'], 'KEY123') && in_array('X-goog-api-key: KEY123', $sent['headers'], true));
check('純文字格式', json_decode($sent['body'], true)['format'] === 'text');
$bad = new GoogleTranslator('x', fn () => [403, '{"error":{}}']);
check('Google 錯誤轉成訊息', status(fn () => $bad->translate('a', 'zh-TW', 'id')) === 502);

$file = tempnam(sys_get_temp_dir(), 'usage');
$limiter = new UsageLimiter($file, 10, 2);
$limiter->reserve(8, 1000);
check('超過每月上限', status(fn () => $limiter->reserve(3, 1000)) === 429);
check('剛好到上限', status(fn () => $limiter->reserve(2, 1000)) === 200);
check('換月歸零', status(fn () => $limiter->reserve(10, 1000 + 40 * 86400)) === 200);
$limiter->hit('1.1.1.1', 60);
$limiter->hit('1.1.1.1', 61);
check('每分鐘次數限制', status(fn () => $limiter->hit('1.1.1.1', 62)) === 429);
check('下一分鐘恢復', status(fn () => $limiter->hit('1.1.1.1', 125)) === 200);

// 回譯超過上限時，仍回傳翻譯結果
$tight = new TranslationService($google, $languages, new UsageLimiter(tempnam(sys_get_temp_dir(), 'u'), 2, 9));
$r = $tight->handle(['text' => '你好', 'source' => 'zh-TW', 'target' => 'id']);
check('回譯失敗仍有譯文', $r['translation'] === 'Halo' && $r['back'] === null && $r['backError'] !== null);
unlink($file);

echo $failed === 0 ? "全部通過\n" : "有 $failed 項失敗\n";
exit($failed === 0 ? 0 : 1);
