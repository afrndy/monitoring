# 🛡️ ServerGuard — Enterprise Server Monitoring & Infrastructure Management

<div align="center">

![Platform](https://img.shields.io/badge/Platform-Node.js%20%7C%20React%2019%20%7C%20TypeScript-blue?style=for-the-badge)
![License](https://img.shields.io/badge/License-Proprietary-red?style=for-the-badge)
![Status](https://img.shields.io/badge/Production-Ready-emerald?style=for-the-badge)

**Real-Time Multi-Protocol Server Health, Environmental Telemetry & Infrastructure Management System**

[Fitur Utama](#-fitur-utama) • [Prasyarat](#-prasyarat-sistem) • [Panduan Docker](#-panduan-deployment-menggunakan-docker--docker-compose) • [Panduan Instalasi Lokal](#-panduan-instalasi-lokal-development) • [Panduan Deploy Production (PM2)](#-panduan-deployment-ke-server-production-pm2) • [Konfigurasi Nginx](#-konfigurasi-nginx-reverse-proxy--ssl) • [Struktur Proyek](#-struktur-proyek)

</div>

---

## 🚀 Fitur Utama

- **Multi-Protocol Monitoring**:
  - 🌐 **ICMP Ping**: Real-time ping latency, packet loss, dan downtime tracking.
  - ⚡ **Zabbix Agent**: Monitoring metrik CPU, RAM, Disk, Load Average, dan Zabbix triggers.
  - 📡 **SNMP v2c / Traps**: Telemetri perangkat keras dan network switches.
  - 🔒 **Service Ports & SSL**: Pemeriksaan status port (HTTP, HTTPS, SSH, MySQL, Redis, RDP, dll) dan masa kedaluwarsa sertifikat SSL.
- **Hardware & Environmental Telemetry**:
  - 🌡️ **NTI Enviromux E-16D**: Sensor suhu 4 Rack Server, kelembapan, voltase listrik, sensor kebocoran air (*water leak*), alarm kebakaran, PAC 1 & 2, dan sensor pintu.
  - 🔋 **APC UPS Power Monitor**: Status daya PLN, beban UPS (load %), level baterai (%), dan estimasi sisa waktu runtime.
- **Remote Access Terintegrasi**:
  - 💻 **In-Browser Interactive SSH Terminal** (xterm.js + WebSockets).
  - 🖥️ **Web-based RDP Desktop** (Guacamole / Apache Guacamole Lite bridge).
- **Governance & SLA Compliance**:
  - 📊 **Real-time Heatmap & SLA Calculation**: Ketersediaan server bulanan/tahunan secara otomatis.
  - 📄 **Export Laporan PDF SLA**: Pembuatan laporan ketersediaan SLA berstandar enterprise.
  - 📈 **Laporan Resource Monitoring**: Laporan visual & tabular kapasitas CPU, memori RAM, dan Harddrive (terpakai dan free/tersedia) per server atau kluster, dilengkapi fitur ekspor CSV dan cetak PDF A4.
  - 🛡️ **SLA Exclusions**: Sistem pengajuan dan persetujuan pengecualian downtime untuk pemeliharaan terjadwal.
- **Keamanan & Manajemen Pengguna**:
  - 👥 Role-Based Access Control (Super Admin, Admin, Operator, Viewer, Public Guest).
  - 🔐 Enkripsi Kredensial AES-256 untuk password SSH/RDP/SNMP.
  - 💾 Automated Rolling Database Backup (setiap 24 jam) ke direktori `backups/`.
- **UI/UX Modern**:
  - 🌓 Mode Gelap (Dark Mode) & Mode Terang (Light Mode) dengan kontras tinggi.
  - 🇮🇩 Dukungan Bahasa Indonesia & Bahasa Inggris (i18n).

---

## 💻 Prasyarat Sistem

Sebelum melakukan instalasi, pastikan server atau komputer Anda telah terpasang:
- **Node.js**: Versi `20.x LTS` atau `22.x LTS` ([Download Node.js](https://nodejs.org/))
- **npm**: Versi `10.x` atau lebih baru
- **Git**
- **Docker & Docker Compose** *(Jika memilih deployment via Docker)*
- **PM2** *(Untuk Production Non-Docker)*: `npm install -g pm2`
- **Nginx** *(Opsional, sangat disarankan untuk Production)*

---

## 🐳 Panduan Deployment Menggunakan Docker & Docker Compose (Direkomendasikan)

Deployment dengan Docker adalah cara paling cepat, terisolasi, dan sudah termasuk service **Apache Guacamole (`guacd`)** untuk fitur Web RDP in-browser.

### 1. Clone Repositori
```bash
git clone <URL_REPOSITORI_ANDA>
cd server-monitoring-and-db-sync
```

### 2. Siapkan File `.env`
Salin template atau buat file `.env`:
```bash
cp .env.example .env 2>/dev/null || :
```
Atau buat file `.env` dengan konfigurasi dasar berikut:
```ini
PORT=3000
NODE_ENV=production
JWT_SECRET=serverguard-super-secret-key-change-this-in-production
GUAC_KEY=12345678901234567890123456789012
API_ID=serverguard-agent
API_KEY=your-secure-api-key-here
MONITORING_SERVER_IP=192.168.6.91
```

### 3. Jalankan Docker Compose
Jalankan container di background dengan perintah:
```bash
docker compose up -d --build
```
> **Catatan:** Docker Compose akan otomatis mem-build image Node.js yang dioptimalkan (multi-stage build) dan menjalankan container `serverguard-app` beserta `guacd` (Apache Guacamole proxy).

Aplikasi siap diakses di: **`http://localhost:3000`** atau **`http://<IP_SERVER>:3000`**.

### 4. Manajemen Kontainer Docker

| Perintah | Deskripsi |
| :--- | :--- |
| `docker compose ps` | Melihat status kontainer dan healthcheck |
| `docker compose logs -f` | Melihat log output aplikasi secara live |
| `docker compose restart` | Me-restart seluruh kontainer |
| `docker compose stop` | Menghentikan sementara kontainer |
| `docker compose down` | Mematikan dan melepas kontainer |
| `docker compose exec serverguard-app sh` | Masuk ke terminal shell di dalam kontainer aplikasi |

### 5. Prosedur Update Versi Terbaru (Docker):
```bash
git pull origin main
docker compose up -d --build
```

### 6. Persistensi Data (Volumes)
Data Anda tetap aman saat kontainer di-rebuild/restart berkat volume mounting di `docker-compose.yml`:
- `./data/`: Database aktif lokal (`runtime_db.json` dan `serverguard.sqlite`), terisolasi dan diabaikan dari Git.
- `./backups/`: Direktori snapshot otomatis backup rolling harian.

---

## 🛠️ Panduan Instalasi Lokal (Development)

### 1. Clone / Siapkan Repositori
```bash
git clone <URL_REPOSITORI_ANDA>
cd server-monitoring-and-db-sync
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Buat File Environment (`.env`)
Salin atau buat file `.env` di direktori root:
```ini
# Port Server
PORT=3000
NODE_ENV=development

# JWT Authentication Secret
JWT_SECRET=serverguard-super-secret-key-lpdb-2026-secure

# Guacamole Encryption Key (32-character string)
GUAC_KEY=12345678901234567890123456789012

# Agent Installation API Key
API_ID=serverguard-agent
API_KEY=your-secure-api-key-change-in-production
MONITORING_SERVER_IP=192.168.6.91
```

### 4. Jalankan Aplikasi
```bash
npm run dev
```
Buka browser dan akses: **`http://localhost:3000`**

---

## 🏭 Panduan Deployment ke Server Production (PM2)

### 1. Upload Source Code ke Server
Upload source code ke direktori server production (misalnya: `/var/www/server-monitoring`):
```bash
# Di server production
cd /var/www/server-monitoring
```

### 2. Install Dependencies
```bash
npm install --production=false
```

### 3. Konfigurasi File `.env` Production
Pastikan kunci rahasia (*secret*) telah diganti dengan string acak yang kuat:
```ini
PORT=3000
NODE_ENV=production
JWT_SECRET=ganti-dengan-string-rahasia-yang-sangat-panjang-dan-acak-2026
GUAC_KEY=12345678901234567890123456789012
API_ID=serverguard-agent
API_KEY=ganti-dengan-api-key-yang-kuat
MONITORING_SERVER_IP=192.168.6.91
```

### 4. Build Bundle Production
Jalankan proses build Frontend (React Vite) dan Backend (Express Bundle):
```bash
npm run build
```
> **Output Build:**
> - `dist/index.html` dan assets statis web
> - `dist/server.cjs` (Server backend production standalone)

### 5. Jalankan Service Menggunakan PM2
Gunakan file `ecosystem.config.cjs` bawaan atau jalankan langsung:
```bash
# Menjalankan service via PM2
npm run pm2:start
```
*Atau secara manual:*
```bash
pm2 start dist/server.cjs --name "server-monitoring" --env production
```

### 6. Aktifkan Auto-Start saat Server Reboot
```bash
pm2 save
pm2 startup
```
*(Ikuti instruksi command `sudo env PATH=...` yang diberikan oleh PM2 jika diminta)*.

---

## 🌐 Konfigurasi Nginx Reverse Proxy & SSL

Untuk mengakses aplikasi melalui port 80/443 dengan domain atau IP Server, buat konfigurasi Nginx di `/etc/nginx/sites-available/server-monitoring`:

```nginx
server {
    listen 80;
    server_name monitoring.domain-anda.com; # Atau IP server Anda

    # Maksimal ukuran upload data (misal restore database)
    client_max_body_size 50M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;

        # Header Wajib untuk WebSocket (Terminal SSH Live & RDP Guacamole)
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Timeout koneksi interaktif SSH terminal agar tidak terputus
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

### Pasang SSL Gratis (HTTPS) dengan Certbot:
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d monitoring.domain-anda.com
```

---

## 🔄 Pemeliharaan & Perintah PM2

| Perintah | Deskripsi |
| :--- | :--- |
| `npm run pm2:start` | Menjalankan aplikasi di background via PM2 |
| `npm run pm2:restart` | Me-restart service server monitoring |
| `npm run pm2:stop` | Menghentikan service server monitoring |
| `npm run pm2:logs` | Melihat log output dan error secara real-time |
| `pm2 status` | Memeriksa status kesehatan, CPU, dan memori proses |

### Prosedur Update Aplikasi (Setelah Update Kode):
```bash
git pull origin main
npm install
npm run build
pm2 reload server-monitoring
```

---

## 📁 Struktur Proyek

```text
├── backups/               # Direktori snapshot otomatis database (rolling daily)
├── dist/                  # Hasil kompilasi bundle production (Vite + esbuild)
├── server/                # Modul backend arsitektur OOP
│   ├── services/          # CryptoService, BackupService, PollerService
│   └── ServerApp.ts       # Router & core Express controllers
├── src/                   # Source code Frontend React 19
│   ├── components/
│   │   ├── common/        # Komponen reusable (Gauges, Charts, Helpers)
│   │   ├── modals/        # Modal SSH, SFTP, RDP, Edit Server, Add Cron
│   │   ├── tabs/          # Tab Dashboard (Zabbix, NTI, UPS, SLA, Logs, dll)
│   │   └── views/         # GuestDashboardView, Admin views
│   ├── i18n/              # Terjemahan bilingual (ID / EN)
│   ├── lib/               # Telemetri poller (ntiPoller, upsPoller)
│   ├── App.tsx            # Main Application Shell
│   ├── index.css          # Design System CSS (Tailwind v4 + custom tokens)
│   └── types.ts           # Deklarasi Type Interface TypeScript
├── db.seed.json           # Template database awal (seed) untuk instalasi baru
├── ecosystem.config.cjs   # Konfigurasi Production PM2 Process Manager
├── package.json           # Dependencies & build scripts
├── server.ts              # Entry point Express, WebSockets, & Vite SSR/Static
└── vite.config.ts         # Konfigurasi Vite Bundler
```

---

<div align="center">
  <b>ServerGuard Monitoring Platform</b> — Dibuat untuk keandalan dan monitoring infrastruktur berstandar enterprise.
</div>
