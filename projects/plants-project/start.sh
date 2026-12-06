#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
if ! command -v node >/dev/null 2>&1; then
  echo "Install Node.js 20.19 or newer from https://nodejs.org/ and run this file again."
  exit 1
fi
if [ ! -f node_modules/next/package.json ]; then
  npm ci --no-audit --no-fund
fi
echo 'Starting Life Zoom. Keep this terminal open; Ctrl+C stops the app.'
npm run explore
