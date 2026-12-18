package main

import (
	"embed"
	"log"

	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/events"
)

//go:embed all:frontend/dist
var assets embed.FS

func main() {
	app := application.New(application.Options{
		Name:        "mdviewer",
		Description: "Markdown 编辑器",
		Services: []application.Service{
			application.NewService(&FileService{}),
		},
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(assets),
		},
		Mac: application.MacOptions{
			ApplicationShouldTerminateAfterLastWindowClosed: true,
		},
	})

	app.Window.NewWithOptions(application.WebviewWindowOptions{
		Name:                       "main",
		Title:                      "Markdown 编辑器",
		Width:                      1280,
		Height:                     820,
		MinWidth:                   960,
		MinHeight:                  600,
		BackgroundColour:           application.NewRGB(255, 255, 255),
		URL:                        "/",
		EnableFileDrop:             true,
		DefaultContextMenuDisabled: true,
	}).OnWindowEvent(events.Common.WindowFilesDropped, func(event *application.WindowEvent) {
		files := event.Context().DroppedFiles()
		if len(files) == 0 {
			return
		}
		app.Event.Emit("files-dropped", files)
	})

	if err := app.Run(); err != nil {
		log.Fatal(err)
	}
}
