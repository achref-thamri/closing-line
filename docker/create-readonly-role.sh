#!/bin/sh
set -eu

: "${POSTGRES_READER_PASSWORD:?POSTGRES_READER_PASSWORD is required}"

psql -v ON_ERROR_STOP=1 \
    --set=reader_password="$POSTGRES_READER_PASSWORD" \
    --set=db_name="$POSTGRES_DB" \
    --set=owner_name="$POSTGRES_USER" \
    --username "$POSTGRES_USER" \
    --dbname "$POSTGRES_DB" <<'SQL'
SELECT format('CREATE ROLE closing_line_reader LOGIN PASSWORD %L', :'reader_password')
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'closing_line_reader')
\gexec
ALTER ROLE closing_line_reader LOGIN PASSWORD :'reader_password';
ALTER ROLE closing_line_reader SET default_transaction_read_only = on;
ALTER ROLE closing_line_reader SET statement_timeout = '30s';
GRANT CONNECT ON DATABASE :"db_name" TO closing_line_reader;
GRANT USAGE ON SCHEMA public TO closing_line_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO closing_line_reader;
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner_name" IN SCHEMA public
    GRANT SELECT ON TABLES TO closing_line_reader;
SQL
