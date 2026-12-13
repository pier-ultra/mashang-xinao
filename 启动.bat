@echo off
chcp 65001 >nul
title JSCPP 在线运行页面
cd /d "%~dp0"
echo 正在启动 JSCPP 在线运行页面...
node server.js
pause
