#!/usr/bin/env bash
set -euo pipefail

if [[ -d "$HOME/.blood/bin" ]]; then
  export PATH="$HOME/.blood/bin:$PATH"
fi

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

echo "==> blood --version"
blood --version

echo "==> blood check"
blood check

echo "==> blood lint"
blood lint

echo "==> blood test (unit + loopback + pkg/verify properties)"
blood test --skip-tag fuzz

echo "==> blood test --release --guard"
blood test --release --guard --skip-tag fuzz

echo "==> blood test --asan"
blood test --asan --skip-tag fuzz

echo "==> blood test --engine vm --tag fuzz --fuzz 40"
blood test --engine vm --tag fuzz --fuzz 40

echo "==> heme verify.sh passed"
