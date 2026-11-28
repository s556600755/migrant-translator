# 移工翻譯機

中文與印尼語、越南語、菲律賓語、泰語的雙向語音翻譯。手機放中間，雙方各用一半畫面。

包含網頁版和 Android App 外殼。

## 1. 在電腦上試用

1. 安裝 PHP。最簡單是安裝 [XAMPP](https://www.apachefriends.org/)（裝在預設的 `C:\xampp`）。
2. 點兩下 `start.bat`。
3. 用 Chrome 開 http://localhost:8000 ，允許使用麥克風。

關掉黑色視窗就是停止。

沒有金鑰時是「示範模式」：只能翻譯畫面上的例句（按例句，或把中文例句唸出來）。

## 2. 開啟真正的翻譯

1. 到 [Google Cloud Console](https://console.cloud.google.com/) 建立專案。
2. 啟用「Cloud Translation API」，並啟用帳單（需要信用卡）。
3. 建立 API 金鑰，在金鑰設定中限制「只能呼叫 Cloud Translation API」。
4. 到帳單頁設定預算提醒。
5. 複製 `config/config.example.php`，改名為 `config/config.php`，填入金鑰。
6. 重新整理網頁。

費用：官方定價頁寫每月前 50 萬字元免費，超過另外收費，請以[定價頁](https://cloud.google.com/translate/pricing)為準。
回譯會讓每次翻譯多算一次字數。程式預設每月送出 45 萬字元就停止，但這只統計本程式送出的量。

**金鑰不要貼到聊天室、截圖或 GitHub。** `config.php` 已列在 `.gitignore`。

## 3. 用 Android 手機

只支援 Android。iPhone 不能安裝 APK。

### 3-1 打包 APK（需要 GitHub 帳號）

這裡的程式需要由 GitHub Actions 打包：

1. 打開 GitHub Desktop，選「File → Add local repository」，選本專案資料夾，依提示建立 repository。
2. 提交（Commit）全部檔案，按「Publish repository」。建議保持 Private。
3. **發布前確認變更清單裡沒有 `config/config.php`。**
4. 到 GitHub 網站該專案，點「Actions」→「set up a workflow yourself」。
5. 檔名改成 `build-apk.yml`，刪掉預設內容，貼上本專案 `github-workflow-build-apk.yml` 的全部內容，按「Commit changes」。
6. 回到「Actions」頁，等「Build APK」完成（綠色勾勾）。
7. 點進那次執行，在下方「Artifacts」下載 `migrant-translator-apk`，解壓縮得到 `app-debug.apk`。
8. 把 APK 傳到手機並安裝。手機會要求允許「安裝未知來源的應用程式」。

這是測試版（debug）APK，只適合自己測試。每次重新打包的簽章可能不同，安裝新版前請先移除舊版。

### 3-2 讓手機連到電腦（測試用）

1. 手機和電腦連同一個家用 Wi-Fi。
2. 關掉 `start.bat` 的視窗，改點兩下 `start-phone.bat`。
3. Windows 防火牆詢問時，只允許「私人網路」。
4. 打開 App，輸入視窗顯示的 IPv4 位址加上 `:8000`，例如 `192.168.1.10:8000`。有多個位址時，通常是 `192.168` 開頭那個。

按返回鍵可以更改伺服器網址。

這個方式只能在家裡用，且傳輸沒有加密，不要在公共 Wi-Fi 上開。

### 3-3 在外面使用

需要把專案放到支援 PHP 與 HTTPS 的主機，網站根目錄指向 `public` 資料夾。
`src`、`config`、`storage` 不可放在網站根目錄內，`storage` 要可寫入。然後在 App 輸入 `https://你的網址`。

目前沒有登入機制，知道網址的人都能使用你的翻譯額度。每分鐘次數與每月字數上限只能降低損失，網址不要公開張貼。

### 手機語音

語音辨識和朗讀使用手機內建服務。沒有聲音時，到手機的「文字轉語音」設定下載該語言的語音資料。

## 4. 使用限制（請務必知道）

- 外語介面文字和示範例句**還沒有經過母語者校對**。
- 機器翻譯會出錯。回譯能幫忙抓出明顯錯誤，但**回譯看起來正確不代表譯文一定正確**。用藥、醫療、工安、合約等事情請找通譯，台灣可撥 1955 移工諮詢保護專線。
- 語音辨識與朗讀靠手機或瀏覽器，支援程度依裝置而異。沒有該語言的聲音時，畫面會提示改用看的。
- 語音辨識通常會把聲音傳到 Google 或手機廠商的服務處理，翻譯文字也會傳給 Google。敏感內容不要使用。
- 需要網路。

## 5. 程式結構

| 檔案 | 工作 |
|---|---|
| `public/index.html` | 畫面骨架 |
| `public/style.css` | 外觀與上下分割版面 |
| `public/languages.js` | 各語言代碼與介面文字 |
| `public/speech.js` | 語音辨識與朗讀（瀏覽器與 APK 兩種實作） |
| `public/app.js` | 按鈕行為、呼叫後端、更新畫面 |
| `public/api/translate.php` | 前端呼叫的入口 |
| `src/TranslationService.php` | 檢查輸入、翻譯、回譯 |
| `src/Translator.php` | Google 翻譯與示範模式 |
| `src/UsageLimiter.php` | 次數與字數上限 |
| `src/environment.php` | 環境檢查：在電腦開 `http://localhost:8000/api/translate.php?check=1` |
| `android/.../MainActivity.java` | App 外殼：顯示網頁、設定伺服器網址 |
| `android/.../NativeSpeech.java` | 手機原生語音辨識與朗讀 |
| `github-workflow-build-apk.yml` | GitHub 自動打包 APK 的設定（照 3-1 貼到 GitHub） |
| `tests/run.php` | 後端測試：`php tests/run.php` |

一句話的流程：按麥克風 → `speech.js` 轉成文字 → `app.js` 送到 `translate.php` → 後端帶著金鑰呼叫 Google，翻譯再回譯 → 前端顯示並朗讀。

**面試常見問題：為什麼需要 PHP 後端？** 如果金鑰寫在前端 JavaScript，任何人打開開發者工具都看得到，可以拿去花你的錢。

