@echo off
cd /d "%~dp0"
echo Starting Pastry Sales Manager at http://127.0.0.1:8080
echo Press Ctrl+C to stop the server.
start "" "http://127.0.0.1:8080"
python -m http.server 8080 --bind 127.0.0.1
pause
