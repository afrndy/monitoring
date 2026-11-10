import React, { createContext, useContext, useState, useEffect } from "react";

export type Language = "en" | "id";

export const translations = {
  en: {
    // Navigation / Sidebar
    nav_overview: "Overview",
    nav_servers: "Servers Management",
    nav_inventory: "Server Inventory",
    nav_topology: "Network Topology",
    nav_services: "Service Monitoring",
    nav_synthetic_http: "Synthetic HTTP Probe",
    nav_systemd: "Systemctl Services",
    nav_zabbix: "Zabbix Agent 2",
    nav_snmp: "SNMP Monitors",
    nav_nti: "NTI Enviromux Telemetry",
    nav_ups: "UPS Power Telemetry",
    nav_bandwidth: "Bandwidth & Speedtest",
    nav_sla: "SLA Availability Report",
    nav_sla_group: "SLA Group Report",
    nav_resource_report: "Resource Monitoring Report",
    nav_exclusions: "SLA Exclusions (Approval)",
    nav_cron: "Cron Jobs & Tasks",
    nav_db_queries: "Database Query Monitor",
    nav_users: "Users Management",
    nav_groups: "Cluster Groups",
    nav_downtime: "Downtime Incident History",
    nav_audit: "Audit Logs",
    nav_security_shield: "Security Shield & 2FA",
    nav_logs: "Live System Logs",
    nav_settings: "System Settings",
    nav_maintenance: "Maintenance",
    nav_logout: "Logout",
    nav_enterprise_monitor: "Enterprise Monitor",
    nav_cat_overview: "Overview",
    nav_cat_servers: "Servers",
    nav_cat_sensors: "Sensors & Power",
    nav_cat_network: "Network & Bandwidth",
    nav_cat_logs: "Logs & Services",
    nav_cat_governance: "SLA & Governance",

    // General UI
    search_placeholder: "Search server, IP, group...",
    add_server: "Add New Server",
    refresh: "Refresh Data",
    filter_all: "All Protocols",
    status_healthy: "Healthy",
    status_warning: "Warning",
    status_down: "Down",
    status_inactive: "Inactive",
    active_nodes: "Active Nodes",
    monitored_nodes: "Monitored Server Nodes",
    last_updated: "Last Updated",
    save: "Save",
    saving: "Saving...",
    cancel: "Cancel",
    delete: "Delete",
    edit: "Edit",
    action: "Action",
    actions: "Actions",
    close: "Close",
    apply: "Apply",
    export_pdf: "Export PDF Report",
    view_details: "View Details",
    status: "Status",
    name: "Name",
    ip_address: "IP Address",
    protocol: "Protocol",
    operating_system: "Operating System",
    latency: "Latency",
    packet_loss: "Packet Loss",
    uptime_sla: "SLA Uptime",

    // Notifications & Incident Toasts
    toast_incident_title: "Node Incident Alert",
    toast_status_changed: "Server status changed from",
    toast_status_to: "to",
    btn_manage_server: "Manage Server",
    notif_center_title: "Notifications & Event Alerts",
    notif_mark_read: "Mark as Read",
    notif_clear_all: "Clear All",
    notif_empty: "No event notifications at this time.",
    notif_dismiss: "Dismiss Notification",
    notif_new: "New",
    notif_all_cleared: "All event notifications have been cleared.",

    // Overview Tab
    ov_heatmap_title: "Realtime Server Infrastructure Matrix",
    ov_heatmap_desc: "Visual health map across all monitored nodes and clusters",
    ov_health_status: "Node Health Status",
    ov_nti_title: "NTI Environmental Telemetry",
    ov_nti_desc: "Data center room temperature & humidity sensors",
    ov_os_title: "Operating System (OS) Distribution",
    ov_os_desc: "Server distribution breakdown by operating system platform",
    ov_sla_title: "Weekly SLA & Cluster Groups",
    ov_sla_desc: "Network availability aggregated for the last 7 days (Weekly)",
    ov_global_sla_avg: "Weekly SLA Average (7 Days)",
    ov_sensor_details: "Sensor Details",
    ov_internal_temp: "Internal Temp",
    ov_internal_hum: "Internal Humidity",

    // System Settings Tab
    settings_title: "Enterprise System Configuration",
    settings_subtitle: "Configure global system parameters, monitoring engine, notifications, and telemetry thresholds.",
    settings_save_btn: "Save Settings",
    settings_saved_msg: "System settings saved and applied successfully!",
    settings_tab_general: "General & Identity",
    settings_tab_monitoring: "Monitoring Engine",
    settings_tab_notifications: "Notifications & Alerts",
    settings_tab_telemetry: "Telemetry & Sensors",
    settings_tab_maintenance: "Maintenance & Data",

    // Settings fields
    st_system_name: "Application System Name",
    st_system_name_hint: "Displayed on browser tab title and top header",
    st_system_tagline: "Application Tagline / Subtitle",
    st_system_tagline_hint: "Displayed below application name on the sidebar and login header",
    st_org_name: "Organization / Company Name",
    st_org_name_hint: "Included in official PDF SLA and availability audit sign-offs",
    st_dept_name: "Department / Division Name",
    st_dept_name_hint: "Appears in footer sign-off of generated reports",
    st_default_tab: "Default Landing Tab",
    st_default_tab_hint: "Initial screen shown immediately after logging in",
    st_timezone: "System Timezone",
    st_timezone_hint: "Default timezone for metrics stamps and reporting intervals",
    st_language: "Interface Language",
    st_language_hint: "Affects application labels, date/number formats and UI locale",
    st_accent_color: "Dashboard Accent Color",
    st_accent_color_hint: "Changes the primary accent color across buttons, badges, and active nav indicators",
    st_sound_alert: "Audible Siren / Chime on Node Incident",
    st_sound_alert_hint: "Plays a discreet audio beep alert in the browser when any monitored node becomes DOWN",
    st_notif_sound: "System Notification & Recovery Chime",
    st_notif_sound_hint: "Plays a gentle double-tone chime when a server recovers or upon successful system actions",
    st_test_notif_sound: "Test Selected Chime",
    st_notif_theme: "Notification & Recovery Chime Tone",
    st_notif_theme_hint: "Select the audio chime played on recovery and notification events",
    sound_notif_gentle_chime: "Gentle Dual-Tone Chime",
    sound_notif_marimba_up: "Marimba Rising Arpeggio",
    sound_notif_crystal_ping: "Crystal Glass Shimmer",
    sound_notif_synth_success: "Cyber Synth Success",
    sound_notif_ding_dong: "Classic Ding-Dong Bell",
    sound_notif_celesta_sparkle: "Sparkling Celesta Fanfare",
    st_sound_theme: "Incident Alert Sound Tone",
    st_sound_theme_hint: "Select the audio sound effect played when a node becomes DOWN",
    sound_siren: "Emergency Siren (Dual-Tone)",
    sound_siren_ambulance_wail: "Ambulance / Police Wail Siren",
    sound_siren_rapid_yelp: "Emergency Rapid Yelp Siren",
    sound_siren_air_raid: "Mechanical Air Raid / Tornado Siren",
    sound_siren_hi_lo: "European Two-Tone Hi-Lo Siren",
    sound_siren_fire_alarm: "Building Fire Alarm Evacuation Horn",
    sound_digital_beep: "High-Tech Digital Beep",
    sound_radar_ping: "Submarine Radar Ping",
    sound_arcade_alarm: "Retro Arcade Alarm",
    sound_soft_chime: "Soft Bell / Marimba Chime",
    sound_klaxon: "Industrial Ship Klaxon",
    sound_sci_fi_warp: "Sci-Fi Warp Glissando",
    sound_cyber_glitch: "Cyberpunk Synth Burst",
    sound_zen_chime: "Crystal / Zen Water Ping",
    sound_nuclear_alarm: "Hazard Nuclear Pulsar",
    st_logo_title: "Application & Organization Logo",
    st_logo_hint: "Displayed in the sidebar, login screen, and exported PDF reports",
    st_logo_upload: "Upload Logo Image",
    st_logo_url: "Or Logo Image URL",
    st_logo_reset: "Reset to Default Icon",

    // Language names
    lang_en: "English",
    lang_en_sub: "English (United States)",
    lang_id: "Indonesia",
    lang_id_sub: "Bahasa Indonesia",

    // Monitoring Settings
    st_monitoring_title: "Monitoring Engine & Sensitivity Tuning",
    st_monitoring_desc: "Adjust network polling frequencies, latency warning thresholds, and ICMP timeout limits.",
    st_polling_interval: "Background Polling Interval",
    st_polling_interval_hint: "Frequency of background host availability checks",
    st_polling_15s: "15 Seconds (Real-time High Sensitivity)",
    st_polling_30s: "30 Seconds (Recommended Standard)",
    st_polling_60s: "60 Seconds (Low Network Overhead)",
    st_polling_120s: "120 Seconds (Periodic Check Only)",
    st_ping_packets: "Default Ping Packet Count",
    st_ping_packets_hint: "Number of ICMP ECHO packets dispatched per probe (default: 4)",
    st_warning_latency: "Warning Latency Threshold (ms)",
    st_warning_latency_hint: "Responses exceeding this latency will turn amber (Warning status)",
    st_critical_latency: "Critical Latency Threshold (ms)",
    st_critical_latency_hint: "Responses exceeding this latency trigger high congestion alert",
    st_ping_timeout: "Probe Timeout Limit (Seconds)",
    st_ping_timeout_hint: "Time to wait before designating node as unreachable",

    // Telegram & Webhook
    st_notif_section_title: "Incident Alerting & Telegram Notifications",
    st_notif_section_desc: "Connect Telegram bots or external Webhooks to automatically push notifications when nodes experience outages.",
    st_telegram_title: "Telegram Bot Real-time Dispatcher",
    st_telegram_sub: "Instant push notifications to your NOC / Telegram channel",
    st_telegram_enable: "Enable Telegram Alerts",
    st_telegram_token: "Telegram Bot Token",
    st_telegram_token_hint: "Obtained from Telegram @BotFather",
    st_telegram_chat_id: "Target Chat ID / Channel ID",
    st_telegram_chat_id_hint: "Target group ID or channel username (e.g. -1001234567890)",
    st_telegram_notify_down: "Alert on Server Down",
    st_telegram_notify_recovery: "Alert on Server Recovery",
    st_telegram_test: "Send Test Alert",
    st_telegram_test_btn: "Test Telegram Notification",
    st_telegram_testing: "Sending...",
    st_webhook_title: "Custom Webhook Integration",
    st_webhook_sub: "Post generic JSON alert payloads to Discord, Slack, or ticketing APIs",
    st_webhook_enable: "Enable Webhook",
    st_webhook_url: "Webhook Target Endpoint URL",
    st_webhook_url_hint: "HTTP POST with JSON payload containing node metadata on incident state change",

    // Telemetry Settings
    st_telemetry_section_title: "Environmental Sensors & UPS Power Thresholds",
    st_telemetry_section_desc: "Define safe operational ranges for NTI Enviromux temperature/humidity units and UPS battery levels.",
    st_nti_temp_warn: "NTI Max Warning Temperature (°C)",
    st_nti_temp_warn_hint: "Ambient rack temperatures exceeding this will trigger Warning status",
    st_nti_temp_crit: "NTI Max Critical Temperature (°C)",
    st_nti_temp_crit_hint: "Immediate thermal danger threshold for server room hardware",
    st_nti_hum_warn: "NTI Max Humidity Warning (%)",
    st_nti_hum_warn_hint: "Condensation risk limit for data center air cooling units",
    st_ups_battery_min: "UPS Battery Minimum Warning (%)",
    st_ups_battery_min_hint: "Triggers low-battery power warning if utility mains supply fails",

    // Maintenance Settings
    st_maint_section_title: "Database Snapshots & Retention Maintenance",
    st_maint_section_desc: "Export backups, restore previous database images, and configure automated log pruning.",
    st_dl_backup_title: "Download Database Snapshot",
    st_dl_backup_desc: "Download a complete JSON backup archive containing all server nodes, cluster definitions, cron tasks, users, and SLA logs.",
    st_dl_backup_btn: "Download Backup File (.json)",
    st_restore_backup_title: "Restore Database Backup",
    st_restore_backup_desc: "Upload and restore a previously exported JSON backup file.",
    st_restore_backup_btn: "Upload & Restore",
    st_restoring_btn: "Restoring Database...",
    st_retention_title: "Automated Data Retention Policy",
    st_prune_logs: "Prune Logs Older Than",
    st_prune_logs_hint: "Stale ping latency probes and audit events will be purged periodically",
    st_retention_30d: "30 Days",
    st_retention_60d: "60 Days",
    st_retention_90d: "90 Days (Recommended)",
    st_retention_180d: "180 Days (Half Year)",
    st_retention_365d: "365 Days (1 Year)",
    st_backup_max: "Maximum Auto-Backups to Retain",
    st_backup_max_hint: "Oldest snapshot files in backups directory will be cleaned up",
    st_db_backup: "Database Backup & Disaster Recovery",
    st_export_backup: "Download JSON Backup Snapshot",
    st_import_backup: "Restore Database from Snapshot",
    st_footer_notice: "Settings are persisted to local database storage immediately upon saving.",

    // List Server Tab / Monitoring Setup Script
    list_srv_setup_title: "Monitoring User Creation Script (Linux Ubuntu / Debian / RHEL / CentOS)",
    list_srv_quick_setup: "Quick Setup",
    list_srv_setup_desc: "Run the one-line script below on the target server terminal (via root/sudo) to grant telemetry, service, cronjob, and ServerGuard SSH access.",
    list_srv_copy_script: "Copy Script",
    list_srv_copied: "Copied to Clipboard!",
    list_srv_default_auth: "Default Auth:",
    list_srv_sudoers_note: "NOPASSWD sudoers access automatically configured",
    list_srv_search_placeholder: "Search servers by name, IP, or cluster group...",
    list_srv_filter_status: "Status Filter:",
    list_srv_filter_all: "All",
    list_srv_filter_connected: "Connected",
    list_srv_filter_not_connected: "Not Connected",
    list_srv_inventory_title: "Registered Server Inventory",
    list_srv_realtime_polling: "Real-time Telemetry Polling",
    list_srv_th_no: "NO",
    list_srv_th_name_ip: "SERVER NAME & IP",
    list_srv_th_cluster: "CLUSTER GROUP",
    list_srv_th_status: "STATUS",
    list_srv_th_actions: "ACTIONS",
    list_srv_status_sort_title: "Click to sort: Connected First -> Not Connected First -> Default",
    list_srv_no_servers: "No servers matching your search or filter criteria.",
    list_srv_ssh_login: "SSH Login",
    list_srv_ssh_login_title: "Open Configuration & SSH Login Form",
    list_srv_status_connected: "CONNECTED",
    list_srv_status_not_connected: "NOT CONNECTED",

    // Maintenance Window Modal
    maint_modal_title: "Maintenance Windows Schedule",
    maint_modal_desc: "Alarm notifications & downtime triggers will be paused during active maintenance periods.",
    maint_modal_list_title: "Schedule List",
    maint_modal_btn_new: "Create New Schedule",
    maint_modal_form_title: "Configure Maintenance Schedule",
    maint_modal_lbl_title: "Maintenance Title",
    maint_modal_ph_title: "e.g. Monthly Kernel Upgrade & Database Patching",
    maint_modal_lbl_desc: "Description / Work Notes",
    maint_modal_ph_desc: "Explain scope of work or change management ticket number...",
    maint_modal_lbl_start: "Start Time",
    maint_modal_lbl_end: "End Time",
    maint_modal_lbl_servers: "Select Impacted Servers",
    maint_modal_all_servers: "All Servers",
    maint_modal_btn_save: "Save Schedule",
    maint_modal_loading: "Loading maintenance schedule data...",
    maint_modal_empty: "No maintenance schedules created yet.",
    maint_status_active: "In Progress",
    maint_status_scheduled: "Scheduled",
    maint_status_completed: "Completed",
    maint_modal_btn_delete: "Delete Schedule",
    maint_modal_impacted: "Impacted:",
    maint_modal_no_desc: "No additional notes provided.",
  },
  id: {
    // Navigation / Sidebar
    nav_overview: "Ringkasan",
    nav_servers: "Manajemen Server",
    nav_inventory: "Inventaris Server",
    nav_topology: "Topologi Jaringan",
    nav_services: "Pemantauan Layanan",
    nav_synthetic_http: "Pemeriksa Probe HTTP",
    nav_systemd: "Layanan Systemctl",
    nav_zabbix: "Zabbix Agent 2",
    nav_snmp: "Monitor SNMP",
    nav_nti: "Telemetri NTI Enviromux",
    nav_ups: "Telemetri Daya UPS",
    nav_bandwidth: "Bandwidth & Uji Kecepatan",
    nav_sla: "Laporan Ketersediaan SLA",
    nav_sla_group: "Laporan SLA Grup",
    nav_resource_report: "Laporan Resource Monitoring",
    nav_exclusions: "Pengecualian SLA (Persetujuan)",
    nav_cron: "Tugas & Pekerjaan Cron",
    nav_db_queries: "Monitor Query Database",
    nav_users: "Manajemen Pengguna",
    nav_groups: "Grup Kluster",
    nav_downtime: "Riwayat Insiden Downtime",
    nav_audit: "Log Audit Aktivitas",
    nav_security_shield: "Perisai Keamanan & 2FA",
    nav_logs: "Log Sistem Langsung",
    nav_settings: "Pengaturan Sistem",
    nav_maintenance: "Pemeliharaan",
    nav_logout: "Logout",
    nav_enterprise_monitor: "Monitor Enterprise",
    nav_cat_overview: "Ringkasan",
    nav_cat_servers: "Server",
    nav_cat_sensors: "Sensor & Daya",
    nav_cat_network: "Jaringan & Kecepatan",
    nav_cat_logs: "Log & Layanan",
    nav_cat_governance: "SLA & Tata Kelola",

    // General UI
    search_placeholder: "Cari server, IP, grup...",
    add_server: "Tambah Server Baru",
    refresh: "Segarkan Data",
    filter_all: "Semua Protokol",
    status_healthy: "Normal",
    status_warning: "Peringatan",
    status_down: "Bermasalah",
    status_inactive: "Nonaktif",
    active_nodes: "Node Aktif",
    monitored_nodes: "Daftar Server yang Dipantau",
    last_updated: "Terakhir Diperbarui",
    save: "Simpan",
    saving: "Menyimpan...",
    cancel: "Batal",
    delete: "Hapus",
    edit: "Ubah",
    action: "Aksi",
    actions: "Tindakan",
    close: "Tutup",
    apply: "Terapkan",
    export_pdf: "Ekspor Laporan PDF",
    view_details: "Lihat Rincian",
    status: "Status",
    name: "Nama",
    ip_address: "Alamat IP",
    protocol: "Protokol",
    operating_system: "Sistem Operasi",
    latency: "Latensi",
    packet_loss: "Hilang Paket",
    uptime_sla: "SLA Uptime",

    // Notifications & Incident Toasts
    toast_incident_title: "Peringatan Insiden Node",
    toast_status_changed: "Status server berubah dari",
    toast_status_to: "menjadi",
    btn_manage_server: "Kelola Server",
    notif_center_title: "Pusat Notifikasi & Log Kejadian",
    notif_mark_read: "Tandai Dibaca",
    notif_clear_all: "Hapus Semua",
    notif_empty: "Tidak ada notifikasi insiden saat ini.",
    notif_dismiss: "Tutup Notifikasi",
    notif_new: "Baru",
    notif_all_cleared: "Semua riwayat notifikasi kejadian telah dibersihkan.",

    // Overview Tab
    ov_heatmap_title: "Matriks Infrastruktur Server Real-time",
    ov_heatmap_desc: "Peta visual kesehatan node di seluruh server dan kluster",
    ov_health_status: "Status Kesehatan Node",
    ov_nti_title: "Telemetri Lingkungan NTI",
    ov_nti_desc: "Sensor suhu & kelembaban ruang server Data Center",
    ov_os_title: "Distribusi Sistem Operasi (OS)",
    ov_os_desc: "Rincian sebaran server berdasarkan platform sistem operasi",
    ov_sla_title: "SLA Mingguan & Grup Kluster",
    ov_sla_desc: "Ketersediaan jaringan terakumulasi selama 7 hari terakhir (Mingguan)",
    ov_global_sla_avg: "Rata-rata SLA Mingguan (7 Hari)",
    ov_sensor_details: "Rincian Sensor",
    ov_internal_temp: "Suhu Ruangan",
    ov_internal_hum: "Kelembaban Ruangan",

    // System Settings Tab
    settings_title: "Konfigurasi Sistem Enterprise",
    settings_subtitle: "Atur parameter global sistem, mesin pemantauan, notifikasi, dan ambang batas telemetri sensor.",
    settings_save_btn: "Simpan Pengaturan",
    settings_saved_msg: "Pengaturan sistem berhasil disimpan dan diterapkan!",
    settings_tab_general: "Umum & Identitas",
    settings_tab_monitoring: "Mesin Pemantauan",
    settings_tab_notifications: "Notifikasi & Peringatan",
    settings_tab_telemetry: "Telemetri & Sensor",
    settings_tab_maintenance: "Pemeliharaan & Data",

    // Settings fields
    st_system_name: "Nama Sistem Aplikasi",
    st_system_name_hint: "Ditampilkan pada judul tab browser dan header atas",
    st_system_tagline: "Tagline / Sub-nama Aplikasi",
    st_system_tagline_hint: "Ditampilkan di bawah nama aplikasi pada header sidebar dan login",
    st_org_name: "Nama Organisasi / Instansi",
    st_org_name_hint: "Dicantumkan pada laporan resmi SLA dan lembar audit ketersediaan",
    st_dept_name: "Nama Departemen / Divisi",
    st_dept_name_hint: "Muncul pada tanda tangan footer laporan yang diunduh",
    st_default_tab: "Halaman Awal Default",
    st_default_tab_hint: "Layar pertama yang ditampilkan setelah login berhasil",
    st_timezone: "Zona Waktu Sistem",
    st_timezone_hint: "Zona waktu default untuk pencatatan metrik dan rentang laporan",
    st_language: "Bahasa Antarmuka",
    st_language_hint: "Mempengaruhi teks navigasi, label tombol, dan format tanggal",
    st_accent_color: "Warna Tema Dashboard",
    st_accent_color_hint: "Mengubah warna aksen utama tombol, lencana, dan menu aktif",
    st_sound_alert: "Sirene / Nada Audio saat Insiden Server",
    st_sound_alert_hint: "Memutar nada peringatan di browser saat salah satu server terdeteksi DOWN",
    st_notif_sound: "Nada Notifikasi & Pemulihan Server (Chime)",
    st_notif_sound_hint: "Memutar denting halus saat server kembali pulih Online atau saat aksi sistem berhasil",
    st_test_notif_sound: "Uji Nada Terpilih",
    st_notif_theme: "Pilihan Jenis Nada Notifikasi & Pemulihan",
    st_notif_theme_hint: "Pilih jenis denting suara yang diputar saat server pulih atau aksi sistem sukses",
    sound_notif_gentle_chime: "Denting Dua Nada Lembut (Dual-Tone)",
    sound_notif_marimba_up: "Arpeggio Marimba Hangat (C-E-G-C)",
    sound_notif_crystal_ping: "Kilau Kaca Kristal (Crystal Shimmer)",
    sound_notif_synth_success: "Akord Synth Sukses Futuristik",
    sound_notif_ding_dong: "Lonceng Klasik Ding-Dong Harmonis",
    sound_notif_celesta_sparkle: "Kilau Lonceng Celesta (4-Tone)",
    st_sound_theme: "Pilihan Jenis Nada Alarm Insiden",
    st_sound_theme_hint: "Pilih jenis bunyi alarm yang diputar otomatis saat ada node server DOWN",
    sound_siren: "Sirene Darurat (Dual-Tone Siren)",
    sound_siren_ambulance_wail: "Sirine Ambulans / Polisi (Wail Siren)",
    sound_siren_rapid_yelp: "Sirine Yelp Darurat Cepat (Rapid Yelp)",
    sound_siren_air_raid: "Sirine Serangan Udara (Air Raid / Tornado)",
    sound_siren_hi_lo: "Sirine Dua Nada Hi-Lo Eropa",
    sound_siren_fire_alarm: "Alarm Kebakaran Gedung (Code-3 Horn)",
    sound_digital_beep: "Digital Beep Futuristik (3x)",
    sound_radar_ping: "Sonar / Radar Ping",
    sound_arcade_alarm: "Alarm Retro Sweep (Arcade)",
    sound_soft_chime: "Lonceng Halus (Soft Marimba / Bell)",
    sound_klaxon: "Klaxon Kapal / Pabrik Industri",
    sound_sci_fi_warp: "Sci-Fi Warp Glissando (Laser)",
    sound_cyber_glitch: "Cyberpunk Synth Burst (4-Tap)",
    sound_zen_chime: "Kristal / Zen Water Ping",
    sound_nuclear_alarm: "Alarm Bahaya Nuklir (3-Pulse)",
    st_logo_title: "Logo Aplikasi & Instansi",
    st_logo_hint: "Ditampilkan pada header sidebar, halaman login, dan kop laporan PDF",
    st_logo_upload: "Unggah Berkas Logo",
    st_logo_url: "Atau Masukkan URL Gambar Logo",
    st_logo_reset: "Gunakan Logo Default",

    // Language names
    lang_en: "English",
    lang_en_sub: "English (United States)",
    lang_id: "Indonesia",
    lang_id_sub: "Bahasa Indonesia",

    // Monitoring Settings
    st_monitoring_title: "Mesin Pemantauan & Penyesuaian Sensitivitas",
    st_monitoring_desc: "Atur frekuensi pemantauan jaringan, batas latensi peringatan, dan batas waktu tunggu ICMP.",
    st_polling_interval: "Interval Pemantauan Latar Belakang",
    st_polling_interval_hint: "Frekuensi pengecekan ketersediaan host di latar belakang",
    st_polling_15s: "15 Detik (Sensitivitas Tinggi Real-time)",
    st_polling_30s: "30 Detik (Standar Rekomendasi)",
    st_polling_60s: "60 Detik (Beban Jaringan Rendah)",
    st_polling_120s: "120 Detik (Pemeriksaan Berkala)",
    st_ping_packets: "Jumlah Paket ICMP Ping Bawaan",
    st_ping_packets_hint: "Jumlah paket ICMP ECHO yang dikirim per pemeriksaan (default: 4)",
    st_warning_latency: "Batas Latensi Peringatan (ms)",
    st_warning_latency_hint: "Respon yang melebihi latensi ini akan berstatus Peringatan (Kuning)",
    st_critical_latency: "Batas Latensi Kritis (ms)",
    st_critical_latency_hint: "Respon yang melebihi latensi ini memicu peringatan kemacetan tinggi",
    st_ping_timeout: "Batas Waktu Tunggu Ping (Detik)",
    st_ping_timeout_hint: "Waktu tunggu sebelum node dinyatakan tidak dapat dijangkau",

    // Telegram & Webhook
    st_notif_section_title: "Pemberitahuan Insiden & Notifikasi Telegram",
    st_notif_section_desc: "Hubungkan bot Telegram atau Webhook eksternal untuk mengirim notifikasi otomatis saat server mengalami gangguan.",
    st_telegram_title: "Pengirim Real-time Bot Telegram",
    st_telegram_sub: "Notifikasi instan langsung ke channel atau grup Telegram NOC",
    st_telegram_enable: "Aktifkan Peringatan Telegram",
    st_telegram_token: "Token Bot Telegram",
    st_telegram_token_hint: "Didapatkan dari @BotFather di Telegram",
    st_telegram_chat_id: "Target ID Chat / Channel Telegram",
    st_telegram_chat_id_hint: "ID grup target atau username channel (misal: -1001234567890)",
    st_telegram_notify_down: "Kirim Peringatan saat Server Down",
    st_telegram_notify_recovery: "Kirim Pemberitahuan saat Server Pulih",
    st_telegram_test: "Kirim Uji Peringatan",
    st_telegram_test_btn: "Uji Notifikasi Telegram",
    st_telegram_testing: "Mengirim...",
    st_webhook_title: "Integrasi Webhook Kustom",
    st_webhook_sub: "Kirim payload JSON peringatan ke Discord, Slack, atau API tiket",
    st_webhook_enable: "Aktifkan Webhook",
    st_webhook_url: "URL Endpoint Target Webhook",
    st_webhook_url_hint: "HTTP POST dengan data JSON yang memuat metadata node saat status berubah",

    // Telemetry Settings
    st_telemetry_section_title: "Sensor Lingkungan & Ambang Batas Daya UPS",
    st_telemetry_section_desc: "Tentukan batas aman operasional untuk suhu/kelembaban NTI Enviromux dan daya baterai UPS.",
    st_nti_temp_warn: "Batas Peringatan Suhu NTI (°C)",
    st_nti_temp_warn_hint: "Suhu rak server yang melebihi batas ini akan memicu status Peringatan",
    st_nti_temp_crit: "Batas Kritis Suhu NTI (°C)",
    st_nti_temp_crit_hint: "Batas bahaya panas tinggi untuk perangkat keras ruang server",
    st_nti_hum_warn: "Batas Peringatan Kelembaban NTI (%)",
    st_nti_hum_warn_hint: "Batas risiko kondensasi untuk pendingin ruangan Data Center",
    st_ups_battery_min: "Level Minimal Baterai UPS (%)",
    st_ups_battery_min_hint: "Memicu peringatan baterai lemah jika pasokan listrik PLN padam",

    // Maintenance Settings
    st_maint_section_title: "Snapshot Database & Pemeliharaan Retensi",
    st_maint_section_desc: "Ekspor cadangan, pulihkan snapshot database, dan atur pembersihan log otomatis.",
    st_dl_backup_title: "Unduh Snapshot Database",
    st_dl_backup_desc: "Unduh arsip cadangan JSON lengkap yang berisi semua node server, kluster, cron, pengguna, dan log SLA.",
    st_dl_backup_btn: "Unduh Berkas Cadangan (.json)",
    st_restore_backup_title: "Pulihkan Cadangan Database",
    st_restore_backup_desc: "Unggah dan pulihkan berkas cadangan JSON yang telah diekspor sebelumnya.",
    st_restore_backup_btn: "Unggah & Pulihkan",
    st_restoring_btn: "Memulihkan Database...",
    st_retention_title: "Kebijakan Retensi Data Otomatis",
    st_prune_logs: "Bersihkan Log Lebih Lama Dari",
    st_prune_logs_hint: "Log ping lama dan log audit akan dibersihkan secara berkala",
    st_retention_30d: "30 Hari",
    st_retention_60d: "60 Hari",
    st_retention_90d: "90 Hari (Direkomendasikan)",
    st_retention_180d: "180 Hari (Setengah Tahun)",
    st_retention_365d: "365 Hari (1 Tahun)",
    st_backup_max: "Jumlah Maksimal Cadangan Otomatis",
    st_backup_max_hint: "Berkas snapshot terlama di folder backups akan dibersihkan",
    st_db_backup: "Pencadangan & Pemulihan Database",
    st_export_backup: "Unduh Berkas Cadangan JSON",
    st_import_backup: "Pulihkan Database dari Berkas",
    st_footer_notice: "Pengaturan langsung disimpan ke database lokal saat tombol Simpan ditekan.",

    // List Server Tab / Monitoring Setup Script
    list_srv_setup_title: "Script Pembuatan User Monitoring (Linux Ubuntu / Debian / RHEL / CentOS)",
    list_srv_quick_setup: "Quick Setup",
    list_srv_setup_desc: "Jalankan script satu baris di bawah ini pada terminal server target (via root/sudo) untuk mengizinkan telemetri, layanan, cronjob, dan akses SSH ServerGuard.",
    list_srv_copy_script: "Salin Script",
    list_srv_copied: "Tersalin ke Clipboard!",
    list_srv_default_auth: "Autentikasi Default:",
    list_srv_sudoers_note: "Akses NOPASSWD sudoers otomatis dikonfigurasi",
    list_srv_search_placeholder: "Cari server berdasarkan nama, IP, atau grup kluster...",
    list_srv_filter_status: "Filter Status:",
    list_srv_filter_all: "Semua",
    list_srv_filter_connected: "Terkoneksi",
    list_srv_filter_not_connected: "Belum Terkoneksi",
    list_srv_inventory_title: "Inventaris Server Terdaftar",
    list_srv_realtime_polling: "Polling Telemetri Real-time",
    list_srv_th_no: "NO",
    list_srv_th_name_ip: "NAMA SERVER & IP",
    list_srv_th_cluster: "GRUP KLUSTER",
    list_srv_th_status: "STATUS",
    list_srv_th_actions: "AKSI",
    list_srv_status_sort_title: "Klik untuk mengurutkan: Terkoneksi Dulu -> Belum Terkoneksi Dulu -> Default",
    list_srv_no_servers: "Tidak ada server yang cocok dengan kriteria pencarian atau filter Anda.",
    list_srv_ssh_login: "Login SSH",
    list_srv_ssh_login_title: "Buka Form Konfigurasi & Login SSH",
    list_srv_status_connected: "TERKONEKSI",
    list_srv_status_not_connected: "BELUM TERKONEKSI",

    // Maintenance Window Modal
    maint_modal_title: "Jadwal Pemeliharaan (Maintenance Windows)",
    maint_modal_desc: "Notifikasi alarm & pemicu downtime akan di-pause selama periode aktif.",
    maint_modal_list_title: "Daftar Jadwal",
    maint_modal_btn_new: "Buat Jadwal Baru",
    maint_modal_form_title: "Konfigurasi Jadwal Maintenance",
    maint_modal_lbl_title: "Judul Maintenance",
    maint_modal_ph_title: "cth: Upgrade Kernel & Patching Database Bulanan",
    maint_modal_lbl_desc: "Deskripsi / Catatan Pekerjaan",
    maint_modal_ph_desc: "Jelaskan ruang lingkup pekerjaan atau nomor tiket perubahan...",
    maint_modal_lbl_start: "Waktu Mulai",
    maint_modal_lbl_end: "Waktu Selesai",
    maint_modal_lbl_servers: "Pilih Server Terdampak",
    maint_modal_all_servers: "Semua Server",
    maint_modal_btn_save: "Simpan Jadwal",
    maint_modal_loading: "Memuat data jadwal maintenance...",
    maint_modal_empty: "Belum ada jadwal maintenance yang dibuat.",
    maint_status_active: "Sedang Berlangsung",
    maint_status_scheduled: "Terjadwal",
    maint_status_completed: "Selesai",
    maint_modal_btn_delete: "Hapus Jadwal",
    maint_modal_impacted: "Terdampak:",
    maint_modal_no_desc: "Tidak ada keterangan tambahan.",
  }
};

export type TranslationKey = keyof typeof translations.en;

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: TranslationKey, fallback?: string) => string;
}

export const LanguageContext = createContext<LanguageContextType>({
  language: "en",
  setLanguage: () => {},
  t: (key: TranslationKey, fallback?: string) => fallback || key,
});

export const LanguageProvider: React.FC<{
  initialLanguage?: Language;
  onLanguageChange?: (lang: Language) => void;
  children: React.ReactNode;
}> = ({ initialLanguage = "id", onLanguageChange, children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem("app_language") as Language;
      if (saved === "en" || saved === "id") return saved;
    } catch {}
    return initialLanguage;
  });

  useEffect(() => {
    if (initialLanguage && initialLanguage !== language) {
      setLanguageState(initialLanguage);
    }
  }, [initialLanguage]);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "app_language" && (e.newValue === "en" || e.newValue === "id")) {
        setLanguageState(e.newValue as Language);
      }
    };
    const handleCustomLang = (e: CustomEvent<Language>) => {
      if (e.detail === "en" || e.detail === "id") {
        setLanguageState(e.detail);
      }
    };
    window.addEventListener("storage", handleStorage);
    window.addEventListener("app_language_change" as any, handleCustomLang);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("app_language_change" as any, handleCustomLang);
    };
  }, []);

  const setLanguage = (newLang: Language) => {
    setLanguageState(newLang);
    try {
      localStorage.setItem("app_language", newLang);
      document.documentElement.setAttribute("lang", newLang);
      window.dispatchEvent(new CustomEvent("app_language_change", { detail: newLang }));
    } catch {}
    if (onLanguageChange) {
      onLanguageChange(newLang);
    }
  };

  const t = (key: TranslationKey, fallback?: string): string => {
    const dict = translations[language] || translations.en;
    if (key in dict) {
      return (dict as any)[key];
    }
    const enDict = translations.en;
    if (key in enDict) {
      return (enDict as any)[key];
    }
    return fallback || key;
  };

  return React.createElement(
    LanguageContext.Provider,
    { value: { language, setLanguage, t } },
    children
  );
};

export const useLanguage = () => useContext(LanguageContext);

export const translate = (lang: Language, key: TranslationKey, fallback?: string): string => {
  const dict = translations[lang] || translations.en;
  return (dict as any)[key] || (translations.en as any)[key] || fallback || key;
};
