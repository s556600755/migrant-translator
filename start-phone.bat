@echo off
cd /d "%~dp0"
echo Close the start.bat window first if it is still open.
echo.
echo In the phone app, type one of these addresses followed by :8000
ipconfig | findstr /c:"IPv4"
echo.
echo Use this only on your home Wi-Fi. Close this window to stop.
echo.
php -S 0.0.0.0:8000 -t public
pause
