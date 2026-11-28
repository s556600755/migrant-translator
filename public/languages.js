// 各語言的設定與介面文字。外語文字尚未經母語者校對。
// code：翻譯用代碼；speech：語音辨識與朗讀用代碼；voices：可接受的朗讀聲音前綴
window.LANGUAGES = {
  'zh-TW': {
    name: '中文', speech: 'zh-TW', voices: ['zh-tw', 'cmn-tw', 'zh-hant', 'zh-cn', 'cmn-cn'],
    ui: {
      mic: '按一下開始說話', stop: '說完按這裡', type: '打字', send: '送出', replay: '重播',
      play: '播放給對方', cancel: '取消', hint: '按下按鈕後說話', listening: '聆聽中…',
      translating: '翻譯中…', said: '你說的是', heard: '對方說', back: '翻回中文（確認意思）',
      cancelled: '已取消，沒有傳給對方', noSpeech: '沒有聽到聲音，請再說一次',
      micDenied: '麥克風沒有開啟權限', failed: '失敗了', noVoice: '這支裝置沒有此語言的朗讀聲音，請讓對方看螢幕'
    }
  },
  id: {
    name: '印尼語 Indonesia', speech: 'id-ID', voices: ['id', 'in'],
    ui: {
      mic: 'Tekan untuk bicara', stop: 'Tekan jika selesai', type: 'Ketik', send: 'Kirim', replay: 'Ulangi',
      play: 'Putar', cancel: 'Batal', hint: 'Tekan tombol lalu bicara', listening: 'Mendengarkan…',
      translating: 'Menerjemahkan…', said: 'Anda berkata', heard: 'Lawan bicara berkata', back: 'Terjemahan balik (cek arti)',
      cancelled: 'Dibatalkan', noSpeech: 'Suara tidak terdengar, coba lagi',
      micDenied: 'Mikrofon tidak diizinkan', failed: 'Gagal', noVoice: 'Suara bahasa ini tidak tersedia'
    }
  },
  vi: {
    name: '越南語 Tiếng Việt', speech: 'vi-VN', voices: ['vi'],
    ui: {
      mic: 'Nhấn để nói', stop: 'Nhấn khi nói xong', type: 'Gõ chữ', send: 'Gửi', replay: 'Phát lại',
      play: 'Phát', cancel: 'Hủy', hint: 'Nhấn nút rồi nói', listening: 'Đang nghe…',
      translating: 'Đang dịch…', said: 'Bạn đã nói', heard: 'Người kia nói', back: 'Dịch ngược (kiểm tra nghĩa)',
      cancelled: 'Đã hủy', noSpeech: 'Không nghe thấy, hãy nói lại',
      micDenied: 'Chưa cho phép dùng micro', failed: 'Không thành công', noVoice: 'Thiết bị không có giọng đọc tiếng này'
    }
  },
  tl: {
    name: '菲律賓語 Filipino', speech: 'fil-PH', voices: ['fil', 'tl'],
    ui: {
      mic: 'Pindutin para magsalita', stop: 'Pindutin kapag tapos na', type: 'Mag-type', send: 'Ipadala', replay: 'Ulitin',
      play: 'I-play', cancel: 'Kanselahin', hint: 'Pindutin ang button at magsalita', listening: 'Nakikinig…',
      translating: 'Isinasalin…', said: 'Sinabi mo', heard: 'Sinabi ng kausap', back: 'Pabalik na salin (tingnan ang kahulugan)',
      cancelled: 'Kinansela', noSpeech: 'Walang narinig, pakiulit',
      micDenied: 'Walang pahintulot sa mikropono', failed: 'Hindi nagtagumpay', noVoice: 'Walang boses para sa wikang ito'
    }
  },
  th: {
    name: '泰語 ไทย', speech: 'th-TH', voices: ['th'],
    ui: {
      mic: 'กดเพื่อพูด', stop: 'พูดจบแล้วกดที่นี่', type: 'พิมพ์', send: 'ส่ง', replay: 'เล่นซ้ำ',
      play: 'เล่นเสียง', cancel: 'ยกเลิก', hint: 'กดปุ่มแล้วพูด', listening: 'กำลังฟัง…',
      translating: 'กำลังแปล…', said: 'คุณพูดว่า', heard: 'อีกฝ่ายพูดว่า', back: 'แปลกลับ (ตรวจความหมาย)',
      cancelled: 'ยกเลิกแล้ว', noSpeech: 'ไม่ได้ยินเสียง กรุณาพูดอีกครั้ง',
      micDenied: 'ยังไม่อนุญาตให้ใช้ไมโครโฟน', failed: 'ไม่สำเร็จ', noVoice: 'อุปกรณ์ไม่มีเสียงอ่านภาษานี้'
    }
  }
};
