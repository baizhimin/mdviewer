//go:build linux

package main

import "syscall"

// hiddenWindowAttr Linux 无隐藏窗口需求。
func hiddenWindowAttr() *syscall.SysProcAttr {
	return nil
}
