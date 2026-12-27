@echo off
title 赛博紫微斗数 (多模型支持版)
cd /d "%~dp0"
echo ======================================================
echo          欢迎使用 赛博紫微斗数 (ZiWei 2.0)
echo ======================================================
echo.
echo [1/2] 正在启动紫微斗数服务 (端口 3000)...
echo [2/2] 服务地址: http://localhost:3000
echo.
echo 提示：页面将在 2 秒后自动打开，使用期间请保持本窗口开启。
echo.
start "" powershell -NoProfile -Command "Start-Sleep -Seconds 2; Start-Process 'http://localhost:3000'"
node_modules\.bin\next.cmd start -p 3000