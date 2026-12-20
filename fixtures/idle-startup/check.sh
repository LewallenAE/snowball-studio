#!/usr/bin/env bash
# Run from the exercise root containing compose.yaml and internal/store.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
test -f internal/store/pool.go
test -f internal/store/run.go
test -f compose.yaml
project="idlecheck-$$"
compose=(docker compose -p "$project" -f compose.yaml)
# Use only a disposable database in a separate Compose project.
export POSTGRES_PASSWORD="$(openssl rand -hex 20)"
trap '"${compose[@]}" down --volumes' EXIT
"${compose[@]}" up -d --wait --wait-timeout 45 db
"${compose[@]}" exec -T db pg_isready -h 127.0.0.1 -p 5432 -t 2
port="$("${compose[@]}" port db 5432)"
[[ "$port" == 127.0.0.1:* ]]
export TEST_IDLE_URL="postgres://postgres:$POSTGRES_PASSWORD@$port/postgres?sslmode=disable"
# Run a copy so the learner's module and dependencies remain untouched.
tmp="$(mktemp -d)"
mkdir -p "$tmp/store"
cp internal/store/{pool,run}.go "$tmp/store/"
cp "$here/startup_test.go" "$tmp/store/"
cd "$tmp"
go mod init example.com/idle-check
go get github.com/jackc/pgx/v5/pgxpool@v5.7.6
go test -count=1 -timeout=45s -v ./store
