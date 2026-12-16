# Planora

Planora adalah aplikasi pengelolaan proyek dan tugas tim.

## Persyaratan

- Node.js dan npm
- Docker Desktop dengan Docker Compose untuk database lokal, atau akses ke database PostgreSQL yang sudah tersedia

## Menjalankan pertama kali dengan PostgreSQL lokal

Jalankan setiap bagian di terminal PowerShell terpisah.

### 1. Jalankan database

Dari folder utama repository, siapkan environment Compose:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Isi `POSTGRES_PASSWORD` dengan nilai acak URL-safe. Untuk lokal maupun produksi, jangan gunakan password contoh atau menyimpan `.env` ke Git. Jalankan PostgreSQL dengan port hanya terikat ke komputer lokal:

```powershell
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d db
```

Port database lokal tersedia di `localhost:5432`; Compose produksi tidak memublikasikan port database.

Jika memakai data lokal lama dari Compose sebelumnya, volume PostgreSQL tersebut memakai user `admin` dan password yang ditetapkan saat volume pertama kali dibuat (konfigurasi awal lama: `password123`). Cocokkan `.env` root dan `backend/.env` dengan kredensial volume itu; mengganti environment Compose tidak mengubah kredensial pada volume yang sudah terinisialisasi.

### 2. Siapkan dan jalankan backend

```powershell
cd backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm install
```

Buka `backend/.env` dan sesuaikan:

- `JWT_SECRET`: ganti placeholder dengan nilai acak minimal 32 karakter.
- `DATABASE_URL`: samakan user dan password dengan `POSTGRES_USER` dan `POSTGRES_PASSWORD` pada `.env` root.
- `FRONTEND_URL` dan `FRONTEND_ORIGINS`: gunakan origin frontend yang ditampilkan Vite. Nilai awalnya `http://localhost:5173`.

Lalu jalankan:

```powershell
npm run db:generate
npm run db:migrate
```

Untuk membuat akun, proyek, dan tugas contoh, isi `SEED_DEMO_EMAIL` dan `SEED_DEMO_PASSWORD` terlebih dahulu. Password seed harus minimal 12 karakter. Kemudian jalankan:

```powershell
npm run db:seed
```

Seed membuat atau memperbarui akun demo beserta proyek contoh, menempatkan akun demo sebagai Project Manager pada proyek itu, dan membuat satu tugas contoh. Jalankan hanya pada database yang memang ingin diberi data demo.

Terakhir, jalankan backend:

```powershell
npm run dev
```

API berjalan pada `http://localhost:4000`.
Dokumentasi interaktif API tersedia di `http://localhost:4000/api-docs`; spesifikasi OpenAPI JSON tersedia di `http://localhost:4000/api-docs.json`.

### 3. Siapkan dan jalankan frontend

Di terminal PowerShell baru, dari folder utama repository:

```powershell
cd frontend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm install
npm run dev
```

Buka alamat yang ditampilkan Vite, biasanya `http://localhost:5173`. Frontend mengirim permintaan `/api` melalui proxy Vite ke backend di port `4000`.

Jika Vite memilih port lain karena `5173` sedang digunakan, sesuaikan `FRONTEND_URL` dan `FRONTEND_ORIGINS` di `backend/.env` dengan origin yang ditampilkan, lalu restart backend.

### 4. Fitur pemulihan kata sandi (opsional)

Untuk mengirim email pemulihan, isi `SMTP_USER`, `SMTP_APP_PASSWORD`, dan bila perlu `SMTP_FROM` di `backend/.env`. Gmail memerlukan Google App Password; jangan gunakan password akun Gmail biasa. Tanpa konfigurasi SMTP, fitur aplikasi lain tetap dapat diuji, tetapi pengiriman email pemulihan tidak tersedia.

## Menjalankan kembali

Setelah setup pertama selesai, biasanya cukup:

1. Pastikan Docker Desktop berjalan, lalu dari folder utama jalankan `docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d db`.
2. Jalankan `npm run dev` dari folder `backend` di satu terminal.
3. Jalankan `npm run dev` dari folder `frontend` di terminal lain.

Tidak perlu mengulang `npm install`, migrasi, atau seed setiap kali menjalankan aplikasi.

## Menggunakan Supabase

Jika backend diarahkan ke Supabase, atur `DATABASE_URL` di `backend/.env` menggunakan connection string dari dashboard Supabase. Sesuaikan `FRONTEND_URL` dan `FRONTEND_ORIGINS` dengan origin frontend. Untuk database bersama, koordinasikan dengan tim lalu terapkan migrasi menggunakan `npx prisma migrate deploy` dari folder `backend`; jangan menjalankan `npm run db:migrate` pada database bersama.

## Deploy ke VPS dengan Docker dan HTTPS

1. Arahkan DNS `A` record domain ke alamat IP VPS. Buka firewall hanya untuk SSH, HTTP, dan HTTPS (port 22, 80, 443).
2. Salin repository ke VPS, lalu salin `.env.example` menjadi `.env`.
3. Isi `DOMAIN` tanpa skema (contoh `planora.example.com`), `POSTGRES_USER`, password PostgreSQL acak yang URL-safe, nama database, dan `JWT_SECRET` acak minimal 32 karakter. Jangan unggah atau commit `.env`.
   Untuk email pemulihan kata sandi, konfigurasi `SMTP_USER`, `SMTP_APP_PASSWORD`, dan opsional `SMTP_FROM` di `.env`; gunakan Gmail App Password, bukan password akun.
4. Dari folder repository, jalankan:

   ```sh
   docker compose up -d --build
   ```

   Compose menunggu database sehat, menerapkan migrasi, lalu menjalankan backend, frontend, dan Caddy. Caddy meminta serta memperpanjang sertifikat HTTPS otomatis. Hanya Caddy yang membuka port 80 dan 443; database dan aplikasi hanya dapat diakses melalui jaringan internal Compose.
5. Periksa status dan log:

   ```sh
   docker compose ps
   docker compose logs --tail=100
   ```

   Setelah status layanan sehat dan DNS aktif, buka `https://<DOMAIN>` lalu uji registrasi, login, proyek, dan tugas.
   Dokumentasi API tersedia di `https://<DOMAIN>/api-docs`.

## Pemeriksaan dan penghentian

- Backend: `npm test` dan `npm run build` dari folder `backend`.
- Integrasi role proyek: jalankan pada database PostgreSQL khusus pengujian setelah migrasi diterapkan. Set `TEST_DATABASE_URL` ke database terpisah yang namanya mengandung `test`, set `DATABASE_URL` ke nilai yang sama, lalu jalankan `npm run test:integration`. Jangan arahkan tes ini ke database produksi atau database bersama.
- Frontend: `npm run lint` dan `npm run build` dari folder `frontend`.
- Matriks hasil QA: [Dokumen Pengujian](docs/Dokumen_Pengujian.md) dan [PDF](docs/Dokumen_Pengujian.pdf).
- Hentikan server dengan `Ctrl+C` pada terminal masing-masing.
- Hentikan database lokal dengan `docker compose -f docker-compose.yml -f docker-compose.dev.yml down`. Jangan gunakan `down -v` jika ingin mempertahankan data lokal.
