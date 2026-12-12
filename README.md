# 幕選

本專案以 HTML、CSS 與原生 JavaScript ES Modules 實作。網站所有功能都需要先以 Google 帳號登入；登入與 Firestore 使用 Firebase Web SDK，帳號資料依 Firebase UID 分開保存並跨裝置同步。登出後會回到登入入口，不提供訪客瀏覽或操作。作品目錄目前有 78 部固定的模擬作品，包含「LGBTQ+」共用分類；沒有連接外部 AI 或作品資料 API。

## 本機啟動

可使用任意靜態 HTTP 伺服器提供專案根目錄。例如：

    python -m http.server 8000

接著開啟 http://localhost:8000。不要直接以 file:// 開啟，因為瀏覽器會限制 ES Module 載入。

## Firebase 設定狀態

專案已註冊 Firebase 網頁應用，Firestore 建立於 `asia-east1`。Google 登入已在 Firebase Console 啟用，授權網域包含 `deeeee123123.github.io`，Firestore 安全規則亦已發佈。登入及雲端資料功能需由已授權網域開啟網站。

`firestore.rules` 是安全規則範本，作品目錄讀取及所有個人資料操作都要求已登入；Console 中已發佈的規則以系統擁有者實際 Google 帳號為準。若日後要從程式庫重新發佈規則，請先將 `REPLACE_WITH_OWNER_EMAIL` 換成擁有者信箱；請勿將私人信箱提交至程式庫。

資料模型：

- `catalog/current`：共用作品目錄、標籤與平台。
- `users/{uid}`：登入者的偏好、收藏、回饋及個人標籤。
- `admins/{uid}`、`adminInvites/{email}`：管理者角色和擁有者的邀請名單。
- `tagRequests/{requestId}`：共用分類申請。
- `titleTagRequests/{requestId}`：使用者針對單一作品提出的共用標籤建議，由管理員審核；核准時會一併更新作品目錄。
- `titleReviews/{reviewId}`：登入使用者對作品的 1–10 分評分、心得與按讚紀錄；管理者可刪除心得，不能發表或按讚。
- `reports/{reportId}`：作品資料回報。
- `auditLog/{entryId}`：管理操作紀錄。

系統擁有者首次登入時，安全規則會允許建立自己的 owner 角色；只有 owner 能管理管理者邀請。已邀請的管理者登入後才會取得管理角色。使用者資料不能由其他登入帳號讀寫。

## 測試

    npm test

## GitHub Pages

推送到 `main` 分支後，GitHub Actions 會自動發布靜態網站：

    https://deeeee123123.github.io/1204/

Firebase 的用戶端設定不是服務帳戶金鑰；Firestore Rules 負責限制資料存取。不要將服務帳戶 JSON、私鑰或管理員金鑰加入網站程式碼。
