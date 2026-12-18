package main

import "sync"

var (
	langMu      sync.RWMutex
	currentLang = "zh-CN"
)

// setLanguage 切换后端使用的界面语言。
func setLanguage(lang string) {
	langMu.Lock()
	defer langMu.Unlock()
	switch lang {
	case "zh-CN", "zh-TW", "en":
		currentLang = lang
	default:
		currentLang = "zh-CN"
	}
}

func language() string {
	langMu.RLock()
	defer langMu.RUnlock()
	return currentLang
}

var translations = map[string]map[string]string{
	"zh-CN": {
		"app.name":                "Markdown 编辑器",
		"dialog.open.title":       "打开文件",
		"filter.markdown":         "Markdown 文件",
		"filter.text":             "文本文件",
		"filter.all":              "所有文件",
		"dialog.saveAs.title":     "另存为",
		"dialog.exportHtml.title": "导出 HTML",
		"filter.html":             "HTML 文件",
		"dialog.exportPdf.title":  "导出 PDF",
		"filter.pdf":              "PDF 文件",
		"dialog.image.title":      "插入图片",
		"filter.image":            "图片文件",
		"err.read":                "读取文件失败",
		"err.pathEmpty":           "文件路径为空",
		"err.save":                "保存文件失败",
		"err.exportHtml":          "导出 HTML 失败",
		"err.tempDir":             "创建临时目录失败",
		"err.writeTemp":           "写入临时文件失败",
		"err.pdf":                 "生成 PDF 失败",
		"err.pdfEmpty":            "生成 PDF 失败：输出文件为空",
		"err.pdfTimeout":          "导出 PDF 超时",
		"err.browserNotFound":     "未找到 Edge、Chrome 或 Chromium 等浏览器，无法导出 PDF",
		"err.window":              "窗口未就绪",
		"err.linkEmpty":           "链接为空",
	},
	"zh-TW": {
		"app.name":                "Markdown 編輯器",
		"dialog.open.title":       "開啟檔案",
		"filter.markdown":         "Markdown 檔案",
		"filter.text":             "文字檔案",
		"filter.all":              "所有檔案",
		"dialog.saveAs.title":     "另存新檔",
		"dialog.exportHtml.title": "匯出 HTML",
		"filter.html":             "HTML 檔案",
		"dialog.exportPdf.title":  "匯出 PDF",
		"filter.pdf":              "PDF 檔案",
		"dialog.image.title":      "插入圖片",
		"filter.image":            "圖片檔案",
		"err.read":                "讀取檔案失敗",
		"err.pathEmpty":           "檔案路徑為空",
		"err.save":                "儲存檔案失敗",
		"err.exportHtml":          "匯出 HTML 失敗",
		"err.tempDir":             "建立暫存目錄失敗",
		"err.writeTemp":           "寫入暫存檔案失敗",
		"err.pdf":                 "產生 PDF 失敗",
		"err.pdfEmpty":            "產生 PDF 失敗：輸出檔案為空",
		"err.pdfTimeout":          "匯出 PDF 逾時",
		"err.browserNotFound":     "找不到 Edge、Chrome 或 Chromium 等瀏覽器，無法匯出 PDF",
		"err.window":              "視窗尚未就緒",
		"err.linkEmpty":           "連結為空",
	},
	"en": {
		"app.name":                "Markdown Editor",
		"dialog.open.title":       "Open File",
		"filter.markdown":         "Markdown Files",
		"filter.text":             "Text Files",
		"filter.all":              "All Files",
		"dialog.saveAs.title":     "Save As",
		"dialog.exportHtml.title": "Export HTML",
		"filter.html":             "HTML Files",
		"dialog.exportPdf.title":  "Export PDF",
		"filter.pdf":              "PDF Files",
		"dialog.image.title":      "Insert Image",
		"filter.image":            "Image Files",
		"err.read":                "Failed to read file",
		"err.pathEmpty":           "File path is empty",
		"err.save":                "Failed to save file",
		"err.exportHtml":          "HTML export failed",
		"err.tempDir":             "Failed to create temp directory",
		"err.writeTemp":           "Failed to write temp file",
		"err.pdf":                 "PDF generation failed",
		"err.pdfEmpty":            "PDF generation failed: output file is empty",
		"err.pdfTimeout":          "PDF export timed out",
		"err.browserNotFound":     "No Edge, Chrome or Chromium browser found; cannot export PDF",
		"err.window":              "Window not ready",
		"err.linkEmpty":           "Link is empty",
	},
}

func tr(key string) string {
	if dict, ok := translations[language()]; ok {
		if value, ok := dict[key]; ok {
			return value
		}
	}
	if value, ok := translations["zh-CN"][key]; ok {
		return value
	}
	return key
}
