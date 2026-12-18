//go:build darwin

package main

import "syscall"

// hiddenWindowAttr macOS 无隐藏窗口需求。
func hiddenWindowAttr() *syscall.SysProcAttr {
	return nil
}
