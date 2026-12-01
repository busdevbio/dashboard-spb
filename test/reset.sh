#!/bin/bash
# Pakai: ./reset.sh                → database spb berisi semua migrasi
#        ./reset.sh 20261201000001 → berhenti SEBELUM migrasi dengan awalan itu (untuk uji migrasi data)
set -e
SAMPAI="$1"
su postgres -c "dropdb --if-exists spb; createdb spb" 
D="$(cd "$(dirname "$0")/.." && pwd)"
for f in "$D/test/00_stub_supabase.sql" "$D"/supabase/migrations/*.sql; do
  b="$(basename "$f")"
  if [ -n "$SAMPAI" ] && [[ ! "$b" < "$SAMPAI" ]]; then break; fi
  su postgres -c "psql -q -d spb -v ON_ERROR_STOP=1 -f $f" 2>&1 | grep -v "wal_level\|HINT\|NOTICE" || true
done
