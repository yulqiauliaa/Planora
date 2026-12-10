# Planora

Planora adalah aplikasi pengelolaan proyek dan tugas tim.

## Persyaratan

- Node.js dan npm
- Docker Desktop dengan Docker Compose untuk database lokal, atau akses ke database PostgreSQL yang sudah tersedia

## Menjalankan pertama kali dengan PostgreSQL lokal

Jalankan setiap bagian di terminal PowerShell terpisah.

### 1. Jalankan database

Dari folder utama repository:

```powershell
docker compose up -d db
```

Database lokal menggunakan port `5432`. Konfigurasi awalnya ada di `docker-compose.yml`. Password `password123` hanya untuk database Docker lokal; jangan gunakan untuk database online.

### 2. Siapkan dan jalankan backend

```powershell
cd backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm install
```

Buka `backend/.env` dan sesuaikan:

- `JWT_SECRET`: ganti placeholder dengan nilai acak minimal 32 karakter.
- `DATABASE_URL`: contoh pada `.env.example` sudah sesuai dengan PostgreSQL lokal di `docker-compose.yml`.
- `FRONTEND_URL` dan `FRONTEND_ORIGINS`: gunakan origin frontend yang ditampilkan Vite. Nilai awalnya `http://localhost:5173`.

Lalu jalankan:

```powershell
npm run db:generate
npm run db:migrate
```

Jika ingin akun Project Manager untuk pengujian, isi `SEED_MANAGER_EMAIL` dan `SEED_MANAGER_PASSWORD` terlebih dahulu. Password seed harus minimal 12 karakter. Kemudian jalankan:

```powershell
npm run db:seed
```

Seed membuat atau memperbarui akun dengan email tersebut menjadi Project Manager. Jalankan hanya jika memang ingin membuat atau mengatur ulang akun manager.

Terakhir, jalankan backend:

```powershell
npm run dev
```

API berjalan pada `http://localhost:4000`.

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

1. Pastikan Docker Desktop berjalan, lalu dari folder utama jalankan `docker compose up -d db`.
2. Jalankan `npm run dev` dari folder `backend` di satu terminal.
3. Jalankan `npm run dev` dari folder `frontend` di terminal lain.

Tidak perlu mengulang `npm install`, migrasi, atau seed setiap kali menjalankan aplikasi.

## Menggunakan Supabase

Jika backend diarahkan ke Supabase, atur `DATABASE_URL` di `backend/.env` menggunakan connection string dari dashboard Supabase. Sesuaikan `FRONTEND_URL` dan `FRONTEND_ORIGINS` dengan origin frontend. Untuk database bersama, koordinasikan dengan tim lalu terapkan migrasi menggunakan `npx prisma migrate deploy` dari folder `backend`; jangan menjalankan `npm run db:migrate` pada database bersama.

## Pemeriksaan dan penghentian

- Backend: `npm test` dan `npm run build` dari folder `backend`.
- Frontend: `npm run lint` dan `npm run build` dari folder `frontend`.
- Hentikan server dengan `Ctrl+C` pada terminal masing-masing.
- Hentikan database lokal dengan `docker compose down`. Jangan gunakan `docker compose down -v` jika ingin mempertahankan data lokal.
