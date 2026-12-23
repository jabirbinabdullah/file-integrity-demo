#!/usr/bin/env bash
# Shell Script Demo for File Integrity Checking using md5sum / sha256sum

set -e

# Color definitions
GREEN='\033[0;32m'
RED='\033[0;31m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m' # No Color

echo -e "${BOLD}${CYAN}=== Bash File Integrity Verification Demo ===${NC}"

# Create temporary directory
TMP_DIR=$(mktemp -d /tmp/integrity_demo.XXXXXX)
trap 'rm -rf "$TMP_DIR"' EXIT

ORIGINAL_FILE="$TMP_DIR/software_release_v1.0.tar.gz"
echo "Building simulated release archive..." > "$ORIGINAL_FILE"
echo "Binary data payload 0x89 0x50 0x4E 0x47" >> "$ORIGINAL_FILE"

echo -e "\n${BOLD}1. Calculating Hash Fingerprints:${NC}"
MD5_HASH=$(md5sum "$ORIGINAL_FILE" | awk '{print $1}')
SHA256_HASH=$(sha256sum "$ORIGINAL_FILE" | awk '{print $1}')

echo -e "File      : $ORIGINAL_FILE"
echo -e "MD5 Hash  : ${CYAN}$MD5_HASH${NC}"
echo -e "SHA256    : ${CYAN}$SHA256_HASH${NC}"

echo -e "\n${BOLD}2. Creating standard checksum manifest (checksums.sha256):${NC}"
(cd "$TMP_DIR" && sha256sum software_release_v1.0.tar.gz > checksums.sha256)
cat "$TMP_DIR/checksums.sha256"

echo -e "\n${BOLD}3. Verifying authentic file using sha256sum -c:${NC}"
if (cd "$TMP_DIR" && sha256sum -c checksums.sha256 --status); then
    echo -e "${GREEN}MATCH: contents equal the reference. Trust depends on where the reference came from.${NC}"
else
    echo -e "${RED}FAILURE: File verification failed!${NC}"
fi

echo -e "\n${BOLD}4. Simulating file corruption (Modifying 1 byte):${NC}"
echo "CORRUPTED BYTE" >> "$ORIGINAL_FILE"
NEW_SHA256=$(sha256sum "$ORIGINAL_FILE" | awk '{print $1}')
echo -e "Original SHA256: $SHA256_HASH"
echo -e "Corrupted SHA256: $NEW_SHA256"

echo -e "\n${BOLD}5. Re-running verification on corrupted file:${NC}"
if (cd "$TMP_DIR" && sha256sum -c checksums.sha256); then
    echo -e "${GREEN}MATCH!${NC}"
else
    echo -e "${RED}MISMATCH DETECTED! The file differs from the reference.${NC}"
fi
