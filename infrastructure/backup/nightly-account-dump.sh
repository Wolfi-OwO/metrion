#!/bin/bash
# Nightly dump of the account tables ONLY (users, identities, projects,
# api_keys, sessions) - never `metrics`, which is the weekly full dump's job
# (kept on-box only, see weekly-full-dump.sh). Encrypted on-host before it
# ever leaves the VPS, with the metrion-backups GPG key's PUBLIC half only -
# the private half is not on this box, so a VPS compromise cannot decrypt
# past backups, only prevent new ones.
#
# Run as the `deploy` user via metrion-nightly-backup.timer.
set -euo pipefail

BACKUP_DIR=/opt/metrion/backup
GNUPGHOME="$BACKUP_DIR/.gnupg"
export GNUPGHOME
RECIPIENT="metrion-backups"
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
OUT_DIR="$BACKUP_DIR/nightly"
mkdir -p "$OUT_DIR"

PLAIN="$OUT_DIR/metrion-accounts-$STAMP.sql"
ENCRYPTED="$PLAIN.gpg"

# E5/C5 fix: `>` creates/truncates $PLAIN before pg_dump runs, so a pg_dump
# failure under `set -e` aborts the script with an empty or partial
# plaintext dump already on disk - the shred below is never reached in that
# case. This trap covers every exit path (success, failure, signal) so a
# plaintext account dump can never outlive the script. Runs instead of the
# old post-encrypt `shred -u`, not in addition to it - one cleanup path.
cleanup() {
  [ -f "$PLAIN" ] && { shred -u "$PLAIN" 2>/dev/null || rm -f "$PLAIN" 2>/dev/null; }
}
trap cleanup EXIT

docker compose -f /opt/metrion/docker-compose.prod.yml exec -T db \
  pg_dump -U metrion -d metrion \
  -t users -t identities -t projects -t api_keys -t sessions \
  > "$PLAIN"

gpg --homedir "$GNUPGHOME" --trust-model always --encrypt --recipient "$RECIPIENT" \
  --output "$ENCRYPTED" "$PLAIN"

# Offsite copy - EEA region only, per ADR/legal reasoning (never the
# australiasoutheast Azure storage account, a third-country transfer). Needs
# a real Backblaze B2 (or fallback Contabo) credential in
# /opt/metrion/backup/offsite.env, which this script does not create for
# itself - see organizational/deployment-runbook.md's Backups section for
# what is still missing here and why.
#
# A missing offsite.env is not the same severity as pg_dump/gpg actually
# failing above (both of which already ended this script via `set -e` before
# reaching here) - it is a known, previously-documented provisioning gap, not
# evidence this run's on-host encrypted dump is bad. Logged and non-fatal, so
# the unit reports success for what genuinely succeeded (the on-host dump);
# only a real dump/encryption failure should still fail the unit.
if [ -f "$BACKUP_DIR/offsite.env" ]; then
  # shellcheck disable=SC1091
  source "$BACKUP_DIR/offsite.env"
  b2 upload-file "$B2_BUCKET" "$ENCRYPTED" "nightly/$(basename "$ENCRYPTED")"
else
  echo "offsite copy skipped: $BACKUP_DIR/offsite.env not found" >&2
fi

# Second offsite target: the West Europe Azure container (azure-offsite.env, written by hand, 600). The dump is
# already GPG-encrypted with a public key whose private half is not on this box, so the cloud only ever holds
# ciphertext. Unlike the missing-credentials case above, a failed upload SHOULD fail the unit: curl --fail does that.
if [ -f "$BACKUP_DIR/azure-offsite.env" ]; then
  # Read the values instead of sourcing the file: a SAS token contains "&", which a shell would treat as a command.
  az_value() { grep -E "^$1=" "$BACKUP_DIR/azure-offsite.env" | head -1 | cut -d= -f2-; }
  AZ_BASE="https://$(az_value AZURE_ACCOUNT).blob.core.windows.net/$(az_value AZURE_CONTAINER)"
  AZ_SAS="$(az_value AZURE_SAS_TOKEN)"
  curl --fail -sS -X PUT -H "x-ms-blob-type: BlockBlob" --data-binary @"$ENCRYPTED" \
    "$AZ_BASE/$(basename "$ENCRYPTED")?$AZ_SAS" -o /dev/null
  echo "Uploaded $(basename "$ENCRYPTED") to Azure (West Europe)."
  # Prune copies older than 30 days; the timestamp is part of the blob name.
  CUTOFF=$(date -u -d "-30 days" +%Y%m%dT%H%M%SZ)
  curl --fail -sS "$AZ_BASE?restype=container&comp=list&$AZ_SAS" \
    | grep -oE "<Name>metrion-accounts-[0-9TZ]+\.sql\.gpg</Name>" | sed -E "s#</?Name>##g" \
    | while read -r NAME; do
        BLOB_TS=$(echo "$NAME" | sed -E "s/metrion-accounts-([0-9TZ]+)\.sql\.gpg/\1/")
        if [[ "$BLOB_TS" < "$CUTOFF" ]]; then
          curl -sS -o /dev/null -X DELETE "$AZ_BASE/$NAME?$AZ_SAS"
          echo "Deleted expired Azure blob: $NAME"
        fi
      done
fi

# Keep 14 days on-host regardless of offsite success - a local copy is the
# fast-path restore; offsite is the disaster-recovery path.
find "$OUT_DIR" -name 'metrion-accounts-*.sql.gpg' -mtime +14 -delete
