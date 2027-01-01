# Generates an Android upload keystore with OpenSSL (no JDK / keytool required).
# Git for Windows already ships OpenSSL.
# Usage (PowerShell, from microsubtracker/):
#   .\scripts\generate-upload-keystore.ps1

param(
  [string]$Alias = "upload",
  [string]$OutFile = "upload-keystore.jks",
  [int]$ValidityDays = 10000
)

$ErrorActionPreference = "Stop"

function Find-OpenSsl {
  $cmd = Get-Command openssl -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  foreach ($candidate in @(
      "C:\Program Files\Git\usr\bin\openssl.exe",
      "C:\Program Files (x86)\Git\usr\bin\openssl.exe"
    )) {
    if (Test-Path $candidate) { return $candidate }
  }
  return $null
}

$openssl = Find-OpenSsl
if (-not $openssl) {
  Write-Error "openssl not found. Install Git for Windows, or run: winget install Git.Git"
}

if (Test-Path $OutFile) {
  Write-Error "Refusing to overwrite existing file: $OutFile"
}

function Read-Password([string]$Prompt) {
  $secure = Read-Host $Prompt -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try {
    return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}

Write-Host ""
Write-Host "Using: $openssl"
Write-Host "Choose a keystore password and store it in a password manager."
Write-Host "The same password is used for the store and the key."
Write-Host ""

$password = Read-Password "Keystore password"
$confirm = Read-Password "Confirm password"
if ($password -ne $confirm -or [string]::IsNullOrWhiteSpace($password)) {
  Write-Error "Passwords did not match, or were empty."
}

$work = Join-Path ([System.IO.Path]::GetTempPath()) ("mst-upload-" + [guid]::NewGuid().ToString("n"))
New-Item -ItemType Directory -Path $work | Out-Null
$keyPem = Join-Path $work "key.pem"
$certPem = Join-Path $work "cert.pem"

try {
  & $openssl req -new -newkey rsa:2048 -nodes `
    -keyout $keyPem -x509 -days $ValidityDays -out $certPem `
    -subj "/CN=Micro Sub Tracker Upload/O=Tajbir Hossain/C=BD"
  if ($LASTEXITCODE -ne 0) { Write-Error "openssl req failed ($LASTEXITCODE)" }

  $env:KEYSTORE_PASS = $password
  & $openssl pkcs12 -export -out $OutFile `
    -inkey $keyPem -in $certPem -name $Alias `
    -passout env:KEYSTORE_PASS
  if ($LASTEXITCODE -ne 0) { Write-Error "openssl pkcs12 failed ($LASTEXITCODE)" }
} finally {
  Remove-Item Env:KEYSTORE_PASS -ErrorAction SilentlyContinue
  Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
  $password = $null
  $confirm = $null
}

$bytes = [System.IO.File]::ReadAllBytes((Resolve-Path $OutFile))
$b64 = [Convert]::ToBase64String($bytes)
$b64Path = "$OutFile.base64.txt"
Set-Content -Path $b64Path -Value $b64 -NoNewline

Write-Host ""
Write-Host "Created: $OutFile"
Write-Host "Alias:   $Alias"
Write-Host "Base64:  $b64Path  (paste entire contents into GitHub secret ANDROID_KEYSTORE_BASE64)"
Write-Host ""
Write-Host "GitHub → Settings → Secrets and variables → Actions:"
Write-Host "  ANDROID_KEYSTORE_BASE64   = contents of $b64Path"
Write-Host "  ANDROID_KEYSTORE_PASSWORD = the password you just chose"
Write-Host "  ANDROID_KEY_ALIAS         = $Alias"
Write-Host "  ANDROID_KEY_PASSWORD      = the same password"
Write-Host ""
Write-Host "Back up $OutFile. After Play accepts this upload key, losing it is painful."
Write-Host "Delete $b64Path after pasting it into GitHub."
