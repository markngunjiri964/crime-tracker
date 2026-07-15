#!/usr/bin/env bash
set -euo pipefail

BASE="${1:-http://localhost:8000}"
PASS=0
FAIL=0
TOTAL=0

GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m'

pass() {
    PASS=$((PASS + 1))
    TOTAL=$((TOTAL + 1))
    echo -e "  ${GREEN}PASS${NC} ($TOTAL) $1"
}

fail() {
    FAIL=$((FAIL + 1))
    TOTAL=$((TOTAL + 1))
    echo -e "  ${RED}FAIL${NC} ($TOTAL) $1  (got: ${2:-?})"
}

check_status() {
    local label="$1" expect="$2" actual="$3"
    if [ "$actual" = "$expect" ]; then
        pass "$label"
    else
        fail "$label" "HTTP $actual (expected $expect)"
    fi
}

echo "============================================"
echo "  Crime Tracker — API Test Suite"
echo "  Base URL: $BASE"
echo "============================================"
echo ""

# ── Health check ──────────────────────────────────────────────
if ! curl -sf "$BASE/api/stats" > /dev/null 2>&1; then
    echo -e "  ${RED}FATAL${NC}: Backend not reachable at $BASE"
    exit 1
fi
pass "Backend reachable"

# ── (a) Login as admin ────────────────────────────────────────
res=$(curl -sf -X POST "$BASE/api/auth/login" \
    -H 'Content-Type: application/json' \
    -d '{"email":"admin@nairobi.go.ke","password":"password123","role":"admin"}') || true
ADMIN_TOKEN=$(echo "$res" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
[ -n "$ADMIN_TOKEN" ] && pass "a. POST /api/auth/login (admin)" || fail "a. POST /api/auth/login (admin)" "no token"

# ── (b) Login as police ──────────────────────────────────────
res=$(curl -sf -X POST "$BASE/api/auth/login" \
    -H 'Content-Type: application/json' \
    -d '{"email":"james.ouma@nps.go.ke","password":"password123","role":"police"}') || true
POLICE_TOKEN=$(echo "$res" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
[ -n "$POLICE_TOKEN" ] && pass "b. POST /api/auth/login (police)" || fail "b. POST /api/auth/login (police)" "no token"

# ── (c) Login as citizen ─────────────────────────────────────
res=$(curl -sf -X POST "$BASE/api/auth/login" \
    -H 'Content-Type: application/json' \
    -d '{"email":"lydia.wambui@gmail.com","password":"password123","role":"citizen"}') || true
CITIZEN_TOKEN=$(echo "$res" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
[ -n "$CITIZEN_TOKEN" ] && pass "c. POST /api/auth/login (citizen)" || fail "c. POST /api/auth/login (citizen)" "no token"

# ── (d) Register new user ─────────────────────────────────────
res=$(curl -sf -X POST "$BASE/api/auth/register" \
    -H 'Content-Type: application/json' \
    -d '{"id_number":"TEST00001","full_name":"Test User","email":"testuser@example.com","password":"testpass123","phone":"0712345678"}') || true
REG_TOKEN=$(echo "$res" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
REG_STATUS=$(echo "$res" | sed -n 's/.*"success":\([a-z]*\).*/\1/p')
if [ "$REG_STATUS" = "true" ] && [ -n "$REG_TOKEN" ]; then
    pass "d. POST /api/auth/register"
else
    http_code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/auth/register" \
        -H 'Content-Type: application/json' \
        -d '{"id_number":"TEST00001","full_name":"Test User","email":"testuser@example.com","password":"testpass123","phone":"0712345678"}') || true
    fail "d. POST /api/auth/register" "HTTP $http_code"
fi

# ── (e) Login with wrong role ─────────────────────────────────
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/auth/login" \
    -H 'Content-Type: application/json' \
    -d '{"email":"lydia.wambui@gmail.com","password":"password123","role":"admin"}') || true
check_status "e. POST /api/auth/login (wrong role → 403)" "403" "$code"

# ── (f) Login with wrong password ─────────────────────────────
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/auth/login" \
    -H 'Content-Type: application/json' \
    -d '{"email":"lydia.wambui@gmail.com","password":"wrongpass","role":"citizen"}') || true
check_status "f. POST /api/auth/login (wrong password → 401)" "401" "$code"

# ── (g) GET user profile (citizen) ────────────────────────────
res=$(curl -sf -X GET "$BASE/api/user/profile" \
    -H "Authorization: Bearer $CITIZEN_TOKEN") || true
SUCCESS=$(echo "$res" | sed -n 's/.*"success":\([a-z]*\).*/\1/p')
check_status "g. GET /api/user/profile" "true" "$SUCCESS"

# ── (h) PUT update profile ────────────────────────────────────
res=$(curl -sf -X PUT "$BASE/api/user/profile" \
    -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $CITIZEN_TOKEN" \
    -d '{"full_name":"Lydia Updated"}') || true
SUCCESS=$(echo "$res" | sed -n 's/.*"success":\([a-z]*\).*/\1/p')
check_status "h. PUT /api/user/profile" "true" "$SUCCESS"

# ── (i) POST create incident ──────────────────────────────────
res=$(curl -sf -X POST "$BASE/api/incidents" \
    -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $CITIZEN_TOKEN" \
    -d '{"category":"theft","description":"Test incident from API test suite.","date_of_incident":"2026-07-15 10:00:00","priority":"medium","location_name":"Test Estate, Nairobi","latitude":-1.28,"longitude":36.82}') || true
SUCCESS=$(echo "$res" | sed -n 's/.*"success":\([a-z]*\).*/\1/p')
check_status "i. POST /api/incidents" "true" "$SUCCESS"

# ── (j) GET list incidents (citizen) ──────────────────────────
res=$(curl -sf -X GET "$BASE/api/incidents" \
    -H "Authorization: Bearer $CITIZEN_TOKEN") || true
SUCCESS=$(echo "$res" | sed -n 's/.*"success":\([a-z]*\).*/\1/p')
check_status "j. GET /api/incidents" "true" "$SUCCESS"

# ── (k) GET incident detail ───────────────────────────────────
res=$(curl -sf -X GET "$BASE/api/incidents/1" \
    -H "Authorization: Bearer $ADMIN_TOKEN") || true
SUCCESS=$(echo "$res" | sed -n 's/.*"success":\([a-z]*\).*/\1/p')
check_status "k. GET /api/incidents/1" "true" "$SUCCESS"

# ── (l) GET admin dashboard ───────────────────────────────────
res=$(curl -sf -X GET "$BASE/api/admin/dashboard" \
    -H "Authorization: Bearer $ADMIN_TOKEN") || true
SUCCESS=$(echo "$res" | sed -n 's/.*"success":\([a-z]*\).*/\1/p')
check_status "l. GET /api/admin/dashboard" "true" "$SUCCESS"

# ── (m) GET admin incidents list ──────────────────────────────
res=$(curl -sf -X GET "$BASE/api/admin/incidents" \
    -H "Authorization: Bearer $POLICE_TOKEN") || true
SUCCESS=$(echo "$res" | sed -n 's/.*"success":\([a-z]*\).*/\1/p')
check_status "m. GET /api/admin/incidents" "true" "$SUCCESS"

# ── (n) PUT update incident status ────────────────────────────
res=$(curl -sf -X PUT "$BASE/api/admin/incidents/1/status" \
    -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $POLICE_TOKEN" \
    -d '{"status":"investigating","remarks":"Test status update from API suite."}') || true
SUCCESS=$(echo "$res" | sed -n 's/.*"success":\([a-z]*\).*/\1/p')
check_status "n. PUT /api/admin/incidents/1/status" "true" "$SUCCESS"

# ── (o) GET admin users ───────────────────────────────────────
res=$(curl -sf -X GET "$BASE/api/admin/users" \
    -H "Authorization: Bearer $ADMIN_TOKEN") || true
SUCCESS=$(echo "$res" | sed -n 's/.*"success":\([a-z]*\).*/\1/p')
check_status "o. GET /api/admin/users" "true" "$SUCCESS"

# ── (p) GET admin analytics ───────────────────────────────────
res=$(curl -sf -X GET "$BASE/api/admin/analytics" \
    -H "Authorization: Bearer $POLICE_TOKEN") || true
SUCCESS=$(echo "$res" | sed -n 's/.*"success":\([a-z]*\).*/\1/p')
check_status "p. GET /api/admin/analytics" "true" "$SUCCESS"

# ── (q) GET admin logs ────────────────────────────────────────
res=$(curl -sf -X GET "$BASE/api/admin/logs" \
    -H "Authorization: Bearer $ADMIN_TOKEN") || true
SUCCESS=$(echo "$res" | sed -n 's/.*"success":\([a-z]*\).*/\1/p')
check_status "q. GET /api/admin/logs" "true" "$SUCCESS"

# ── (r) GET notifications ─────────────────────────────────────
res=$(curl -sf -X GET "$BASE/api/notifications" \
    -H "Authorization: Bearer $CITIZEN_TOKEN") || true
SUCCESS=$(echo "$res" | sed -n 's/.*"success":\([a-z]*\).*/\1/p')
check_status "r. GET /api/notifications" "true" "$SUCCESS"

# ── (s) GET public stats ──────────────────────────────────────
res=$(curl -sf -X GET "$BASE/api/stats") || true
SUCCESS=$(echo "$res" | sed -n 's/.*"success":\([a-z]*\).*/\1/p')
check_status "s. GET /api/stats" "true" "$SUCCESS"

echo ""
echo "============================================"
echo -e "  ${GREEN}$PASS passed${NC}  ${RED}$FAIL failed${NC}  ($TOTAL total)"
echo "============================================"
exit $FAIL
