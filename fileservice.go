package main

import (
	"encoding/base64"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"
	"unicode/utf16"

	"github.com/wailsapp/wails/v3/pkg/application"
)

const (
	appVersion = "1.0.1"
)

// FileData 表示一个已打开的 Markdown 文件。
type FileData struct {
	Path    string `json:"path"`
	Name    string `json:"name"`
	Content string `json:"content"`
}

// AppInfo 用于「帮助 - 关于」对话框展示。
type AppInfo struct {
	Name    string `json:"name"`
	Version string `json:"version"`
}

// SetLanguage 设置后端界面语言（zh-CN / zh-TW / en）。
func (s *FileService) SetLanguage(lang string) {
	setLanguage(lang)
}

// FileService 提供文件读写、导出与系统能力。
type FileService struct{}

// isDialogCancelled 判断系统文件对话框是否被用户取消。
func isDialogCancelled(err error) bool {
	if err == nil {
		return false
	}
	msg := strings.ToLower(err.Error())
	return strings.Contains(msg, "cancelled by user") ||
		strings.Contains(msg, "canceled by user") ||
		strings.Contains(msg, "operation was canceled") ||
		strings.Contains(msg, "operation was cancelled")
}

func (s *FileService) window() application.Window {
	app := application.Get()
	if win, ok := app.Window.GetByName("main"); ok {
		return win
	}
	return app.Window.Current()
}

// decodeText 将文件字节转换为字符串，并去除 UTF-8 / UTF-16 的 BOM。
func decodeText(data []byte) string {
	if len(data) >= 3 && data[0] == 0xEF && data[1] == 0xBB && data[2] == 0xBF {
		return string(data[3:])
	}
	if len(data) >= 2 && ((data[0] == 0xFF && data[1] == 0xFE) || (data[0] == 0xFE && data[1] == 0xFF)) {
		bigEndian := data[0] == 0xFE
		data = data[2:]
		units := make([]uint16, 0, len(data)/2)
		for i := 0; i+1 < len(data); i += 2 {
			if bigEndian {
				units = append(units, uint16(data[i])<<8|uint16(data[i+1]))
			} else {
				units = append(units, uint16(data[i+1])<<8|uint16(data[i]))
			}
		}
		return string(utf16.Decode(units))
	}
	return string(data)
}

func readFile(path string) (*FileData, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("%s: %w", tr("err.read"), err)
	}
	return &FileData{
		Path:    path,
		Name:    filepath.Base(path),
		Content: decodeText(data),
	}, nil
}

// OpenFile 弹出系统文件对话框并读取选中的 Markdown 文件。
func (s *FileService) OpenFile() (*FileData, error) {
	app := application.Get()
	path, err := app.Dialog.OpenFile().
		SetTitle(tr("dialog.open.title")).
		AddFilter(tr("filter.markdown"), "*.md;*.markdown;*.mdown;*.mkd").
		AddFilter(tr("filter.text"), "*.txt").
		AddFilter(tr("filter.all"), "*.*").
		PromptForSingleSelection()
	if err != nil {
		if isDialogCancelled(err) {
			return nil, nil
		}
		return nil, err
	}
	if path == "" {
		return nil, nil
	}
	return readFile(path)
}

// ReadFile 读取指定路径的文件内容。
func (s *FileService) ReadFile(path string) (*FileData, error) {
	return readFile(path)
}

// SaveFile 将内容写入指定路径。
func (s *FileService) SaveFile(path string, content string) (bool, error) {
	if path == "" {
		return false, errors.New(tr("err.pathEmpty"))
	}
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		return false, fmt.Errorf("%s: %w", tr("err.save"), err)
	}
	return true, nil
}

// SaveFileAs 弹出另存为对话框，保存成功后返回新的文件信息。
func (s *FileService) SaveFileAs(content string, suggestedName string) (*FileData, error) {
	app := application.Get()
	path, err := app.Dialog.SaveFileWithOptions(&application.SaveFileDialogOptions{
		Title:                tr("dialog.saveAs.title"),
		Filename:             suggestedName,
		CanCreateDirectories: true,
		Filters:              []application.FileFilter{{DisplayName: tr("filter.markdown"), Pattern: "*.md"}, {DisplayName: tr("filter.all"), Pattern: "*.*"}},
	}).PromptForSingleSelection()
	if err != nil {
		if isDialogCancelled(err) {
			return nil, nil
		}
		return nil, err
	}
	if path == "" {
		return nil, nil
	}
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		return nil, fmt.Errorf("%s: %w", tr("err.save"), err)
	}
	return &FileData{Path: path, Name: filepath.Base(path), Content: content}, nil
}

// ExportHTML 弹出对话框并导出 HTML 文件。
func (s *FileService) ExportHTML(html string, suggestedName string) (string, error) {
	app := application.Get()
	path, err := app.Dialog.SaveFileWithOptions(&application.SaveFileDialogOptions{
		Title:                tr("dialog.exportHtml.title"),
		Filename:             suggestedName,
		CanCreateDirectories: true,
		Filters:              []application.FileFilter{{DisplayName: tr("filter.html"), Pattern: "*.html"}},
	}).PromptForSingleSelection()
	if err != nil {
		if isDialogCancelled(err) {
			return "", nil
		}
		return "", err
	}
	if path == "" {
		return "", nil
	}
	if !strings.EqualFold(filepath.Ext(path), ".html") {
		path += ".html"
	}
	if err := os.WriteFile(path, []byte(html), 0o644); err != nil {
		return "", fmt.Errorf("%s: %w", tr("err.exportHtml"), err)
	}
	return path, nil
}

// ExportPDF 使用本机 Chromium 内核浏览器（Edge/Chrome/Chromium）的打印引擎将 HTML 渲染为 PDF。
func (s *FileService) ExportPDF(html string, suggestedName string) (string, error) {
	app := application.Get()
	path, err := app.Dialog.SaveFileWithOptions(&application.SaveFileDialogOptions{
		Title:                tr("dialog.exportPdf.title"),
		Filename:             strings.TrimSuffix(suggestedName, filepath.Ext(suggestedName)) + ".pdf",
		CanCreateDirectories: true,
		Filters:              []application.FileFilter{{DisplayName: tr("filter.pdf"), Pattern: "*.pdf"}},
	}).PromptForSingleSelection()
	if err != nil {
		if isDialogCancelled(err) {
			return "", nil
		}
		return "", err
	}
	if path == "" {
		return "", nil
	}
	if !strings.EqualFold(filepath.Ext(path), ".pdf") {
		path += ".pdf"
	}

	browserPath, err := findPDFBrowser()
	if err != nil {
		return "", err
	}

	tmpDir, err := os.MkdirTemp("", "mdviewer-pdf-*")
	if err != nil {
		return "", fmt.Errorf("%s: %w", tr("err.tempDir"), err)
	}
	defer os.RemoveAll(tmpDir)

	tmpHTML := filepath.Join(tmpDir, "document.html")
	if err := os.WriteFile(tmpHTML, []byte(html), 0o644); err != nil {
		return "", fmt.Errorf("%s: %w", tr("err.writeTemp"), err)
	}
	// 拷贝一份到目标目录附近再打印，避免部分环境对临时目录的访问限制
	_ = os.Remove(path)

	pageURL := toFileURL(tmpHTML)
	profileDir := filepath.Join(tmpDir, "profile")
	args := []string{
		"--headless=new",
		"--disable-gpu",
		"--no-pdf-header-footer",
		"--run-all-compositor-stages-before-draw",
		"--virtual-time-budget=5000",
		"--user-data-dir=" + profileDir,
		"--print-to-pdf=" + path,
		pageURL,
	}
	if err := runHeadlessBrowser(browserPath, args); err != nil {
		// 旧版本浏览器不支持 new headless 模式时回退
		legacy := []string{
			"--headless",
			"--disable-gpu",
			"--no-pdf-header-footer",
			"--user-data-dir=" + profileDir,
			"--print-to-pdf=" + path,
			pageURL,
		}
		if err2 := runHeadlessBrowser(browserPath, legacy); err2 != nil {
			return "", fmt.Errorf("%s: %w", tr("err.pdf"), err)
		}
	}

	if info, err := os.Stat(path); err != nil || info.Size() == 0 {
		return "", errors.New(tr("err.pdfEmpty"))
	}
	return path, nil
}

func runHeadlessBrowser(browserPath string, args []string) error {
	cmd := exec.Command(browserPath, args...)
	cmd.SysProcAttr = hiddenWindowAttr()
	done := make(chan error, 1)
	go func() {
		done <- cmd.Run()
	}()
	select {
	case err := <-done:
		return err
	case <-time.After(60 * time.Second):
		if cmd.Process != nil {
			_ = cmd.Process.Kill()
		}
		return errors.New(tr("err.pdfTimeout"))
	}
}

// findPDFBrowser 按平台查找可用于导出 PDF 的 Chromium 内核浏览器。
func findPDFBrowser() (string, error) {
	switch runtime.GOOS {
	case "windows":
		if path, err := exec.LookPath("msedge.exe"); err == nil {
			return path, nil
		}
		var candidates []string
		for _, root := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), os.Getenv("LOCALAPPDATA")} {
			if root == "" {
				continue
			}
			candidates = append(candidates,
				filepath.Join(root, "Microsoft", "Edge", "Application", "msedge.exe"),
				filepath.Join(root, "Google", "Chrome", "Application", "chrome.exe"),
			)
		}
		if path := firstExisting(candidates); path != "" {
			return path, nil
		}
	case "darwin":
		home, _ := os.UserHomeDir()
		var candidates []string
		for _, root := range []string{"/Applications", filepath.Join(home, "Applications")} {
			if root == "" || root == "Applications" {
				continue
			}
			for _, app := range []struct{ dir, bin string }{
				{"Microsoft Edge.app", "Microsoft Edge"},
				{"Google Chrome.app", "Google Chrome"},
				{"Chromium.app", "Chromium"},
				{"Brave Browser.app", "Brave Browser"},
				{"Arc.app", "Arc"},
			} {
				candidates = append(candidates, filepath.Join(root, app.dir, "Contents", "MacOS", app.bin))
			}
		}
		if path := firstExisting(candidates); path != "" {
			return path, nil
		}
	default:
		for _, name := range []string{
			"microsoft-edge", "microsoft-edge-stable",
			"google-chrome", "google-chrome-stable",
			"chromium", "chromium-browser",
			"brave-browser",
		} {
			if path, err := exec.LookPath(name); err == nil {
				return path, nil
			}
		}
	}
	return "", errors.New(tr("err.browserNotFound"))
}

func firstExisting(candidates []string) string {
	for _, candidate := range candidates {
		if info, err := os.Stat(candidate); err == nil && !info.IsDir() {
			return candidate
		}
	}
	return ""
}

func toFileURL(path string) string {
	abs, err := filepath.Abs(path)
	if err != nil {
		abs = path
	}
	slashed := filepath.ToSlash(abs)
	if !strings.HasPrefix(slashed, "/") {
		slashed = "/" + slashed
	}
	return "file://" + strings.NewReplacer(" ", "%20", "#", "%23", "?", "%3F").Replace(slashed)
}

// Print 调用系统打印对话框打印当前窗口内容。
func (s *FileService) Print() error {
	win := s.window()
	if win == nil {
		return errors.New(tr("err.window"))
	}
	return win.Print()
}

// SetTitle 更新窗口标题。
func (s *FileService) SetTitle(title string) {
	if win := s.window(); win != nil {
		win.SetTitle(title)
	}
}

// ToggleFullscreen 切换窗口全屏状态。
func (s *FileService) ToggleFullscreen() bool {
	win := s.window()
	if win == nil {
		return false
	}
	if win.IsFullscreen() {
		win.UnFullscreen()
		return false
	}
	win.Fullscreen()
	return true
}

// SelectImage 弹出对话框选择本地图片，返回其绝对路径。
func (s *FileService) SelectImage() (string, error) {
	app := application.Get()
	path, err := app.Dialog.OpenFile().
		SetTitle(tr("dialog.image.title")).
		AddFilter(tr("filter.image"), "*.png;*.jpg;*.jpeg;*.gif;*.bmp;*.svg;*.webp").
		AddFilter(tr("filter.all"), "*.*").
		PromptForSingleSelection()
	if err != nil {
		if isDialogCancelled(err) {
			return "", nil
		}
		return "", err
	}
	return path, nil
}

// ResolveImages 将本地图片读取为 data URL，供预览与导出使用。
func (s *FileService) ResolveImages(baseDir string, paths []string) (map[string]string, error) {
	result := make(map[string]string, len(paths))
	for _, rel := range paths {
		full := rel
		if !filepath.IsAbs(full) {
			full = filepath.Join(baseDir, filepath.FromSlash(rel))
		}
		info, err := os.Stat(full)
		if err != nil || info.IsDir() || info.Size() > 20*1024*1024 {
			continue
		}
		data, err := os.ReadFile(full)
		if err != nil {
			continue
		}
		result[rel] = "data:" + mimeTypeFor(full) + ";base64," + base64.StdEncoding.EncodeToString(data)
	}
	return result, nil
}

func mimeTypeFor(path string) string {
	switch strings.ToLower(filepath.Ext(path)) {
	case ".png":
		return "image/png"
	case ".jpg", ".jpeg":
		return "image/jpeg"
	case ".gif":
		return "image/gif"
	case ".bmp":
		return "image/bmp"
	case ".webp":
		return "image/webp"
	case ".svg":
		return "image/svg+xml"
	case ".ico":
		return "image/x-icon"
	default:
		return "application/octet-stream"
	}
}

// OpenURL 使用系统默认浏览器打开链接。
func (s *FileService) OpenURL(url string) error {
	if strings.TrimSpace(url) == "" {
		return errors.New(tr("err.linkEmpty"))
	}
	return application.Get().Browser.OpenURL(url)
}

// Info 返回应用信息。
func (s *FileService) Info() AppInfo {
	return AppInfo{Name: tr("app.name"), Version: appVersion}
}
