# Dokumentasi REST API — Tel Reserve

Dokumentasi seluruh endpoint REST API Backend Laravel **Tel Reserve**.

- **Base URL (Lokal):** `http://127.0.0.1:8001/api`
- **Base URL (Staging):** `https://tel-reserve-api.up.railway.app/api`
- **Format:** JSON (`Accept: application/json`, `Content-Type: application/json`)
- **Autentikasi:** Bearer Token via Laravel Sanctum (`Authorization: Bearer <token>`)

---

## Ringkasan Kode Status HTTP

| Status | Arti | Contoh Kasus |
|---|---|---|
| `200 OK` | Permintaan berhasil | Ambil daftar ruang, detail ruang, approve/reject/cancel, profil |
| `201 Created` | Data baru berhasil dibuat | Registrasi, buat peminjaman ruang, tambah ruangan (staff) |
| `401 Unauthorized` | Token tidak ada / tidak valid | Guest mengakses endpoint yang butuh login (`auth:sanctum`) |
| `403 Forbidden` | Peran atau kepemilikan tidak sesuai | Mahasiswa mengakses endpoint `/staff/*`, atau membatalkan reservasi milik user lain |
| `404 Not Found` | Resource tidak ditemukan | ID ruangan / reservasi / notifikasi tidak ada |
| `422 Unprocessable Entity` | Validasi gagal atau aturan bisnis dilanggar | Double booking pada slot yang penuh, approve/reject reservasi yang bukan `pending`, login gagal |

---

## 1. Health Check

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| `GET` | `/health` | Publik | Mengecek status hidup API (`{"status":"ok"}`) |

---

## 2. Autentikasi (`/auth`)

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| `POST` | `/auth/register` | Publik | Daftar akun baru (`mahasiswa` / `staff`), mengembalikan token Sanctum (`201`) |
| `POST` | `/auth/login` | Publik | Login dengan email & password, mengembalikan token Sanctum (`200`) |
| `GET` | `/auth/me` | Bearer | Mengambil profil user yang sedang login (`200`) |
| `POST` | `/auth/logout` | Bearer | Mencabut token aktif (`200`) |

### Contoh `POST /auth/login`
```json
// Request
{
  "email": "mahasiswa@student.telkomuniversity.ac.id",
  "password": "password123"
}

// Response 200 OK
{
  "token": "1|xxxxxxxxxxxxxxxxxxxx",
  "user": {
    "id": 2,
    "name": "Moses",
    "email": "mahasiswa@student.telkomuniversity.ac.id",
    "role": "mahasiswa"
  }
}
```

---

## 3. Katalog Ruangan & Dashboard

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| `GET` | `/rooms` | Publik | Daftar ruangan. Query opsional: `q` (pencarian), `category` (`all`, `diskusi`, `lab`, `aula`, `kelas`), `capacity` (`1-5`, `6-10`, `11-40`, `40+`), `recommended=1` |
| `GET` | `/rooms/{room}` | Publik | Detail ruangan beserta ketersediaan 4 slot waktu (`08.00 - 10.00`, `10.00 - 12.00`, `12.00 - 14.00`, `14.00 - 16.00`). Query opsional: `date` |
| `GET` | `/dashboard` | Bearer | Ringkasan jadwal terdekat user dan 3 ruangan rekomendasi |

---

## 4. Peminjaman & Riwayat (`/reservations`)

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| `GET` | `/reservations` | Bearer | Daftar riwayat peminjaman milik user beserta ringkasan jumlah per status (`summary`). Query opsional: `status` (`pending`, `confirmed`, `rejected`, `cancelled`), `q` |
| `POST` | `/reservations` | Bearer | Membuat pengajuan peminjaman baru (`status: pending`), mengecek bentrok slot (`422`), opsional sinkron Google Calendar, dan mengirim notifikasi asinkron ke RabbitMQ (`201`) |
| `PATCH` | `/reservations/{reservation}/cancel` | Bearer | Membatalkan peminjaman milik sendiri yang berstatus `pending` atau `confirmed` dan membebaskan kembali slot waktu (`200` / `403` / `422`) |

### Contoh `POST /reservations`
```json
// Request
{
  "room_id": 1,
  "date_label": "Kamis, 3 Des 2026",
  "time_slot": "14.00 - 16.00",
  "schedule_label": "Kamis, 3 Des 2026, 14.00 - 16.00",
  "purpose": "Diskusi Tugas Besar PBW 2",
  "attendee_count": 8,
  "synced_to_calendar": true
}

// Response 201 Created
{
  "message": "Peminjaman ruang berhasil dibuat.",
  "reservation": {
    "id": 12,
    "room_id": 1,
    "schedule_label": "Kamis, 3 Des 2026, 14.00 - 16.00",
    "status": "pending",
    "synced_to_calendar": false
  }
}
```

---

## 5. Panel Staff & Approval (RBAC `role:staff`)

Seluruh endpoint di bawah memerlukan Bearer token dengan peran `staff` (peran lain mengembalikan `403 Forbidden`).

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| `GET` | `/staff/overview` | Staff | Statistik ruangan/reservasi/user, daftar ruangan, dan 25 pengajuan terbaru (prioritas `pending`) |
| `PATCH` | `/staff/reservations/{reservation}/approve` | Staff | Menyetujui pengajuan `pending` → `confirmed` dan mengirim notifikasi asinkron via RabbitMQ |
| `PATCH` | `/staff/reservations/{reservation}/reject` | Staff | Menolak pengajuan `pending` → `rejected` (body opsional: `{"reason": "..."}`), membebaskan slot, dan mengirim notifikasi asinkron |
| `POST` | `/staff/rooms` | Staff | Menambah ruangan baru (mendukung `multipart/form-data` untuk upload foto) (`201`) |
| `PUT` | `/staff/rooms/{room}` | Staff | Memperbarui data ruangan |
| `DELETE` | `/staff/rooms/{room}` | Staff | Menghapus ruangan |

---

## 6. Notifikasi Asinkron (`/notifications`)

Notifikasi dibuat melalui `SendNotificationJob` yang dikirim ke message broker **RabbitMQ (CloudAMQP)** dan diproses oleh `php artisan queue:work`.

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| `GET` | `/notifications` | Bearer | Mengambil daftar notifikasi user dan jumlah belum dibaca |
| `PATCH` | `/notifications/read-all` | Bearer | Menandai seluruh notifikasi sebagai dibaca |
| `PATCH` | `/notifications/{notification}/read` | Bearer | Menandai satu notifikasi sebagai dibaca |
| `DELETE` | `/notifications/{notification}` | Bearer | Menghapus satu notifikasi |

---

## 7. Integrasi Google Calendar API (`/google-calendar`)

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| `GET` | `/google-calendar/status` | Bearer | Mengecek apakah akun Google Calendar user sudah terhubung |
| `GET` | `/google-calendar/connect` | Bearer | Mengembalikan URL otorisasi OAuth 2.0 Google Calendar |
| `GET` | `/google-calendar/callback` | Publik (OAuth) | Callback OAuth 2.0 dari Google untuk menyimpan access/refresh token lalu redirect ke frontend |
| `DELETE` | `/google-calendar/disconnect` | Bearer | Memutus koneksi Google Calendar user |
| `POST` | `/reservations/{reservation}/calendar-sync` | Bearer | Menyinkronkan reservasi tertentu ke Google Calendar user (atau mengembalikan tautan template bila OAuth belum terhubung) |

---

## 8. Chatbot AI (`/chatbot`)

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| `POST` | `/chatbot` | Publik / Opsional Bearer | Mengirim pesan ke asisten AI (Google Gemini / fallback OpenRouter) yang mendukung **Tool Calling** (`cek_ketersediaan`, `buat_peminjaman`, `daftar_jadwal_saya`) |

### Contoh `POST /chatbot`
```json
// Request
{
  "message": "Tolong cek Ruang Diskusi 2A untuk besok",
  "model": "gemini-2.5-flash",
  "history": []
}

// Response 200 OK
{
  "reply": "Ruang Diskusi 2A besok tersedia pada slot 08.00 - 10.00, 12.00 - 14.00, dan 14.00 - 16.00.",
  "model": "gemini-2.5-flash",
  "reservation_created": null,
  "needs_login": false,
  "needs_google_connect": false
}
```

---

## 9. Profil & Pengaturan Akun (`/profile`)

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| `GET` | `/profile` | Bearer | Mengambil data profil user |
| `POST` | `/profile` | Bearer | Memperbarui nama, email, NIM/NIP, atau foto profil (`multipart/form-data`) |
| `PUT` | `/profile/password` | Bearer | Memperbarui password akun |
