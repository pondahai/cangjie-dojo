@echo off
setlocal
cd /d "%~dp0"
echo Starting standalone Cangjie Dojo at http://localhost:8090/ ...
echo Press Ctrl+C to stop.
start "" "http://localhost:8090/"
python -m http.server 8090
