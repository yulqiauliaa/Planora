# Product Requirements Document (PRD)

## 1. Gambaran Produk

**Nama aplikasi:** PLANORA - Manajemen Proyek Tim  
**Deskripsi:** Aplikasi kolaborasi untuk mengelola proyek, tugas, dan pemantauan progres.

## 2. Pengguna dan Aturan Bisnis

### Jenis pengguna

- Project manager
- Anggota tim

### Aturan bisnis

- Role Project Manager dan Anggota Tim berlaku pada keanggotaan proyek, bukan akun; satu pengguna dapat memiliki role berbeda pada proyek berbeda.
- Semua pengguna terautentikasi dapat membuat proyek dan pembuat otomatis menjadi Project Manager proyek tersebut.
- Hanya anggota proyek yang dapat mengakses proyek internal; aksi pengelolaan dibatasi kepada Project Manager proyek.
- Project Manager mana pun pada proyek dapat mengarsipkan proyek; pengarsipan dan penghapusan tugas menggunakan soft delete agar riwayat tetap tersimpan.
- Project Manager dapat mengubah role anggota proyek atau mengeluarkan anggota; anggota dapat keluar sendiri. Proyek aktif harus selalu memiliki minimal satu Project Manager.
- Project Manager proyek mengelola tugas dan penugasan; anggota dapat mengubah status tugas yang ditugaskan kepadanya.
- Transisi status yang diizinkan adalah `TODO` → `IN_PROGRESS`, `IN_PROGRESS` → `TODO` atau `DONE`, dan `DONE` → `IN_PROGRESS`.
- Setiap perubahan status dan pencatatan riwayat harus terjadi secara atomik.
- Komentar hanya dapat diubah atau dihapus oleh pembuatnya.

## 3. Fitur Wajib

- CRUD proyek.
- Pengelolaan anggota.
- CRUD tugas.
- Pengaturan prioritas dan tenggat waktu.
- Penetapan penanggung jawab.
- Komentar pada tugas atau proyek.
- Pengelolaan status dan laporan progres.

Semua fitur wajib harus terhubung ke database dan dapat diuji melalui domain atau subdomain aplikasi yang online.

Setiap proyek wajib memiliki frontend, backend, database, sistem login, hak akses pengguna, fitur CRUD, Docker, VPS, domain atau subdomain, dan HTTPS.

## 4. Persyaratan Aplikasi

- Aplikasi full-stack dengan backend dan database.
- Minimal dua role pengguna.
- Minimal tiga modul CRUD utama.
- Minimal lima tabel database relasional.
- Fitur login, logout, dan dashboard.
- Pencarian dan filter data.
- Desain responsif.
- Proses bisnis sesuai dengan kebutuhan proyek.

## 5. Teknologi Pengembangan

- HTML5, CSS3, dan JavaScript (frontend menggunakan React 19, TypeScript, dan Vite).
- TanStack Query 5 digunakan untuk mengambil, menyimpan cache, dan menyegarkan data dashboard, tugas, dan detail proyek.
- Frontend menggunakan Tailwind CSS 4 sebagai satu-satunya sistem styling; seluruh tampilan aplikasi memakai utility classes Tailwind.
- Backend menggunakan Laravel, Express, Django, atau FastAPI (pilihan: Express 5 dengan Node.js dan TypeScript).
- Database menggunakan MySQL, MariaDB, atau PostgreSQL (pilihan: PostgreSQL 16 dengan Prisma ORM 6).
- Kontrak endpoint tersedia melalui dokumentasi OpenAPI/Swagger pada `/api-docs`.
- Git dan GitHub (pilihan: Git dan GitHub).
- Docker dan Docker Compose (pilihan: Docker dan Docker Compose).
- VPS Linux, domain, dan HTTPS (target deployment: VPS Linux dengan domain atau subdomain dan HTTPS).

## 6. Keamanan Aplikasi

- Password harus disimpan menggunakan hashing yang aman.
- Input harus divalidasi di backend.
- Hak akses harus diperiksa di server.
- Query harus menggunakan ORM atau parameterized queries.
- Rahasia tidak boleh disimpan di repository.
- File yang diunggah harus divalidasi.
- Data pribadi nyata tidak boleh digunakan.
- Pembayaran, jika ada, hanya berbentuk simulasi.

## 7. Ketentuan Kelompok

- Setiap anggota harus berkontribusi.
- Seluruh pekerjaan menggunakan GitHub.
- Commit harus mencerminkan pekerjaan yang dilakukan.
- Semua anggota harus memahami aplikasi.
- Library dan AI boleh digunakan secara bertanggung jawab.
- Penguasaan individu akan diuji saat presentasi.

## 8. Persyaratan Docker

- Membuat `Dockerfile`.
- Membuat `compose.yaml`.
- Container aplikasi dan database harus dapat berjalan.
- Menggunakan volume untuk persistensi data.
- Mengatur environment dan secrets.
- Menyediakan restart policy.
- Log Docker dapat diperiksa.
- Proses build dan start didokumentasikan.

## 9. Persyaratan VPS dan Domain

- Aplikasi di-deploy pada VPS Linux.
- Setiap kelompok memiliki domain atau subdomain yang unik.
- DNS dikonfigurasi dengan benar.
- Menggunakan reverse proxy Caddy atau Nginx.
- HTTPS aktif dengan sertifikat TLS yang valid.
- Database tidak diekspos ke internet.
- Akses server mengikuti arahan administrator.

## 10. Struktur File Minimum

```text
project/
├── src/
├── database/
├── Dockerfile
├── compose.yaml
├── .dockerignore
├── .env.example
├── .gitignore
├── README.md
└── docs/
    ├── deployment.md
    └── testing.md
```

## 11. Perintah Docker yang Harus Dipahami

```bash
docker build
docker ps
docker images
docker logs
docker exec
docker compose up -d
docker compose down
docker compose ps
docker compose logs
docker stats
```

## 12. Pengumpulan Tugas Besar UAS

- Proposal proyek.
- Use case diagram dan ERD.
- Frontend responsif.
- Backend dan database.
- Login dan hak akses.
- Minimal tiga modul CRUD.
- Proses bisnis utama.
- `Dockerfile` dan Docker Compose.
- Persistensi data.
- Aplikasi online di VPS.
- Domain atau subdomain aktif.
- HTTPS valid.
- Pengujian dan dokumentasi.
- Repository GitHub.
- Laporan akhir dalam format PDF.
- Slide presentasi.
- Video demonstrasi.
- Akun demo yang dikirim melalui LMS privat.
