# ClearMark 水印工坊（MarkLab）

ClearMark 是一款即時文字與圖片浮水印素材製作工具。透過直覺化的圖層編輯介面，快速建立文字、Logo 與 QR Code 浮水印，並可即時預覽、調整樣式及匯出素材或完成合成的圖片。

## ✨ 主要功能

- **多圖層編輯**：新增文字、Logo 圖片及 QR Code 圖層，並可選取、複製、刪除及調整圖層順序。
- **文字樣式調整**：自訂文字內容、字型、大小、顏色、透明度、旋轉角度、字距及描邊等外觀。
- **自訂字型**：上傳字型檔案，套用於文字浮水印。
- **版面與平鋪排版**：支援單一浮水印及重複平鋪模式，可調整位置、間距與角度。
- **樣式預設**：提供內建樣式，亦可儲存、套用、重新命名及刪除自訂樣式。
- **即時預覽**：編輯時同步檢視效果，並可切換預覽背景。
- **圖片批次合成**：上傳一張或多張圖片，套用浮水印後匯出；多張圖片可打包為 ZIP。
- **多種匯出設定**：調整輸出尺寸與品質，匯出透明背景 PNG 或其他支援格式。
- **剪貼簿複製**：將透明 PNG 浮水印直接複製到剪貼簿（需瀏覽器支援）。
- **復原與重做**：支援編輯歷史操作，並提供 Ctrl/Cmd + Z、Ctrl/Cmd + Shift + Z 等快捷鍵。
- **自動儲存**：將目前工作區與樣式預設儲存在瀏覽器本機。

## 🛠️ 使用技術

- React 19
- TypeScript
- Vite
- Tailwind CSS
- HTML Canvas
- Lucide React
- Bun（套件管理與開發指令）

## 🚀 安裝與啟動

請先安裝 [Bun](https://bun.sh/)，再執行：

```bash
# 複製專案
git clone https://github.com/KaraChicken/MarkLab.git
cd MarkLab

# 安裝依賴
bun install

# 啟動開發伺服器
bun run dev
```

啟動後依終端機顯示的網址開啟應用程式（預設為 http://localhost:3000）。

## 📦 建置與檢查

```bash
# 建置正式版本
bun run build

# TypeScript 型別檢查
bun run lint

# 預覽正式建置結果
bun run preview
```

## ⚙️ 環境變數

專案提供 `.env.example` 作為環境變數範例。若使用需要 Gemini API 的相關功能，請設定：

```env
GEMINI_API_KEY=your_gemini_api_key
APP_URL=your_app_url
```

請勿將含有真實 API Key 的 `.env` 檔案提交至公開版本控制庫。

## 📄 開源授權

本專案採用 [MIT License](LICENSE) 開源授權。你可以自由使用、複製、修改、合併、發布、散布、再授權及販售本軟體，但須在軟體副本或重要部分中保留原始著作權聲明與 MIT 授權聲明。

完整條款請參閱 [LICENSE](LICENSE)。

---

Made with ❤️ by KaraChicken
