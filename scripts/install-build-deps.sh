#!/usr/bin/env bash
set -euo pipefail

# npm can still fail if a tarball connection resets after the response starts.
# Keep completed downloads in the BuildKit cache across clean install attempts.
log=$(mktemp)
trap 'rm -f "$log"' EXIT
for attempt in 1 2 3; do
  if npm ci --include=dev --prefer-offline --maxsockets=8 --fetch-retries=3 2>&1 | tee "$log"; then
    exit 0
  else
    status=$?
  fi
  if (( attempt == 3 )) || ! grep -Eq '^npm (error|ERR!) code (ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENETUNREACH|ECONNABORTED|ERR_SOCKET_TIMEOUT|E50[234])$' "$log"; then
    exit "$status"
  fi
  echo "npm network failure on attempt $attempt. Retrying in $((attempt * 5)) seconds." >&2
  sleep "$((attempt * 5))"
done
