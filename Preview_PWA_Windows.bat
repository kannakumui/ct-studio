@echo off
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo Python 3 is required for this optional local preview.
  echo Use the standalone offline HTML without Python.
  pause
  exit /b 1
)
echo Open http://127.0.0.1:8765/ in Edge or Chrome.
echo Local computer only. Mobile PWA installation requires HTTPS deployment.
python -m http.server 8765 --bind 127.0.0.1 --directory pwa
pause
