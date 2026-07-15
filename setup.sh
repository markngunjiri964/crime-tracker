#!/usr/bin/env bash
# Crime Tracker — Linux / macOS Setup Script
set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
NC='\033[0m'

err() { echo -e "${RED}[ERROR]${NC} $*" >&2; }
ok()  { echo -e "  ${GREEN}ok${NC} $*"; }

# ── Detect OS ─────────────────────────────────────────────────
OS="unknown"
case "$(uname -s)" in
    Linux*)  OS="linux";;
    Darwin*) OS="macos";;
    *)       err "Unsupported OS: $(uname -s)"; exit 1;;
esac
echo "Detected OS: $OS"

# ── Check PHP ─────────────────────────────────────────────────
PHP=$(command -v php || true)
if [ -z "$PHP" ]; then
    err "PHP not found. Install PHP 8.1+ with PDO MySQL extension."
    exit 1
fi
ok "PHP found: $PHP"

# ── Check MySQL ───────────────────────────────────────────────
MYSQL=$(command -v mysql || true)
if [ -z "$MYSQL" ]; then
    err "MySQL client not found. Install MySQL 8.0+."
    exit 1
fi
ok "MySQL found: $MYSQL"

# ── Configuration ─────────────────────────────────────────────
DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DB_NAME="${DB_NAME:-crime_tracker}"
DB_USER="${DB_USER:-root}"
DB_PASS="${DB_PASS:-}"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

# ── Create database ───────────────────────────────────────────
echo ""
echo "Creating database '$DB_NAME'..."
if [ -n "$DB_PASS" ]; then
    mysql -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" -p"$DB_PASS" -e "SOURCE $SCRIPT_DIR/database/schema.sql" 2>/dev/null || \
    mysql -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" -p"$DB_PASS" < "$SCRIPT_DIR/database/schema.sql"
else
    mysql -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" < "$SCRIPT_DIR/database/schema.sql"
fi
ok "Schema imported"

# ── Import seed data ──────────────────────────────────────────
echo "Importing seed data..."
if [ -n "$DB_PASS" ]; then
    mysql -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" -p"$DB_PASS" "$DB_NAME" < "$SCRIPT_DIR/database/seed_data.sql"
else
    mysql -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" "$DB_NAME" < "$SCRIPT_DIR/database/seed_data.sql"
fi
ok "Seed data imported"

echo ""
echo "============================================"
echo "  Setup Complete"
echo ""
echo "  Backend : http://localhost:8000"
echo "  Frontend: http://localhost:8080"
echo ""
echo "  Start server:  php -S localhost:8000 -t backend/public"
echo "============================================"
