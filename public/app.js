(() => {
  const API = 'api/translate.php';
  const LANGS = window.LANGUAGES;
  const $ = (selector, root = document) => root.querySelector(selector);

  const partnerSelect = $('#partner');
  const confirmBox = $('#confirm');
  const flipBox = $('#flip');
  const notice = $('#notice');

  let requestId = 0;       // 每次新操作加一，舊的回應就會被忽略
  let listeningSide = null;
  let samples = [];

  // ---------- 偏好設定（瀏覽器不允許儲存時就略過） ----------
  function load(key, fallback) {
    try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, value); } catch { /* 略過 */ }
  }

  // ---------- 建立上下兩個面板 ----------
  function createSide(id, lang) {
    const root = document.getElementById(id);
    root.append($('#panel-template').content.cloneNode(true));
    const side = {
      id, lang, root, spoken: '', pending: null,
      label: $('.label', root), main: $('.main', root),
      back: $('.back', root), backLabel: $('.back-label', root), backText: $('.back-text', root),
      status: $('.status', root), samples: $('.samples', root),
      confirmRow: $('.confirm-row', root), send: $('.send', root), cancel: $('.cancel', root),
      form: $('.typing', root), input: $('.typing input', root), submit: $('.typing button', root),
      typeToggle: $('.type-toggle', root), mic: $('.mic', root), replay: $('.replay', root)
    };

    side.mic.addEventListener('click', () => toggleMic(side));
    side.typeToggle.addEventListener('click', () => {
      side.form.hidden = !side.form.hidden;
      if (!side.form.hidden) side.input.focus();
    });
    side.form.addEventListener('submit', (event) => {
      event.preventDefault();
      const text = side.input.value.trim();
      if (!text) return;
      side.input.value = '';
      side.form.hidden = true;
      stopListening();
      Speech.unlock();
      translate(side, text);
    });
    side.send.addEventListener('click', () => {
      const result = side.pending;
      if (!result) return;
      clearPending(side);
      deliver(side, result);
    });
    side.cancel.addEventListener('click', () => {
      clearPending(side);
      setStatus(side, text(side).cancelled);
    });
    side.replay.addEventListener('click', () => say(side, side.spoken));
    return side;
  }

  const me = createSide('me', 'zh-TW');
  const them = createSide('them', 'id');
  const other = (side) => (side === me ? them : me);
  const text = (side) => LANGS[side.lang].ui;

  // ---------- 畫面更新 ----------
  function setStatus(side, message, isError = false) {
    side.status.textContent = message;
    side.status.classList.toggle('error', isError);
  }

  function show(side, label, main) {
    side.label.textContent = label;
    side.main.textContent = main;
    side.main.classList.remove('interim');
    side.back.hidden = true;
  }

  function clearPending(side) {
    side.pending = null;
    side.confirmRow.hidden = true;
  }

  function setMic(side, listening) {
    side.mic.classList.toggle('listening', listening);
    side.mic.textContent = listening ? text(side).stop : text(side).mic;
  }

  function resetSide(side) {
    const ui = text(side);
    side.root.lang = LANGS[side.lang].speech;
    show(side, '', '');
    clearPending(side);
    setStatus(side, ui.hint);
    setMic(side, false);
    side.spoken = '';
    side.replay.disabled = true;
    side.form.hidden = true;
    side.input.value = '';
    side.typeToggle.textContent = ui.type;
    side.submit.textContent = ui.send;
    side.replay.textContent = ui.replay;
    side.send.textContent = ui.play;
    side.cancel.textContent = ui.cancel;
    renderSamples(side);
  }

  function renderSamples(side) {
    side.samples.replaceChildren(...samples.map((phrase) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = phrase[side.lang];
      button.addEventListener('click', () => {
        stopListening();
        Speech.unlock();
        translate(side, phrase[side.lang]);
      });
      return button;
    }));
    side.samples.hidden = samples.length === 0;
  }

  // ---------- 語音 ----------
  function stopListening() {
    if (!listeningSide) return;
    Speech.abort();
    setMic(listeningSide, false);
    setStatus(listeningSide, text(listeningSide).hint);
    listeningSide = null;
  }

  function toggleMic(side) {
    if (listeningSide === side) { Speech.stop(); return; }
    stopListening();
    requestId++;
    Speech.silence(); // 避免把朗讀聲音又收進麥克風
    Speech.unlock();
    clearPending(me);
    clearPending(them);
    listeningSide = side;
    show(side, '', '');
    setStatus(side, text(side).listening);
    setStatus(other(side), '');
    setMic(side, true);

    const finish = () => { listeningSide = null; setMic(side, false); };
    Speech.listen(LANGS[side.lang].speech, {
      onInterim: (heard) => {
        side.main.textContent = heard;
        side.main.classList.add('interim');
      },
      onDone: (heard) => {
        finish();
        if (heard) translate(side, heard);
        else setStatus(side, text(side).noSpeech, true);
      },
      onError: (code) => {
        finish();
        const denied = code === 'not-allowed' || code === 'service-not-allowed';
        setStatus(side, denied ? text(side).micDenied : `${text(side).failed} (${code})`, true);
      }
    });
  }

  function say(side, content) {
    if (!content) return;
    stopListening();
    if (!Speech.speak(content, LANGS[side.lang])) {
      const speaker = other(side);
      setStatus(side, text(side).noVoice, true);
      setStatus(speaker, text(speaker).noVoice, true);
    }
  }

  // ---------- 翻譯 ----------
  async function request(body) {
    const response = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25000)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || String(response.status));
    return data;
  }

  async function translate(side, content) {
    const id = ++requestId;
    const target = other(side);
    const ui = text(side);
    Speech.silence();
    clearPending(me);
    clearPending(them);
    show(target, '', ''); // 清掉上一句，避免對方誤以為舊訊息是新的
    for (const s of [side, target]) {
      s.spoken = '';
      s.replay.disabled = true;
    }
    show(side, ui.said, content);
    setStatus(side, ui.translating);
    setStatus(target, '');

    try {
      const result = await request({ text: content, source: side.lang, target: target.lang });
      if (id !== requestId) return;
      side.backLabel.textContent = ui.back;
      side.backText.textContent = result.back ?? result.backError;
      side.back.hidden = false;
      setStatus(side, '');
      if (confirmBox.checked) {
        side.pending = result;
        side.confirmRow.hidden = false;
      } else {
        deliver(side, result);
      }
    } catch (error) {
      if (id !== requestId) return;
      setStatus(side, `${ui.failed}：${error.message}`, true);
    }
  }

  /** 把譯文顯示並唸給對方 */
  function deliver(from, result) {
    const target = other(from);
    show(target, text(target).heard, result.translation);
    setStatus(target, '');
    target.spoken = result.translation;
    target.replay.disabled = false;
    say(target, result.translation);
  }

  // ---------- 啟動 ----------
  function changePartner(lang) {
    requestId++;
    stopListening();
    Speech.silence();
    them.lang = lang;
    save('partner', lang);
    resetSide(me);
    resetSide(them);
  }

  function showNotice(message) {
    notice.textContent = message;
    notice.hidden = false;
  }

  for (const [code, language] of Object.entries(LANGS)) {
    if (code !== 'zh-TW') partnerSelect.add(new Option(language.name, code));
  }
  const saved = load('partner', 'id');
  partnerSelect.value = saved in LANGS && saved !== 'zh-TW' ? saved : 'id';
  confirmBox.checked = load('confirm', '0') === '1';
  flipBox.checked = load('flip', '1') === '1';
  them.root.classList.toggle('flipped', flipBox.checked);

  partnerSelect.addEventListener('change', () => changePartner(partnerSelect.value));
  confirmBox.addEventListener('change', () => save('confirm', confirmBox.checked ? '1' : '0'));
  flipBox.addEventListener('change', () => {
    them.root.classList.toggle('flipped', flipBox.checked);
    save('flip', flipBox.checked ? '1' : '0');
  });

  changePartner(partnerSelect.value);

  const warnings = [];
  // APK 用原生麥克風，不受瀏覽器的 https 限制
  if (!Speech.isNative && !window.isSecureContext) warnings.push('麥克風需要 https 或 localhost 網址。');
  if (!Speech.canListen) {
    warnings.push(Speech.isNative
      ? '這支手機沒有語音辨識服務，請安裝或啟用 Google 語音服務（仍可打字）。'
      : '這個瀏覽器不支援語音辨識，請改用 Chrome（仍可打字）。');
    me.mic.disabled = them.mic.disabled = true;
  }
  if (warnings.length) showNotice(warnings.join(''));

  fetch(API)
    .then((response) => response.json())
    .then((info) => {
      if (info.mode !== 'demo') {
        showNotice(['翻譯由 Google 翻譯提供。', ...warnings].join(''));
        return;
      }
      samples = info.samples;
      renderSamples(me);
      renderSamples(them);
      showNotice(['示範模式：只能翻譯例句。', ...warnings].join(''));
    })
    .catch(() => showNotice('連不上翻譯後端，請確認是用 start.bat 啟動。'));

  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
