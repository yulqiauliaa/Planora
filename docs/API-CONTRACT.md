# Kontrak API Planora

> **Status:** Kontrak API v1 untuk implementasi frontend dan backend. Perubahan kontrak perlu disepakati lintas frontend dan backend.

## 1. Dasar dan Tujuan

Kontrak ini menerjemahkan [PRD.md](./PRD.md), [ERD.png](./ERD.png), dan [Use Case Planora.png](./Use%20Case%20Planora.png) menjadi batas integrasi frontend dan backend. API menggunakan REST dan JSON melalui Express; PostgreSQL diakses backend menggunakan Prisma.

### Keputusan dasar

- Prefix endpoint: `/api`. Belum ada versioning URL; perubahan kontrak yang tidak kompatibel perlu disepakati sebelum rilis.
- Format tanggal dan waktu: ISO 8601 dalam UTC.
- ID: diperlakukan sebagai nilai opak oleh frontend; frontend tidak boleh mengasumsikan format atau membuat ID sendiri.
- Role `PROJECT_MANAGER` dan `TEAM_MEMBER` melekat pada keanggotaan `ProjectMember`, bukan pada akun.
- Pengguna harus menjadi anggota proyek untuk mengakses data proyek. Satu akun dapat memiliki role berbeda pada proyek yang berbeda.
- Registrasi publik membuat akun tanpa role proyek. Pembuat proyek otomatis menjadi Project Manager pada proyek tersebut.

## 2. Autentikasi dan Keamanan

- `POST /api/auth/login` menerima email dan password. Password disimpan di server menggunakan hashing bcrypt dan tidak pernah dikembalikan dalam respons.
- `POST /api/auth/register` menerima nama, email, dan password; role ditentukan saat pengguna menjadi anggota proyek.
- Login dan registrasi dibatasi maksimal 10 percobaan per 15 menit per alamat IP.
- Login menghasilkan JWT akses dengan masa berlaku **60 menit**. Kirim token pada setiap permintaan terproteksi:

  ```http
  Authorization: Bearer <accessToken>
  ```

- Frontend sebaiknya menyimpan access token hanya selama sesi aplikasi dan tidak menyimpannya di `localStorage`.
- JWT memuat versi sesi akun. Perubahan kata sandi menaikkan versi tersebut dan langsung membatalkan token lama.
- `POST /api/auth/logout` mengakhiri sesi di sisi frontend dengan menghapus token. Token yang sudah diterbitkan tetap berlaku sampai kedaluwarsa kecuali versi sesi akun berubah.
- Semua pemeriksaan autentikasi dan otorisasi wajib dilakukan backend. ID pengguna dari token adalah sumber kebenaran untuk `createdById`, `userId`, dan `changedById`; jangan mempercayai nilai tersebut dari body request.
- Untuk proyek, tugas, komentar, dan riwayat yang tidak dapat diakses pengguna, balas `404` agar keberadaan resource tidak bocor. Gunakan `403` jika resource dapat diakses tetapi aksi dilarang oleh role.
- CORS produksi harus membatasi origin ke domain frontend yang disetujui; jangan memakai konfigurasi origin terbuka.

## 3. Role dan Hak Akses

| Aksi per proyek | Project manager | Anggota tim |
|---|---:|---:|
| Melihat proyek, tugas, komentar, dan progres proyek yang diikuti | Ya | Ya |
| Membuat proyek; pembuat otomatis menjadi Project Manager | Ya | Ya |
| Mengubah proyek | Ya, jika PM proyek | Tidak |
| Mengarsipkan proyek | PM pembuat; PM lain setelah pembuat keluar | Tidak |
| Melihat daftar anggota proyek | Ya | Ya |
| Menambah anggota dan mengubah role anggota | Ya | Tidak |
| Mengeluarkan anggota lain | Ya | Tidak |
| Keluar dari proyek sendiri | Ya, jika masih ada PM lain | Ya |
| Membuat, mengubah detail, menghapus, dan menetapkan penanggung jawab tugas | Ya, jika anggota proyek | Tidak |
| Mengubah status tugas | Semua tugas dalam proyek | Hanya tugas yang ditugaskan kepadanya |
| Membaca riwayat status | Ya, jika anggota proyek | Ya, jika anggota proyek |
| Membuat komentar pada tugas atau proyek | Ya, jika anggota proyek | Ya, jika anggota proyek |
| Mengubah atau menghapus komentar | Hanya komentar sendiri | Hanya komentar sendiri |
| Mencari pengguna untuk ditambahkan ke proyek | Ya | Tidak |

Role berlaku hanya pada proyek tempat keanggotaan tersebut tercatat. Setiap proyek aktif harus memiliki minimal satu PM. PM terakhir tidak dapat diturunkan, dikeluarkan, atau keluar (`409 Conflict`). Pengguna yang akan ditambahkan harus memiliki akun. Penghapusan anggota yang masih memiliki tugas aktif sebagai penanggung jawab juga ditolak dengan `409 Conflict`; tugas perlu ditugaskan ulang terlebih dahulu. Komentar hanya dapat diubah atau dihapus oleh pembuatnya, termasuk oleh PM.

## 4. Aturan Umum Endpoint

### Respons sukses

- `200 OK`: membaca atau mengubah resource.
- `201 Created`: membuat resource; respons menyertakan resource baru.
- `204 No Content`: logout atau menghapus resource; tidak ada response body.
- Daftar menggunakan format:

  ```json
  {
    "data": [],
    "meta": {
      "page": 1,
      "limit": 20,
      "total": 0
    }
  }
  ```

- Resource tunggal menggunakan `{ "data": { ... } }`.
- Parameter daftar: `page` (default `1`), `limit` (default `20`, maksimum `100`), dan `search` bila pencarian tersedia.
- `search` tidak peka huruf besar/kecil. Filter tanggal menerima ISO 8601 UTC; `dueBefore`, `dueAfter`, `from`, dan `to` bersifat inklusif.

### Respons error

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request tidak valid.",
    "details": []
  }
}
```

`details` boleh dihilangkan jika tidak ada rincian aman untuk ditampilkan. Jika ada, gunakan daftar `{ "field": "...", "message": "..." }`. Jangan mengirim stack trace, password, token, atau detail internal server.

| HTTP | Penggunaan |
|---|---|
| `400 Bad Request` | Body, parameter, enum, atau format tanggal tidak valid. |
| `401 Unauthorized` | Token tidak ada, tidak valid, atau kedaluwarsa; atau kredensial login salah. |
| `403 Forbidden` | Pengguna terautentikasi tetapi role tidak mengizinkan aksi. |
| `404 Not Found` | Resource tidak ada atau pengguna tidak memiliki akses ke proyeknya. |
| `409 Conflict` | Duplikasi atau perubahan bertentangan dengan keadaan resource, misalnya email sudah terdaftar, PM terakhir akan hilang, atau anggota masih memiliki tugas aktif. |
| `429 Too Many Requests` | Batas permintaan pemulihan kata sandi tercapai; maksimal 5 permintaan per 15 menit per alamat IP. |
| `502 Bad Gateway` | Pengiriman email pemulihan gagal. |
| `503 Service Unavailable` | Penyedia email belum dikonfigurasi atau tidak dapat dihubungi. |
| `500 Internal Server Error` | Kegagalan tak terduga; respons tidak memuat detail internal. |

## 5. Endpoint

Semua endpoint memerlukan JWT kecuali `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, dan `GET /api/health`.

### Autentikasi dan dashboard

| Method dan path | Hak akses | Request dan hasil |
|---|---|---|
| `GET /api/health` | Publik | Health check sederhana; tidak mengembalikan konfigurasi atau rahasia. Sudah tersedia pada backend awal. |
| `POST /api/auth/register` | Publik, dibatasi laju permintaan | Body `{ "name": "...", "email": "...", "password": "..." }`; membuat akun tanpa role proyek dan mengembalikan access token serta profil pengguna. |
| `POST /api/auth/login` | Publik, dibatasi laju permintaan | Body `{ "email": "...", "password": "..." }`; hasil access token dan profil pengguna. |
| `POST /api/auth/forgot-password` | Publik, dibatasi laju permintaan | Body `{ "email": "..." }`; mengirim tautan pemulihan satu kali jika email terdaftar. Respons tidak membocorkan apakah akun ada. |
| `POST /api/auth/reset-password` | Publik, dibatasi laju permintaan | Body `{ "token": "...", "password": "..." }`; token berlaku satu jam dan hanya dapat digunakan sekali. Semua sesi lama dibatalkan. |
| `GET /api/auth/me` | Semua pengguna login | Profil pengguna; role proyek diperoleh dari daftar keanggotaan proyek. |
| `PATCH /api/auth/me` | Semua pengguna login | Body `{ "name": "..." }`; memperbarui nama profil. Email tidak dapat diubah lewat endpoint ini. |
| `PATCH /api/auth/password` | Semua pengguna login | Body `{ "currentPassword": "...", "newPassword": "..." }`; verifikasi kata sandi lama, lalu menerbitkan token baru dan membatalkan sesi lama. |
| `POST /api/auth/logout` | Semua pengguna login | Mengakhiri sesi di frontend; balas `204`. Token tetap berlaku sampai kedaluwarsa sesuai kebijakan v1. |
| `GET /api/dashboard` | Semua pengguna login | Ringkasan proyek yang dapat diakses, tugas yang ditugaskan ke pengguna, tugas terlambat, dan progres ringkas. |
| `GET /api/settings` | Semua pengguna login | Membaca preferensi akun, atau nilai default jika belum pernah disimpan. |
| `PATCH /api/settings` | Semua pengguna login | Memperbarui preferensi notifikasi, bahasa, dan zona waktu milik pengguna aktif. |

`PATCH /api/settings` menerima sebagian field berikut: `taskAssignments`, `deadlineReminders`, dan `weeklySummary` (boolean). Preferensi disimpan per pengguna; pengiriman notifikasi otomatis tidak termasuk cakupan fitur wajib v1.

### Proyek dan anggota

| Method dan path | Hak akses | Request dan hasil |
|---|---|---|
| `GET /api/projects` | Semua pengguna login | Daftar proyek tempat pengguna menjadi anggota, termasuk `projectRole` untuk setiap proyek; mendukung `page`, `limit`, `search`. |
| `POST /api/projects` | Semua pengguna login | Body `{ "name": "...", "description": "..." }`; pembuat otomatis menjadi anggota dengan role `PROJECT_MANAGER`. Balas `201`. |
| `GET /api/projects/:projectId` | Anggota proyek | Detail proyek, termasuk `projectRole` pengguna aktif pada proyek tersebut. |
| `PATCH /api/projects/:projectId` | `PROJECT_MANAGER` anggota proyek | Perbarui `name` dan/atau `description`. |
| `DELETE /api/projects/:projectId` | PM pembuat proyek; PM lain setelah pembuat keluar | Arsipkan proyek dengan mengisi `deletedAt`; balas `204`. Data anggota, tugas, komentar, dan riwayat dipertahankan. |
| `GET /api/projects/:projectId/members` | Anggota proyek | Daftar profil anggota dengan role keanggotaan proyek dan `joinedAt`. |
| `GET /api/projects/:projectId/member-candidates?search=...` | `PROJECT_MANAGER` anggota proyek | Cari akun yang belum menjadi anggota; pencarian minimal 2 karakter dan dibatasi laju permintaan. Mengembalikan ID, nama, dan email, tanpa data autentikasi. |
| `POST /api/projects/:projectId/members` | `PROJECT_MANAGER` anggota proyek | Body `{ "userId": "..." }`; menambahkan anggota sebagai `TEAM_MEMBER`. Duplikasi balas `409`; balas `201` jika berhasil. |
| `PATCH /api/projects/:projectId/members/:userId` | `PROJECT_MANAGER` anggota proyek | Body `{ "role": "PROJECT_MANAGER" }` atau `{ "role": "TEAM_MEMBER" }`; perubahan yang menghilangkan PM terakhir ditolak `409`. |
| `DELETE /api/projects/:projectId/members/:userId` | PM untuk anggota lain; semua anggota untuk dirinya sendiri | Hapus keanggotaan atau keluar dari proyek. Ditolak `409` untuk PM terakhir atau jika masih ada tugas aktif yang ditugaskan kepada target. |

### Tugas dan status

| Method dan path | Hak akses | Request dan hasil |
|---|---|---|
| `GET /api/projects/:projectId/tasks` | Anggota proyek | Daftar tugas; filter opsional `search`, `status`, `priority`, `assigneeId`, `dueBefore`, `dueAfter`, `page`, `limit`. |
| `POST /api/projects/:projectId/tasks` | `PROJECT_MANAGER` anggota proyek | Body berisi `title` dan opsional `description`, `priority`, `deadline`, `assigneeId`. Status awal server adalah `TODO`; penanggung jawab harus anggota proyek. Balas `201`. |
| `GET /api/tasks/:taskId` | Anggota proyek terkait | Detail tugas. |
| `PATCH /api/tasks/:taskId` | `PROJECT_MANAGER` anggota proyek | Ubah `title`, `description`, `priority`, `deadline`, atau `assigneeId`. Hanya field yang dikirim yang diubah; kirim `assigneeId: null` untuk menghapus penugasan. |
| `PATCH /api/tasks/:taskId/status` | `PROJECT_MANAGER` anggota proyek atau anggota yang ditugaskan | Body `{ "status": "IN_PROGRESS" }`. Perubahan status dan pencatatan `TaskStatusLog` harus atomik. |
| `DELETE /api/tasks/:taskId` | `PROJECT_MANAGER` anggota proyek | Arsipkan tugas dengan mengisi `deletedAt`; balas `204`. Komentar dan riwayat status dipertahankan. |

Enum v1:

- `status`: `TODO`, `IN_PROGRESS`, `DONE`.
- `priority`: `LOW`, `MEDIUM`, `HIGH`.
- Perubahan status yang diizinkan: `TODO` → `IN_PROGRESS`; `IN_PROGRESS` → `TODO` atau `DONE`; `DONE` → `IN_PROGRESS` untuk membuka kembali tugas.
- Saat tugas dibuat dengan status awal `TODO`, belum ada perubahan status yang perlu dicatat. Setiap transisi setelah pembuatan wajib menulis status lama, status baru, pengguna pengubah, dan waktu perubahan ke `TaskStatusLog` dalam transaksi yang sama.

### Komentar dan riwayat

| Method dan path | Hak akses | Request dan hasil |
|---|---|---|
| `GET /api/tasks/:taskId/comments` | Anggota proyek terkait | Daftar komentar tugas; mendukung `page` dan `limit`. |
| `POST /api/tasks/:taskId/comments` | Anggota proyek terkait | Body `{ "content": "..." }`; pembuat berasal dari token. Balas `201`. |
| `PATCH /api/tasks/:taskId/comments/:commentId` | Pembuat komentar | Body `{ "content": "..." }`; anggota proyek lain menerima `403`. |
| `DELETE /api/tasks/:taskId/comments/:commentId` | Pembuat komentar | Hapus komentar; balas `204`. |
| `GET /api/projects/:projectId/comments` | Anggota proyek | Daftar komentar proyek; mendukung `page` dan `limit`. |
| `POST /api/projects/:projectId/comments` | Anggota proyek | Body `{ "content": "..." }`; pembuat berasal dari token. Balas `201`. |
| `PATCH /api/projects/:projectId/comments/:commentId` | Pembuat komentar | Body `{ "content": "..." }`; anggota proyek lain menerima `403`. |
| `DELETE /api/projects/:projectId/comments/:commentId` | Pembuat komentar | Hapus komentar; balas `204`. |
| `GET /api/projects/:projectId/task-status-history` | Anggota proyek | Riwayat perubahan status untuk proyek; filter opsional `taskId`, `changedById`, `from`, `to`, `page`, `limit`. |

PRD meminta komentar pada tugas dan proyek. ERD saat ini hanya memodelkan `TaskComment`, sedangkan use case hanya memodelkan komentar tugas. Untuk memenuhi PRD tanpa relasi polimorfik yang mengurangi integritas foreign key, kontrak ini menetapkan entitas `ProjectComment` terpisah. ERD dan use case perlu diperbarui agar mencerminkan endpoint komentar proyek.

### Progres dan laporan

| Method dan path | Hak akses | Request dan hasil |
|---|---|---|
| `GET /api/projects/:projectId/progress` | Anggota proyek | Ringkasan jumlah tugas per status, tugas terlambat, dan penyelesaian per hari; filter tanggal opsional `from` dan `to`. |

Tanggal penyelesaian per hari dihitung dari `TaskStatusLog` saat `newStatus` menjadi `DONE`; jangan menyimpulkan tanggal selesai hanya dari `Task.updatedAt`.

Metrik progres menghitung tugas yang tidak diarsipkan. Tugas terlambat adalah tugas dengan `deadline` sebelum waktu saat ini dan status bukan `DONE`. Grafik penyelesaian menghitung transisi ke `DONE` per hari; jika tugas dibuka kembali lalu diselesaikan lagi, transisi penyelesaian baru juga dihitung.

## 6. DTO Utama

DTO berikut adalah bentuk kontrak; server tidak boleh mengembalikan `password` atau hash password.

### Login

```json
{
  "email": "anggota@example.test",
  "password": "..."
}
```

Respons `200`:

```json
{
  "data": {
    "accessToken": "<jwt>",
    "tokenType": "Bearer",
    "expiresIn": 3600,
    "user": {
      "id": "<id>",
      "name": "Nama Anggota",
      "email": "anggota@example.test"
    }
  }
}
```

### Status tugas

```json
{
  "status": "IN_PROGRESS"
}
```

### Resource proyek dan tugas

Respons proyek mengikuti bentuk berikut; `createdById`, `createdAt`, dan `updatedAt` hanya diisi server:

```json
{
  "data": {
    "id": "<id>",
    "name": "Website Planora",
    "description": "Proyek tugas besar",
    "createdById": "<userId>",
    "createdAt": "2026-12-03T10:00:00.000Z",
    "updatedAt": "2026-12-03T10:00:00.000Z"
  }
}
```

Respons tugas memuat `projectId`, `title`, `description`, `priority`, `status`, `deadline`, `assigneeId`, `createdAt`, dan `updatedAt`. `deadline` dan `assigneeId` boleh `null`. Respons anggota memuat data profil publik dan `joinedAt`; respons komentar memuat ID resource induk, `userId`, isi, dan waktu pembuatan/perubahan. Respons riwayat status memuat `taskId`, `changedById`, `oldStatus`, `newStatus`, dan `changedAt`.

`description` boleh `null`. Tanggal deadline dikirim sebagai ISO 8601 UTC. Server tidak menerima `id`, `createdAt`, `updatedAt`, `createdById`, `userId`, `joinedAt`, `changedById`, atau `changedAt` sebagai nilai yang dapat ditetapkan klien.

### Komentar

```json
{
  "content": "Tugas sedang dikerjakan."
}
```

Field ID pengguna dan waktu pembuatan/perubahan pada respons ditetapkan server. Nama properti respons mengikuti nama field pada ERD dan perlu dijaga konsisten oleh backend.

## 7. Validasi dan Integritas Data

- Backend memvalidasi body, query, parameter path, role, dan hubungan antar-resource. Input yang tidak valid menghasilkan `400`.
- `email` pengguna harus unik; pasangan `projectId` dan `userId` pada keanggotaan proyek harus unik. Konflik menghasilkan `409`.
- `assigneeId` hanya boleh menunjuk anggota proyek terkait.
- Setiap resource selain health check harus diverifikasi terhadap keanggotaan proyek sebelum dibaca atau diubah.
- Proyek baru dan keanggotaan pembuat dibuat secara atomik.
- Perubahan status tugas dan penulisan riwayat status dilakukan atomik menggunakan transaksi Prisma.
- Penghapusan proyek dan tugas adalah pengarsipan (`deletedAt`), bukan penghapusan fisik. Endpoint daftar/detail standar tidak menampilkan resource yang diarsipkan; data turunan dan log tetap tersedia untuk audit.
- Komentar pada proyek/tugas yang diarsipkan tidak dapat ditambah atau diubah melalui endpoint standar.

## 8. Alur Utama: Mengubah Status Tugas

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
```mermaid
sequenceDiagram
    participant Client as "React Client"
    participant API as "Express API"
    participant Auth as "JWT Middleware"
    participant Handler as "Task Handler"
    participant DB as "PostgreSQL"

    Client->>API: PATCH /api/tasks/taskId/status
    API->>Auth: Verify Bearer JWT
    alt Token invalid or expired
        Auth-->>API: Reject request
        API-->>Client: 401 Unauthorized
    else Token valid
        Auth-->>API: Attach user identity and role
        API->>Handler: Validate status transition
        Handler->>DB: Check project membership and task assignment
        DB-->>Handler: Access check result
        alt User is not allowed
            Handler-->>API: Reject action
            API-->>Client: 403 Forbidden or 404 Not Found
        else User is allowed
            Handler->>DB: Update task and insert status log in one transaction
            DB-->>Handler: Commit updated task and log
            Handler-->>API: Return task DTO
            API-->>Client: 200 OK with task data
        end
    end
```

## 9. Implementasi dan Pengaturan Lokal

- Backend mengimplementasikan autentikasi, dashboard, proyek dan anggota, tugas dan progres, komentar, serta riwayat status melalui router di `backend/src/routes/`.
- Registrasi publik membuat akun tanpa role global; role Project Manager diberikan pada keanggotaan proyek. Seed demo opsional membuat satu akun, satu proyek, dan satu tugas contoh.
- Salin `backend/.env.example` ke `backend/.env`, atur `DATABASE_URL`, `JWT_SECRET` minimal 32 karakter, dan kredensial opsional untuk seed demo.
- Untuk pemulihan kata sandi, atur `FRONTEND_URL`, `SMTP_USER`, dan `SMTP_APP_PASSWORD` (Google App Password untuk Gmail); `SMTP_HOST` dan `SMTP_PORT` default ke Gmail SMTP `smtp.gmail.com:587`. Jangan commit kredensial SMTP.
- Setelah perubahan schema role, tinjau migrasi baru dan terapkan dengan `npx prisma migrate deploy` ke database bersama hanya setelah backup dan koordinasi tim.
- Dari folder `backend`, jalankan `npm run db:generate`, `npm run db:migrate`, `npm run db:seed`, lalu `npm run dev`. Frontend dijalankan dari folder `frontend` menggunakan `npm run dev`.
- ERD perlu menetapkan enum `ProjectRole` pada `ProjectMember` (`PROJECT_MANAGER`, `TEAM_MEMBER`), enum status (`TODO`, `IN_PROGRESS`, `DONE`), enum prioritas (`LOW`, `MEDIUM`, `HIGH`), constraint unik untuk email dan pasangan anggota-proyek, serta `deletedAt` nullable pada `Project` dan `Task`.
- Tambahkan `ProjectComment` ke ERD untuk memenuhi ketentuan komentar proyek pada PRD. Perbarui use case agar memuat lihat/tambah/ubah/hapus komentar proyek.
- Tambahkan `updatedAt` pada model komentar jika komentar dapat diedit; perubahan status tetap tercatat di `TaskStatusLog`.
