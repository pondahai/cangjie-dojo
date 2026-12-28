@echo off
setlocal
cd /d "%~dp0.."
echo Starting local static server at http://localhost:8080/web/ ...
echo Press Ctrl+C to stop.
start "" "http://localhost:8080/web/"
python -m http.server 8080
