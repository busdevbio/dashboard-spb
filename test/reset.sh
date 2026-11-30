#!/bin/bash
set -e
su postgres -c "dropdb --if-exists spb; createdb spb" 
for f in /home/claude/spb-prod/test/00_stub_supabase.sql /home/claude/spb-prod/supabase/migrations/20261130000001_skema_awal.sql /home/claude/spb-prod/supabase/migrations/20261130000002_seed_struktur.sql; do
  su postgres -c "psql -q -d spb -v ON_ERROR_STOP=1 -f $f" 2>&1 | grep -v "wal_level\|HINT" || true
done
