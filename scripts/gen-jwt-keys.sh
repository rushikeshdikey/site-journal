#!/usr/bin/env bash
# Generate an RS256 keypair and print them as env-safe values.
# Redirect stdout into backend/.env if you want to persist them.
set -euo pipefail

TMP=$(mktemp -d)
trap "rm -rf $TMP" EXIT

openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "$TMP/priv.pem" 2>/dev/null
openssl rsa -in "$TMP/priv.pem" -pubout -out "$TMP/pub.pem" 2>/dev/null

# Escape newlines for a single-line env-var value.
escape() { awk 'BEGIN{ORS="\\n"} {print}' "$1" | sed 's/\\n$//'; }

echo "JWT_PRIVATE_KEY=\"$(escape "$TMP/priv.pem")\""
echo "JWT_PUBLIC_KEY=\"$(escape "$TMP/pub.pem")\""
