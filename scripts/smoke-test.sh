#!/usr/bin/env bash
# ==============================================================================
# AVENIQ SalonOS — Live Smoke Test Script
# Verifies health, security headers, public portal routes, and auth redirects.
# ==============================================================================
set -euo pipefail

BASE_URL="${1:-https://salon-demo.theaveniq.site}"
FAIL=0

check_status() {
  local path="$1"
  local expected="$2"
  local code
  code="$(curl -sS -o /dev/null -w "%{http_code}" "${BASE_URL}${path}")"
  if [ "$code" = "$expected" ]; then
    echo "PASS  ${path} -> ${code}"
  else
    echo "FAIL  ${path} -> got ${code}, expected ${expected}"
    FAIL=1
  fi
}

echo "Running smoke tests against ${BASE_URL}"
check_status "/" "200"
check_status "/login" "200"
check_status "/forgot-password" "200"
check_status "/booking" "200"
check_status "/menu" "200"
check_status "/stylists" "200"
check_status "/api/health" "200"
check_status "/api/availability?date=2026-12-29&serviceIds=41111111-1111-4111-8111-111111111111" "401"

for route in /dashboard /appointments /customers /billing /employees /inventory /expenses /reports /memberships /notifications /services /settings; do
  check_status "$route" "307"
done

echo "--- Security headers check ---"
HEADERS="$(curl -sSI "${BASE_URL}/")"
for hdr in "x-frame-options" "x-content-type-options" "referrer-policy" "strict-transport-security"; do
  if echo "$HEADERS" | grep -iq "^${hdr}:"; then
    echo "PASS  header present: ${hdr}"
  else
    echo "FAIL  missing header: ${hdr}"
    FAIL=1
  fi
done

if [ "$FAIL" -ne 0 ]; then
  echo "SMOKE TEST FAILED"
  exit 1
fi
echo "ALL SMOKE TESTS PASSED"
