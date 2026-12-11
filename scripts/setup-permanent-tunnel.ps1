# One-time setup for a PERMANENT CareerForge URL (run after cloudflared login).
# Usage: powershell -ExecutionPolicy Bypass -File scripts\setup-permanent-tunnel.ps1 -Domain careerforge.yourdomain.com
param(
  [Parameter(Mandatory = $true)][string]$Domain,
  [string]$TunnelName = "careerforge"
)
$ErrorActionPreference = "Stop"
$cf = "C:\Program Files (x86)\cloudflared\cloudflared.exe"
if (-not (Test-Path $cf)) { $cf = "cloudflared" }

Write-Host "== Creating permanent tunnel '$TunnelName' for https://$Domain ==" -ForegroundColor Cyan

# 1. Create the named tunnel (fails harmlessly if it already exists).
& $cf tunnel create $TunnelName

# 2. Get its ID.
$list = & $cf tunnel list --output json | ConvertFrom-Json
$tunnel = $list | Where-Object { $_.name -eq $TunnelName }
if (-not $tunnel) { throw "Tunnel '$TunnelName' not found after creation." }
$id = $tunnel.id
Write-Host "Tunnel ID: $id" -ForegroundColor Green

# 3. DNS route: points the domain at the tunnel (permanent public hostname).
& $cf tunnel route dns $TunnelName $Domain

# 4. Config file for the named tunnel.
$dir = "$env:USERPROFILE\.cloudflared"
New-Item -ItemType Directory -Force -Path $dir | Out-Null
@"
tunnel: $id
credentials-file: $dir\$id.json
ingress:
  - hostname: $Domain
    service: http://localhost:3000
  - service: http_status:404
"@ | Set-Content "$dir\config.yml" -Encoding utf8

# 5. Install as a Windows service so it starts automatically with Windows.
& $cf service install
Start-Service cloudflared -ErrorAction SilentlyContinue

Write-Host ""
Write-Host "DONE. Your permanent URL is: https://$Domain" -ForegroundColor Green
Write-Host "It starts automatically with Windows from now on." -ForegroundColor Green
