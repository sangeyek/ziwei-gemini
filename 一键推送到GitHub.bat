@echo off
title 推送代码到 GitHub
cd /d "%~dp0"
echo ========================================================
echo        准备将代码推送到 GitHub (ziwei-gemini)
echo ========================================================
echo.
echo 提示：稍后系统会弹出 GitHub 网页或小窗口，
echo 请在弹出的浏览器中点击 "Authorize" 完成一次性授权。
echo.
git push -u origin main
echo.
echo ========================================================
if %errorlevel% equ 0 (
    echo [成功] 代码已成功推送到 GitHub 仓库！
) else (
    echo [提示] 推送未完成，请检查网络或授权。
)
echo ========================================================
pause
