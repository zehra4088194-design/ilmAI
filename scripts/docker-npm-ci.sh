#!/bin/sh
set -eu

# npm can abort mid-stream even after its per-request retries. Reuse the
# integrity-checked npm cache, but always let ci recreate node_modules.
attempt=1
while :; do
  echo "Installing dependencies in $PWD (attempt $attempt of 3)"
  npm ci --include=dev --no-audit --no-fund --prefer-offline \
    --fetch-retries=3 --fetch-retry-mintimeout=5000 --fetch-retry-maxtimeout=30000 \
    --maxsockets=8 && exit 0
  if [ "$attempt" -ge 3 ]; then exit 1; fi
  sleep "$((attempt * 10))"
  attempt=$((attempt + 1))
done
