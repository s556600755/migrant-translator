<?php
/** 檢查輸入、翻譯、回譯 */
class TranslationService
{
    public const MAX_CHARS = 500;

    public function __construct(
        private Translator $translator,
        private array $languages,
        private ?UsageLimiter $limiter = null, // 示範模式不計用量
    ) {
    }

    public function handle(array $input): array
    {
        $text = is_string($input['text'] ?? null) ? trim($input['text']) : '';
        $source = $input['source'] ?? null;
        $target = $input['target'] ?? null;

        if ($text === '') {
            throw new TranslateException('沒有要翻譯的內容。', 400);
        }
        if (self::length($text) > self::MAX_CHARS) {
            throw new TranslateException('一次最多 ' . self::MAX_CHARS . ' 字，請分段說。', 400);
        }
        if (!in_array($source, $this->languages, true)
            || !in_array($target, $this->languages, true)
            || $source === $target) {
            throw new TranslateException('不支援的語言組合。', 400);
        }

        $this->limiter?->reserve(self::length($text));
        $translation = $this->translator->translate($text, $source, $target);

        // 回譯失敗不應該讓整次翻譯失敗，改成回傳 null 並附上原因
        $back = null;
        $backError = null;
        try {
            $this->limiter?->reserve(self::length($translation));
            $back = $this->translator->translate($translation, $target, $source);
        } catch (TranslateException $e) {
            $backError = $e->getMessage();
        }

        return ['translation' => $translation, 'back' => $back, 'backError' => $backError];
    }

    private static function length(string $s): int
    {
        return (int) preg_match_all('/./us', $s);
    }
}
