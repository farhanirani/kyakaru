@echo off
cd /d "%~dp0"
echo Starting Content Spin server...
start http://localhost:3457
node server.js
