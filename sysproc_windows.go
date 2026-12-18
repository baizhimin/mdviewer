//go:build windows

package main

import "syscall"

// hiddenWindowAttr 让外部进程（Edge、浏览器）启动时不弹出控制台窗口。
func hiddenWindowAttr() *syscall.SysProcAttr {
	return &syscall.SysProcAttr{HideWindow: true}
}
