#!/usr/bin/env bash
# Generates a self-signed SSL cert for local/dev use.
# In production, replace with a real cert from Let's Encrypt or your CA.
set -euo pipefail

DOMAIN="${1:-localhost}"
DIR="$(cd "$(dirname "$0")" && pwd)/ssl"
mkdir -p "$DIR"

openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout "$DIR/key.pem" \
  -out    "$DIR/cert.pem" \
  -subj   "/C=IN/ST=State/L=City/O=Company/CN=${DOMAIN}" \
  -addext "subjectAltName=DNS:${DOMAIN},DNS:www.${DOMAIN},IP:127.0.0.1"

echo "Self-signed cert generated in $DIR"
echo "For production, replace cert.pem and key.pem with real certificates."
