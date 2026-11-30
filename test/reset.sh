#!/bin/bash
set -e
su postgres -c "dropdb --if-exists spb; createdb spb" 
D="$(cd "$(dirname "$0")/.." && pwd)"
for f in "$D/test/00_stub_supabase.sql" "$D"/supabase/migrations/*.sql; do
  su postgres -c "psql -q -d spb -v ON_ERROR_STOP=1 -f $f" 2>&1 | grep -v "wal_level\|HINT" || true
done
