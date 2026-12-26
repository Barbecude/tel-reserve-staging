# Tel Reserve

Sistem reservasi dan peminjaman ruangan kampus berbasis web untuk mahasiswa, organisasi, dan staf Telkom University guna mempermudah pengecekan ketersediaan ruang, pengajuan peminjaman, serta persetujuan jadwal secara terpusat.

---

## Identitas

| | |
|---|---|
| Mata kuliah | Pemrograman Berbasis Web 2 (GBK2CAB4) |
| Program studi | D3 Rekayasa Perangkat Lunak Aplikasi |
| Kelas | BD3IF-49-REG-02 |
| Nama kelompok | Kelompok 08 — Tel Reserve |

## Anggota

Setiap anggota memegang minimal satu fitur utuh — dari migration sampai tampilannya.
Tidak ada peran yang hanya mengerjakan dokumen, slide, atau desain.

| Nama | NIM | Fitur yang dipegang |
|---|---|---|
| MOESES YUNUS LUMBAN GAOL | 607062530010 | 1. Registrasi dan Login<br>2. Dashboard User & Staff<br>3. Katalog & Kelola Fasilitas (CRUD Ruangan & Upload Foto)<br>4. Detail Fasilitas<br>5. Pencarian dan Filter Fasilitas<br>6. Peminjaman Fasilitas<br>7. Pengecekan Ketersediaan<br>8. Persetujuan (Approval Staff)<br>9. Pembatalan Peminjaman<br>10. Riwayat Peminjaman |
| MUHAMMAD ZEVALDO TRIJIALGHI | 607062500029 | 11. Notifikasi Asinkron (Message Broker)<br>12. Google Calendar Integration<br>13. Chatbot AI<br>14. Profil dan Pengaturan Akun<br>15. RBAC (Role-Based Access Control)<br>16. Pengujian Otomatis & CI/CD (GitHub Actions & Staging) |

Fitur yang dikerjakan berdua ditulis atas nama keduanya, dengan baris
`Co-authored-by: Nama <email>` pada pesan commit supaya jejaknya terbaca untuk berdua.

## Arsitektur Singkat

Frontend SPA berbasis React memanggil REST API Backend Laravel secara terpisah menggunakan autentikasi token Laravel Sanctum untuk membedakan hak akses peran `mahasiswa` dan `staff`. Backend Laravel mengelola seluruh data pengguna, katalog ruangan, berkas peminjaman, serta transaksi reservasi di PostgreSQL (Neon), sekaligus terintegrasi dengan Google Calendar API dan layanan AI (Google Gemini / OpenRouter dengan tool calling). Alur peristiwa seperti pengiriman notifikasi status pengajuan, pembatalan, dan persetujuan peminjaman dikirim secara asinkron melalui message broker RabbitMQ dan diproses oleh Laravel queue worker.

| Bagian | Teknologi | Letak di repositori |
|---|---|---|
| Backend (wajib Laravel) | Laravel 13 · PHP 8.3 · Laravel Sanctum | `backend/` |
| Frontend (bebas) | React 19 · Vite 8 | `frontend/` |
| Basis data | PostgreSQL (Neon) | — |
| Message broker | RabbitMQ lewat CloudAMQP | — |
| Layanan AI | Google Gemini API (fallback OpenRouter) | — |
| CI/CD & Staging | GitHub Actions · Docker · Railway | `.github/workflows/ci.yml`, `backend/Dockerfile` |

## Cara Menjalankan

Prasyarat perangkat lunak agar dapat dijalankan di perangkat penguji:
- **PHP** `^8.3` (dikembangkan pada `PHP 8.3.12`) & **Composer** `2.x`
- **Node.js** `>=20` (dikembangkan pada `Node.js v24.22.1`) & **npm**
- **PostgreSQL** `>=15` (buat basis data kosong bernama `tel_reserve` terlebih dahulu)

### Backend

```bash
cd backend
cp .env.example .env
composer install
php artisan key:generate
php artisan migrate --seed
php artisan serve --port=8001
```

### Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

### Worker dan message broker

```bash
cd backend && php artisan queue:work
```

## Berkas `.env` yang Perlu Disalin

`.env` **tidak pernah ikut ter-commit**. Yang ada di repositori hanya `.env.example`.

| Berkas | Disalin menjadi | Yang wajib diisi sendiri |
|---|---|---|
| `backend/.env.example` | `backend/.env` | Kredensial PostgreSQL (`DB_*` / `DB_URL`), kunci layanan AI (`GOOGLE_AI_KEY` atau `OPENROUTER_API_KEY`), kredensial Google Calendar API, dan alamat message broker RabbitMQ (`RABBITMQ_URL`) |
| `frontend/.env.example` | `frontend/.env` | Alamat REST API backend (`VITE_API_BASE_URL`, default: `http://127.0.0.1:8001`) |

## Alamat Staging & Dokumentasi API

| | |
|---|---|
| Frontend (Staging) | https://tel-reserve.up.railway.app |
| Backend API (Staging) | https://tel-reserve-api.up.railway.app |
| Health Check API | https://tel-reserve-api.up.railway.app/api/health |
| Dokumentasi REST API | [docs/API.md](docs/API.md) |

## Known Issues & Catatan Teknis

- **Google Calendar OAuth di Staging:** Aplikasi Google OAuth masih dalam mode *Testing* di Google Cloud Console, sehingga hanya akun Google yang terdaftar sebagai *Test User* yang bisa menyelesaikan alur OAuth penuh; untuk akun lain tersedia fallback tautan template Google Calendar.
- **Batas Kuota Free Tier Layanan Eksternal:** Layanan staging berjalan di tier gratis Railway, Neon PostgreSQL, CloudAMQP, dan Google Gemini API, sehingga permintaan pertama setelah idle dapat mengalami *cold start* singkat beberapa detik.
- **Upload Foto di Container Ephemeral:** Foto ruangan/profil yang diunggah ke filesystem lokal container staging bersifat *ephemeral* (akan ter-reset saat container di-redeploy).

## Titik Periksa

Tandai dengan `git tag`, lalu `git push origin <tag>`.

| Tag | Diminta setelah materi | Yang sudah harus berdiri | Status |
|---|---|---|---|
| `m1` | Authentication dan RBAC | Repositori, ERD, login, dua peran | [x] |
| `m2` | REST API dan integrasi frontend | CRUD lengkap, backend API terpisah | [x] |
| `m3` | Dasar microservices dan API eksternal | Satu integrasi API eksternal berjalan | [x] |
| `assessment-2` | — | Ditandai sebelum demo Assessment 2 | [x] |
| `assessment-3` | — | Ditandai sebelum demo Assessment 3 | [ ] |

Aspek **Kemajuan dan hasil** dinilai dari riwayat commit sepanjang semester, bukan dari
keadaan akhir aplikasi. Commit kecil dan sering, dari semua anggota.

## Yang Membatalkan Nilai

- Menyalin proyek kelompok lain, angkatan sebelumnya, atau repositori publik tanpa menyebutkan sumbernya
- Seluruh commit berasal dari satu akun, sementara anggota lain tidak punya jejak sama sekali
- Ada anggota yang sama sekali tidak menulis kode
- Mengganti judul atau studi kasus tanpa persetujuan
- Tidak hadir saat presentasi tanpa keterangan

Memakai AI **tidak** mengurangi nilai. Yang mengurangi nilai adalah menyerahkan kode yang
tidak bisa dijelaskan maupun diubah sendiri saat ditanya penguji.
