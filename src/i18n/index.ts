import React, { createContext, useContext, useState, useEffect } from "react";

export type Language = "en" | "id";

export const translations = {
  en: {
    // Navigation / Sidebar
    nav_overview: "Overview",
    nav_servers: "Servers Management",
    nav_topology: "Network Topology",
    nav_services: "Service Monitoring",
    nav_systemd: "Systemctl Services",
    nav_zabbix: "Zabbix Agent 2",
    nav_snmp: "SNMP Monitors",
    nav_nti: "NTI Enviromux Telemetry",
    nav_ups: "UPS Power Telemetry",
    nav_bandwidth: "Bandwidth & Speedtest",
    nav_sla: "SLA Availability Report",
    nav_cron: "Cron Jobs & Tasks",
    nav_db_queries: "Database Query Monitor",
    nav_exclusions: "Exclusion Requests",
    nav_users: "Users Management",
    nav_groups: "Cluster Groups",
    nav_downtime: "Downtime History",
    nav_audit: "Audit Logs",
    nav_logs: "Live System Logs",
    nav_settings: "System Settings",
    nav_logout: "Sign Out",
    nav_enterprise_monitor: "Enterprise Monitor",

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
    ov_sla_title: "Global SLA & Cluster Groups",
    ov_sla_desc: "Network availability aggregated from grouped monitoring responses",
    ov_global_sla_avg: "Global SLA Average",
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
    st_polling_interval: "Background Polling Interval",
    st_ping_packets: "ICMP Ping Packet Count",
    st_warning_latency: "Warning Latency Threshold",
    st_critical_latency: "Critical Latency Threshold",
    st_ping_timeout: "Ping Timeout Limit",

    // Telegram & Webhook
    st_telegram_title: "Telegram Bot Alert Dispatcher",
    st_telegram_token: "Telegram Bot Token",
    st_telegram_chat_id: "Target Chat ID / Channel ID",
    st_telegram_test: "Send Test Alert",
    st_webhook_title: "Generic Webhook Alerting (JSON POST)",
    st_webhook_url: "Webhook Endpoint URL",

    // Telemetry Settings
    st_nti_temp_warn: "Room Temp Warning Threshold",
    st_nti_temp_crit: "Room Temp Critical Threshold",
    st_nti_hum_warn: "Humidity Warning Max Threshold",
    st_ups_battery_min: "UPS Battery Minimum Warning Level",

    // Maintenance Settings
    st_prune_logs: "Auto-Prune Server Logs After",
    st_backup_max: "Maximum Retained Backup Snapshots",
    st_db_backup: "Database Backup & Disaster Recovery",
    st_export_backup: "Download JSON Backup Snapshot",
    st_import_backup: "Restore Database from Snapshot",
  },
  id: {
    // Navigation / Sidebar
    nav_overview: "Ringkasan",
    nav_servers: "Manajemen Server",
    nav_topology: "Topologi Jaringan",
    nav_services: "Pemantauan Layanan",
    nav_systemd: "Layanan Systemctl",
    nav_zabbix: "Zabbix Agent 2",
    nav_snmp: "Monitor SNMP",
    nav_nti: "Telemetri NTI Enviromux",
    nav_ups: "Telemetri Daya UPS",
    nav_bandwidth: "Bandwidth & Uji Kecepatan",
    nav_sla: "Laporan Ketersediaan SLA",
    nav_cron: "Tugas & Pekerjaan Cron",
    nav_db_queries: "Monitor Query Database",
    nav_exclusions: "Permintaan Pengecualian",
    nav_users: "Manajemen Pengguna",
    nav_groups: "Grup Kluster",
    nav_downtime: "Riwayat Downtime",
    nav_audit: "Log Audit Aktivitas",
    nav_logs: "Log Sistem Langsung",
    nav_settings: "Pengaturan Sistem",
    nav_logout: "Keluar",
    nav_enterprise_monitor: "Monitor Enterprise",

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
    ov_sla_title: "SLA Global & Grup Kluster",
    ov_sla_desc: "Ketersediaan jaringan terakumulasi dari hasil pemantauan grup",
    ov_global_sla_avg: "Rata-rata SLA Global",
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
    st_polling_interval: "Interval Pemantauan Latar Belakang",
    st_ping_packets: "Jumlah Paket ICMP Ping",
    st_warning_latency: "Batas Latensi Peringatan (Warning)",
    st_critical_latency: "Batas Latensi Kritis (Critical)",
    st_ping_timeout: "Batas Waktu Tunggu Ping (Timeout)",

    // Telegram & Webhook
    st_telegram_title: "Pengirim Peringatan Bot Telegram",
    st_telegram_token: "Token Bot Telegram",
    st_telegram_chat_id: "Target Chat ID / Channel ID",
    st_telegram_test: "Kirim Uji Peringatan",
    st_webhook_title: "Integrasi Webhook Kustom (JSON POST)",
    st_webhook_url: "URL Endpoint Webhook",

    // Telemetry Settings
    st_nti_temp_warn: "Batas Peringatan Suhu Ruang",
    st_nti_temp_crit: "Batas Kritis Suhu Ruang",
    st_nti_hum_warn: "Batas Maksimal Kelembaban",
    st_ups_battery_min: "Level Minimal Baterai UPS",

    // Maintenance Settings
    st_prune_logs: "Pembersihan Otomatis Log Server Setelah",
    st_backup_max: "Batas Maksimal Cadangan Disimpan",
    st_db_backup: "Pencadangan & Pemulihan Database",
    st_export_backup: "Unduh Berkas Cadangan JSON",
    st_import_backup: "Pulihkan Database dari Berkas",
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
}> = ({ initialLanguage = "en", onLanguageChange, children }) => {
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

  const setLanguage = (newLang: Language) => {
    setLanguageState(newLang);
    try {
      localStorage.setItem("app_language", newLang);
      document.documentElement.setAttribute("lang", newLang);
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
