"#!/bin/bash

# ================================================
# SERVERGUARD PRODUCTION START SCRIPT
# ================================================

echo "========================================"
echo "  SERVERGUARD PRODUCTION SETUP"
echo "========================================"
echo ""

# 1. Install dependencies
if [ ! -d "node_modules" ]; then
  echo "📦 Installing dependencies..."
  npm install
else
  echo "✅ Dependencies sudah terinstall"
fi

# 2. Build production
if [ ! -d "dist" ]; then
  echo "🔨 Building production bundle..."
  npm run build
else
  echo "✅ Build sudah ada"
fi

# 3. Setup environment
if [ ! -f ".env" ]; then
  echo "⚠️ File .env belum ada. Membuat dari template..."
  cp .env.example .env 2>/dev/null || echo "JWT_SECRET=$(openssl rand -hex 32)
API_KEY=$(openssl rand -hex 16)
PORT=3000
GEMINI_API_KEY=your-gemini-api-key
MONITORING_SERVER_IP=192.168.6.91" > .env
  echo "✅ .env berhasil dibuat"
else
  echo "✅ .env sudah ada"
fi

# 4. Hash password default (jika perlu)
echo "🔐 Memeriksa password admin..."
node -e "
const fs = require('fs');
const crypto = require('crypto');
const db = JSON.parse(fs.readFileSync('db.json', 'utf8'));
const user = db.users && db.users.find(u => u.username === 'admin');
if (user && !user.password.startsWith('pbkdf2$')) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(user.password, salt, 10000, 64, 'sha512').toString('hex');
  user.password = 'pbkdf2$10000$' + salt + '$' + hash;
  fs.writeFileSync('db.json', JSON.stringify(db, null, 2), 'utf8');
  console.log('✅ Password admin berhasil di-hash');
} else {
  console.log('✅ Password admin sudah aman');
}
"

# 5. Start PM2
echo ""
echo "🚀 Starting production server with PM2..."
npm run pm2:start

# 6. Show status
echo ""
echo "========================================"
echo "  STATUS SERVER"
echo "========================================"
pm2 status

# 7. Show logs
echo ""
echo "📋 Logs (3 detik terakhir):"
pm2 logs server-monitoring --lines 10 --nostream

echo ""
echo "✅ Server berjalan di http://localhost:3000"
echo "========================================"
