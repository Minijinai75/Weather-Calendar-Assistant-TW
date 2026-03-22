# Weather-Calendar-Assistant-TW 🌤📅

> 基於 [Gu-gu-gu-gu-gu/Weather-Calendar-Assistant](https://github.com/Gu-gu-gu-gu-gu/Weather-Calendar-Assistant) 的台灣繁體中文版本

## ✨ 主要功能

- 🌏 **完整台灣繁體中文 UI 支援**：全介面轉為台灣慣用繁體中文語詞
- 📅 **台灣國定假日整合**：接入行政院人事行政總處開放資料 API
- 🔄 **補班日支援**：正確識別並標記台灣特有的補班日制度
- 🏙 **預設台北**：城市預設為台北、國碼預設為 TW
- 🌙 **農曆支援**：保留農曆與節氣顯示

## 🗺 與原版差異

| 項目 | 原版 | TW 版 |
|------|------|-------|
| 預設語言 | 中文（簡體）| 繁體中文（台灣）|
| 預設城市 | 空白 | 台北 |
| 預設國碼 | CN | TW |
| 假日來源 | chinese-days（中國） | 行政院人事行政總處 API |
| 補班日識別 | 無 | ✅ 支援 |

## 📦 安裝方式

1. 將整個資料夾放入 SillyTavern 的 `public/scripts/extensions/third-party/` 目錄
2. 重新啟動 SillyTavern
3. 至「Extensions」面板啟用「Weather-Calendar-Assistant-TW」

## 🔗 假日 API 資料來源

- [行政院人事行政總處政府資料開放平臺](https://data.gov.tw/dataset/14718)
- Fallback：[Nager.Date TW](https://date.nager.at)

## 📝 版本記錄

- `1.4.1-TW`：初始台灣繁體中文版本，接入行政院假日 API
