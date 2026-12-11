# CareerForge AI - start everything for online access (Windows)
# Double-click start-online.bat
#
# Starts: Ollama (free local AI) -> the app -> the tunnel (public URL).
# If a PERMANENT named tunnel is configured ("careerforge"), it is used
# automatically; otherwise a free quick tunnel starts (URL changes per run).
# Keep this window open while you want the app online.

$ErrorActionPreference = "Continue"
Set-Location $PSScriptRoot

# Permanent app password (from .env — this never changes)
$pwLine = Select-String -Path ".env" -Pattern "^APP_PASSWORD=" -ErrorAction SilentlyContinue
$password = if ($pwLine) { ($pwLine.Line -replace "^APP_PASSWORD=", "").Trim() } else { "(not set - see .env)" }

Write-Host ""
Write-Host "== CareerForge AI - going online ==" -ForegroundColor Cyan
Write-Host "App password (permanent): $password" -ForegroundColor Yellow
Write-Host ""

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

# 3. Tunnel: prefer the permanent named tunnel when configured.
Start-Sleep -Seconds 5
$cf = "C:\Program Files (x86)\cloudflared\cloudflared.exe"
if (-not (Test-Path $cf)) { $cf = "cloudflared" }

$namedTunnel = $null
$certPath = "$env:USERPROFILE\.cloudflared\cert.pem"
if (Test-Path $certPath) {
    # Look for a created named tunnel (any .json credentials file means one exists).
    $cred = Get-ChildItem "$env:USERPROFILE\.cloudflared" -Filter "*.json" -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($cred) {
        $namedTunnel = $cred.BaseName
    }
}

if ($namedTunnel) {
    Write-Host "[3/3] Starting PERMANENT tunnel: $namedTunnel" -ForegroundColor Green
    Write-Host ""
    Write-Host "Your permanent URL is the public hostname configured for this tunnel" -ForegroundColor Cyan
    Write-Host "(e.g. https://careerforge.yourdomain.com) - it does NOT change." -ForegroundColor Cyan
    Write-Host ""
    & $cf tunnel run $namedTunnel
} else {
    Write-Host "[3/3] Opening a quick tunnel (URL changes each restart) ..." -ForegroundColor Green
    Write-Host "To make the URL permanent, run: cloudflared tunnel login  (one-time)" -ForegroundColor Yellow
    Write-Host "then: cloudflared tunnel create careerforge  + set a public hostname." -ForegroundColor Yellow
    Write-Host ""
    # Run the tunnel and open the browser as soon as its URL appears.
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $cf
    $psi.Arguments = "tunnel --url http://localhost:3000 --no-autoupdate"
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.UseShellExecute = $false
    $proc = [System.Diagnostics.Process]::Start($psi)
    $opened = $false
    while (-not $proc.HasExited) {
        $line = $proc.StandardError.ReadLine()
        if (-not $line) { $line = $proc.StandardOutput.ReadLine() }
        if ($line) {
            Write-Host $line
            if (-not $opened -and $line -match "(https://[a-z0-9-]+\.trycloudflare\.com)") {
                # Keep the access card up to date with the current URL.
                $url = $Matches[1]
                $card = "C:\Users\Dazzo\Desktop\RESUME\CareerForge Access Card.txt"
                if (Test-Path $card) {
                    (Get-Content $card -Raw) -replace "Current quick URL:.*", "Current quick URL: $url (changes on restart)" | Set-Content $card -Encoding utf8
                }
                Start-Process $url
                $opened = $true
            }
        }
    }
}
