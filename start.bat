@echo off
cd /d "%~dp0"
set "PHP=php"
where php >nul 2>nul
if errorlevel 1 set "PHP=C:\xampp\php\php.exe"
if "%PHP%"=="php" goto run
if exist "%PHP%" goto run
echo PHP not found. Please install XAMPP: https://www.apachefriends.org/
pause
exit /b 1
:run
echo Server: http://localhost:8000   (close this window to stop)
start "" http://localhost:8000
"%PHP%" -S localhost:8000 -t public
pause
