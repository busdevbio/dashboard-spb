# Dashboard SPB - auto push ke GitHub (Windows PowerShell)
# Pantau folder repo; setiap ada perubahan file, otomatis commit + push ke branch main.
# Cara pakai (dari folder repo):  powershell -ExecutionPolicy Bypass -File scripts\auto-push.ps1
# Hentikan dengan Ctrl+C.

param(
  [int]$JedaDetik = 10   # tunggu sekian detik setelah perubahan terakhir sebelum push
)

$repo = Split-Path -Parent $PSScriptRoot
Set-Location $repo

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Host "Git belum terpasang. Unduh dari https://git-scm.com/download/win" -ForegroundColor Red
  exit 1
}

Write-Host "Memantau $repo. Perubahan akan di-push otomatis. Ctrl+C untuk berhenti." -ForegroundColor Cyan

$watcher = New-Object System.IO.FileSystemWatcher $repo, "*.*"
$watcher.IncludeSubdirectories = $true
$watcher.EnableRaisingEvents = $true
$global:terakhir = $null

$aksi = {
  $p = $Event.SourceEventArgs.FullPath
  if ($p -notmatch '\\\.git(\\|$)') { $global:terakhir = Get-Date }
}
Register-ObjectEvent $watcher Changed -Action $aksi | Out-Null
Register-ObjectEvent $watcher Created -Action $aksi | Out-Null
Register-ObjectEvent $watcher Deleted -Action $aksi | Out-Null
Register-ObjectEvent $watcher Renamed -Action $aksi | Out-Null

while ($true) {
  Start-Sleep -Seconds 2
  if ($global:terakhir -and ((Get-Date) - $global:terakhir).TotalSeconds -ge $JedaDetik) {
    $global:terakhir = $null
    $status = git status --porcelain
    if ($status) {
      $waktu = Get-Date -Format "dd/MM/yyyy HH:mm"
      git add -A
      git commit -m "Pembaruan dashboard $waktu" | Out-Null
      git push origin main
      if ($LASTEXITCODE -eq 0) {
        Write-Host "[$waktu] Ter-push. GitHub Pages akan diperbarui dalam 1-2 menit." -ForegroundColor Green
      } else {
        Write-Host "[$waktu] Push gagal. Cek koneksi atau login GitHub, lalu jalankan: git push origin main" -ForegroundColor Yellow
      }
    }
  }
}
