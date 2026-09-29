#!/usr/bin/env bash
# ==============================================================================
# ServerGuard Enterprise - One-Command Automated Updater Script
# ==============================================================================
# Usage:
#   chmod +x update.sh
#   ./update.sh
# ==============================================================================

set -e

# ANSI Color Codes
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

echo -e "${CYAN}"
echo "======================================================================"
echo "      🛡️  SERVERGUARD ENTERPRISE - AUTOMATED UPDATE SYSTEM          "
echo "======================================================================"
echo -e "${NC}"

WORKDIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$WORKDIR"

echo -e "${BLUE}[1/5] Memeriksa status repositori Git...${NC}"
git status --short

# Auto-migrate legacy db.json to isolated data/ directory if runtime_db.json is not yet created
if [ -f "db.json" ] && [ ! -f "data/runtime_db.json" ]; then
  mkdir -p data
  cp db.json data/runtime_db.json
fi

# Discard changes to untracked legacy seed template so git pull succeeds seamlessly
if [ -f "db.json" ]; then
  git checkout -- db.json 2>/dev/null || true
fi

echo -e "${BLUE}[2/5] Menarik (Pull) update terbaru dari branch main...${NC}"
git fetch origin main
git pull origin main

echo -e "${BLUE}[3/5] Mendeteksi arsitektur runtime server...${NC}"
IS_DOCKER=false
if command -v docker >/dev/null 2>&1 && docker compose ps 2>/dev/null | grep -q "serverguard-app"; then
  IS_DOCKER=true
fi

if [ "$IS_DOCKER" = true ]; then
  echo -e "${GREEN}✓ Terdeteksi deployment Docker Compose.${NC}"
  echo -e "${BLUE}[4/5] Melakukan build ulang container Docker...${NC}"
  docker compose up -d --build
  echo -e "${BLUE}[5/5] Memeriksa status container...${NC}"
  docker compose ps
else
  echo -e "${GREEN}✓ Terdeteksi deployment PM2 / Standalone Node.js.${NC}"
  echo -e "${BLUE}[4/5] Memperbarui package dependencies & build bundle...${NC}"
  npm install
  npm run build
  
  echo -e "${BLUE}[5/5] Melakukan reload service PM2...${NC}"
  if command -v pm2 >/dev/null 2>&1; then
    pm2 reload ecosystem.config.cjs --env production 2>/dev/null || pm2 restart ecosystem.config.cjs 2>/dev/null || pm2 restart all
    pm2 status
  else
    echo -e "${YELLOW}PM2 tidak ditemukan, pastikan server di-restart secara manual.${NC}"
  fi
fi

echo -e "\n${CYAN}======================================================================"
echo -e "${GREEN}  🎉 UPDATE SERVERGUARD BERHASIL DITERAPKAN KE COMMIT TERBARU!      "
echo -e "${CYAN}======================================================================${NC}\n"
