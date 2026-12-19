@echo off
title Mercado ERP
cd /d "%~dp0"
start "" cmd /c "timeout /t 3 >nul & start http://localhost:5173"
"C:\Program Files\nodejs\node.exe" node_modules\vite\bin\vite.js --port 5173
