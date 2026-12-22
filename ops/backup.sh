#!/usr/bin/env bash
# Run on a clinic-managed machine using a dedicated pg_service.conf entry.
set -euo pipefail
umask 077
: "${PGSERVICE:?Set a clinic backup service in pg_service.conf}"
: "${BACKUP_DIR:?Set a private, clinic-approved absolute backup directory}"
: "${RECIPIENT:?Set the verified GPG public key fingerprint}"
[[ "$BACKUP_DIR" = /* && "$RECIPIENT" =~ ^[a-fA-F0-9]{40,64}$ ]] || exit 2
[[ -d "$BACKUP_DIR" && -w "$BACKUP_DIR" && ! -L "$BACKUP_DIR" ]] || exit 2
export PGSSLMODE=verify-full PGCONNECT_TIMEOUT=15
for bin in pg_dump gpg; do command -v "$bin" >/dev/null; done
gpg --batch --list-keys "$RECIPIENT" >/dev/null
target="$BACKUP_DIR/city-smiles-$(date -u +%Y%m%dT%H%M%SZ).dump.gpg"
partial=$(mktemp "$BACKUP_DIR/.clinic-XXXXXXXX")
trap 'rm -f -- "$partial"' EXIT
pg_dump --no-password --format=custom --no-owner --no-privileges --schema=city_smiles |
 gpg --batch --encrypt --recipient "$RECIPIENT" --output - >"$partial"
test -s "$partial"
ln "$partial" "$target"
echo "Clinic archive created successfully"
