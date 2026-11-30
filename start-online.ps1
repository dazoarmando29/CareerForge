# CareerForge AI - start everything for online access (Windows)
# Double-click start-online.bat or run: powershell -ExecutionPolicy Bypass -File start-online.ps1
#
# Starts: Ollama (free local AI) -> the app -> a Cloudflare Tunnel (public URL).
# Keep this window open while you want the app online.

$ErrorActionPreference = "Continue"
Set-Location $PSScriptRoot

Write-Host "== CareerForge AI - going online ==" -ForegroundColor Cyan

# 1. Ollama (AI)
$ollama = "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe"
if (Test-Path $ollama) {
    Start-Process -FilePath $ollama -WindowStyle Hidden
    Write-Host "[1/3] Ollama started (free local AI)." -ForegroundColor Green
} else {
    Write-Host "[1/3] Ollama not found - AI tools will show 'not configured' (everything else works)." -ForegroundColor Yellow
}

# 2. The app (production server on http://localhost:3000)
Write-Host "[2/3] Starting the app on localhost:3000 ..." -ForegroundColor Green
Start-Process -FilePath "cmd.exe" -ArgumentList "/c npm start" -WorkingDirectory $PSScriptRoot -WindowStyle Minimized

# 3. Cloudflare Tunnel (public HTTPS URL)
Start-Sleep -Seconds 5
Write-Host "[3/3] Opening the Cloudflare Tunnel (the public URL prints below) ..." -ForegroundColor Green
Write-Host ""
Write-Host "Your app will be ONLINE at the https://....trycloudflare.com URL shown below." -ForegroundColor Cyan
Write-Host "Login password: see APP_PASSWORD in the .env file." -ForegroundColor Cyan
Write-Host "NOTE: the URL changes each time you restart. Keep this window open." -ForegroundColor Yellow
Write-Host ""

$cf = "C:\Program Files (x86)\cloudflared\cloudflared.exe"
if (-not (Test-Path $cf)) { $cf = "cloudflared" }
& $cf tunnel --url http://localhost:3000 --no-autoupdate
