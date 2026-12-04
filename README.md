# 幕選前端示範

本專案以 HTML、CSS 與原生 JavaScript ES Modules 實作，尚未連接 Firebase 或外部 AI／作品資料 API。登入、權限、作品管理與使用者資料都由瀏覽器中的模擬服務和 localStorage 提供。

## 本機啟動

可使用任意靜態 HTTP 伺服器提供專案根目錄。例如：

    python -m http.server 8000

接著開啟 http://localhost:8000。不要直接以 file:// 開啟，因為瀏覽器會限制 ES Module 載入。

## 模擬帳號

- 管理者／系統擁有者：owner@demo.local
- 任意其他格式正確的電子郵件：一般登入使用者

模擬登入不會連到 Google，不能視為真正的登入安全機制。每個登入電子郵件與訪客模式的資料分開存在同一瀏覽器；清除網站儲存資料會清除示範資料。

## 測試

    npm test

## GitHub Pages

推送到 `main` 分支後，GitHub Actions 會自動發布靜態網站：

    https://deeeee123123.github.io/1204/

登入與使用者資料仍是瀏覽器端的示範功能；本網站尚未連接 Firebase 或外部 API。
