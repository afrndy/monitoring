# 📋 Panduan Cepat Instalasi & Deployment (Installation Guide)

Dokumen ini berisi panduan teknis ringkas untuk melakukan instalasi dan deployment **ServerGuard Monitoring Platform** pada server baru.

---

## ⚡ Pilihan Deployment

### Opsi A: Deployment Cepat dengan Docker & Docker Compose (Rekomendasi)
Jika server Anda telah terpasang Docker & Docker Compose, Anda dapat langsung menjalankan seluruh stack (ServerGuard + Apache Guacamole `guacd`) dengan satu perintah:

```bash
# 1. Masuk ke folder proyek
cd /var/www/server-monitoring-and-db-sync

# 2. Siapkan file .env
cp .env.example .env
nano .env  # Sesuaikan JWT_SECRET, GUAC_KEY, dll

# 3. Jalankan container di background
docker compose up -d --build

# 4. Periksa status dan log container
docker compose ps
docker compose logs -f serverguard-app
```

---

### Opsi B: Instalasi Manual dengan PM2 & Node.js
```bash
# Update repository paket
sudo apt update && sudo apt upgrade -y

# Install Node.js 20 LTS (NodeSource)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs git build-essential

# Install guacd Daemon untuk fitur Live Web RDP HTML5 Canvas
sudo apt install -y guacd libguac-client-rdp0
sudo systemctl enable --now guacd

# Install PM2 Process Manager secara global
sudo npm install -g pm2
```

---

### 2. Setup Direktori & Dependencies
```bash
# Masuk ke folder proyek
cd /var/www/server-monitoring

# Install seluruh dependency
npm install
```

---

### 3. Konfigurasi Environment (`.env`)
Buat file `.env` di folder root proyek:
```bash
nano .env
```

Isi dengan konfigurasi berikut:
```ini
PORT=3000
NODE_ENV=production
JWT_SECRET=buat-string-rahasia-yang-sangat-panjang-dan-acak-2026
GUAC_KEY=12345678901234567890123456789012
API_ID=serverguard-agent
API_KEY=ganti-dengan-key-api-yang-kuat
MONITORING_SERVER_IP=192.168.6.91
```

---

### 4. Build Production Bundle
```bash
npm run build
```
Perintah ini akan membuat:
- `dist/index.html` dan assets React Frontend
- `dist/server.cjs` (Backend standalone Express + WebSocket)

---

### 5. Menjalankan Service dengan PM2
```bash
# Menjalankan aplikasi dengan PM2
npm run pm2:start

# Simpan proses agar otomatis aktif setelah server reboot
pm2 save
pm2 startup
```

---

### 6. Setup Nginx Reverse Proxy (Dukungan WebSockets)
Buat file konfigurasi Nginx:
```bash
sudo nano /etc/nginx/sites-available/server-monitoring
```

Paste konfigurasi berikut:
```nginx
server {
    listen 80;
    server_name monitoring.domain-anda.com; # Ganti dengan domain/IP Anda

    client_max_body_size 50M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;

        # Wajib untuk Terminal SSH & RDP WebSocket
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        proxy_read_timeout 86400s;
        proxy_send_timeout 86400s;
    }
}
```

Aktifkan konfigurasi Nginx:
```bash
sudo ln -s /etc/nginx/sites-available/server-monitoring /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

---

### 7. Perintah Pengelolaan & Update (Management & Updates)

#### A. Update Aplikasi Otomatis (Rekomendasi 1-Perintah)
```bash
chmod +x update.sh
./update.sh
```

#### B. Update Manual via Git
```bash
git pull origin main
npm install
npm run build
pm2 reload server-monitoring
```

> [!NOTE]
> **Keamanan Database Saat Update (`git pull`):**
> Database aktif aplikasi tersimpan di dalam direktori `data/runtime_db.json` dan SQLite `data/serverguard.sqlite` yang masuk ke dalam `.gitignore`.
> Saat Anda menjalankan `git pull`, Git **hanya memperbarui kode aplikasi** dan **tidak akan pernah menimpa, mereset, atau menghapus daftar server & konfigurasi lokal** yang sudah Anda buat.

---

### 8. Catatan Migrasi & Penyelesaian Konflik `git pull`

#### A. Jika Mengalami Bentrok Saat `git pull` (`docker-compose.yml` / `db.json`)
Jika server Anda memunculkan pesan:
*`error: Your local changes to the following files would be overwritten by merge: docker-compose.yml / db.json`*

Cukup jalankan langkah berikut untuk mereset perubahan lokal konfigurasi dan memperbarui aplikasi:

```bash
# 1. Reset file konfigurasi lokal agar mengikuti template resmi terbaru dari Git
git checkout docker-compose.yml db.json

# 2. Tarik kode pembaruan terbaru dari GitHub
git pull origin main

# 3. Build dan jalankan ulang container Docker
docker compose up -d --build

# (Atau jika menjalankan tanpa Docker):
npm run build && pm2 reload server-monitoring
```

> [!TIP]
> **Dukungan Multi-Port (Port 3000 & 3001):**
> Template `docker-compose.yml` terbaru telah otomatis membuka port **`3000`** dan **`3001`** sekaligus (`ports: - "3000:3000"` dan `- "3001:3000"`). Anda tidak perlu mengubah `docker-compose.yml` secara manual lagi untuk mengakses aplikasi di port 3001 (`http://[IP-SERVER]:3001`).

> [!NOTE]
> **Keamanan Database & Auto-Recovery:**
> Seluruh data node server, riwayat insiden, dan pengaturan tersimpan aman di dalam direktori `data/` dan `backups/` yang tidak terlacak oleh Git.
> Backend ServerGuard dilengkapi fitur **Auto-Recovery** yang akan secara otomatis membaca dan memulihkan data server Anda jika terjadi restart atau pembaruan container.

