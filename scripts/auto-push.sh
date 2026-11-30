#!/usr/bin/env bash
# Dashboard SPB - auto push ke GitHub (macOS / Linux / Git Bash)
# Cek perubahan tiap N detik; bila ada, commit + push ke branch main.
# Cara pakai (dari folder repo):  bash scripts/auto-push.sh   (Ctrl+C untuk berhenti)
set -u
JEDA="${1:-15}"
cd "$(dirname "$0")/.." || exit 1
echo "Memantau $(pwd) setiap ${JEDA} detik. Ctrl+C untuk berhenti."
while true; do
  if [ -n "$(git status --porcelain)" ]; then
    WAKTU="$(date '+%d/%m/%Y %H:%M')"
    git add -A
    git commit -q -m "Pembaruan dashboard ${WAKTU}"
    if git push -q origin main; then
      echo "[${WAKTU}] Ter-push. GitHub Pages diperbarui dalam 1-2 menit."
    else
      echo "[${WAKTU}] Push gagal. Cek koneksi atau login GitHub."
    fi
  fi
  sleep "$JEDA"
done
