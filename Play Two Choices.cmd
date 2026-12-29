@echo off
title Two Choices
cd /d "%~dp0"
where node >nul 2>nul || (echo Two Choices needs Node.js, which was not found on this computer. & pause & exit /b 1)
node serve.mjs
if errorlevel 1 pause
