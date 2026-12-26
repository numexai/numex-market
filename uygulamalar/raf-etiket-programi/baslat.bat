@echo off
chcp 65001 >nul
setlocal
rem Raf Etiketi - baslatici. Cift tiklayin; program kendi penceresinde acilir.
set "HTML=%~dp0index.html"
if not exist "%HTML%" (
  echo index.html bulunamadi. Bu dosyayi index.html ile ayni klasorde tutun.
  pause
  exit /b 1
)
set "TARAYICI=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%TARAYICI%" set "TARAYICI=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not exist "%TARAYICI%" set "TARAYICI=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if exist "%TARAYICI%" (
  start "" "%TARAYICI%" --app="file:///%HTML:\=/%" --window-size=1280,900
) else (
  start "" "%HTML%"
)
endlocal
