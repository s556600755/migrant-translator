// 語音功能集中在這個檔案：瀏覽器用 Web Speech API，APK 用手機原生功能。
// 兩種實作提供相同的方法，其他程式不用分辨自己在哪裡執行。
window.Speech = window.NativeSpeech ? (() => {
  const native = window.NativeSpeech;
  let current = null;
  let sequence = 0;

  // Android 端辨識有進展時會呼叫這個函式
  window.onNativeSpeech = (id, type, value) => {
    if (!current || current.id !== id) return; // 舊的收音結果直接忽略
    const { handlers } = current;
    if (type === 'partial') {
      handlers.onInterim(value);
      return;
    }
    current = null;
    if (type === 'done') handlers.onDone(value.trim());
    else handlers.onError(value);
  };

  return {
    isNative: true,
    canListen: native.isAvailable(),
    listen(lang, handlers) {
      current = { id: ++sequence, handlers };
      native.start(lang, current.id);
    },
    stop: () => native.stop(),
    abort() {
      current = null;
      native.cancel();
    },
    speak: (text, language) => native.speak(text, language.speech),
    unlock() {},
    silence: () => native.silence()
  };
})() : (() => {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const synth = window.speechSynthesis;
  let current = null; // 目前進行中的辨識
  let unlocked = false;

  if (synth) synth.getVoices(); // 有些瀏覽器要先呼叫一次才會載入聲音清單

  /** 開始聽一句話。handlers：onInterim(文字)、onDone(文字)、onError(代碼) */
  function listen(lang, handlers) {
    abort();
    const rec = new Recognition();
    const session = { rec, cancelled: false };
    let finalText = '';
    let interimText = '';
    let errorCode = null;

    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;

    rec.onresult = (event) => {
      finalText = '';
      interimText = '';
      for (const result of event.results) {
        if (result.isFinal) finalText += result[0].transcript;
        else interimText += result[0].transcript;
      }
      if (!session.cancelled) handlers.onInterim(finalText + interimText);
    };
    rec.onerror = (event) => { errorCode = event.error; };
    rec.onend = () => {
      if (session.cancelled) return;
      current = null;
      if (errorCode && errorCode !== 'no-speech') handlers.onError(errorCode);
      else handlers.onDone((finalText + interimText).trim());
    };

    current = session;
    try {
      rec.start();
    } catch (error) {
      current = null;
      handlers.onError('start-failed');
    }
  }

  /** 說完了：停止收音，仍會回傳結果 */
  function stop() {
    current?.rec.stop();
  }

  /** 放棄這次收音，不回傳結果 */
  function abort() {
    if (!current) return;
    current.cancelled = true;
    current.rec.abort();
    current = null;
  }

  function findVoice(prefixes) {
    const voices = synth.getVoices();
    for (const prefix of prefixes) {
      const voice = voices.find((v) => {
        const code = v.lang.toLowerCase().replace(/_/g, '-');
        return code === prefix || code.startsWith(prefix + '-');
      });
      if (voice) return voice;
    }
    return null;
  }

  /** iPhone 規定第一次朗讀要在使用者點擊時發生，先播一段空白解鎖 */
  function unlock() {
    if (!synth || unlocked) return;
    unlocked = true;
    synth.speak(new SpeechSynthesisUtterance(''));
  }

  /** 朗讀文字。沒有對應語言的聲音時回傳 false，避免用錯誤語言亂唸 */
  function speak(text, language) {
    if (!synth) return false;
    const voice = findVoice(language.voices);
    if (!voice && synth.getVoices().length > 0) return false;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = voice ? voice.lang : language.speech;
    if (voice) utterance.voice = voice;
    utterance.rate = 0.95;
    synth.speak(utterance);
    return true;
  }

  return {
    isNative: false,
    canListen: Boolean(Recognition),
    listen, stop, abort, speak, unlock,
    silence: () => synth?.cancel()
  };
})();
