# Dokumen Pengujian Planora

## Lingkungan dan batas pengujian

Pengujian backend dan responsivitas dijalankan secara lokal. Tes integrasi serta browser QA menggunakan database PostgreSQL sementara bernama `planora_test_*`, terpisah dari database pengembangan dan Supabase; database serta role sementara dibersihkan setelah tes. Pengujian pada VPS tidak dilakukan karena deployment dikecualikan dari revisi ini.

## Matriks pengujian

| No. | Skenario | Langkah | Hasil yang diharapkan | Hasil aktual | Status |
|---:|---|---|---|---|---|
| 1 | API proyek tanpa autentikasi | Akses `/api/projects` tanpa token, lalu dengan JWT kedaluwarsa. | Kedua permintaan ditolak dengan HTTP 401. | Permintaan tanpa token dan JWT kedaluwarsa menerima HTTP 401. | LULUS - lokal |
| 2 | Isolasi proyek | Pengguna yang bukan anggota meminta proyek, tugas, komentar, dan riwayat status milik proyek lain. | Semua resource tersembunyi dengan HTTP 404. | Endpoint proyek, tugas, komentar, dan riwayat status mengembalikan HTTP 404. | LULUS - lokal |
| 3 | Pembuat proyek menjadi PM | Pengguna terautentikasi membuat proyek baru. | Proyek berhasil dibuat dan pembuat menjadi PM proyek. | Pembuatan berhasil; `projectRole` pembuat bernilai `PROJECT_MANAGER`. | LULUS - lokal |
| 4 | Batas hak anggota | Anggota biasa mencoba mengubah proyek, menambah anggota, atau membuat tugas. | Aksi yang hanya untuk PM ditolak dengan HTTP 403. | Aksi pengelolaan oleh anggota biasa menerima HTTP 403. | LULUS - lokal |
| 5 | Penanggung jawab bukan anggota | PM membuat tugas dan menetapkan pengguna luar proyek sebagai penanggung jawab. | Permintaan ditolak sebagai data tidak valid dengan HTTP 400. | API mengembalikan HTTP 400. | LULUS - lokal |
| 6 | Hak perubahan status tugas | Anggota yang tidak ditugaskan mencoba mengubah status, lalu anggota yang ditugaskan melakukannya. | Anggota tanpa penugasan menerima 403; penanggung jawab boleh mengubah status sesuai alur. | Anggota tanpa penugasan menerima HTTP 403; penanggung jawab berhasil mengubah status. | LULUS - lokal |
| 7 | Audit log perubahan status | Penanggung jawab mengubah TODO ke IN_PROGRESS lalu DONE; periksa riwayat tugas. | Dua log memuat status lama/baru, pelaku, dan waktu perubahan. | Dua transisi tercatat berurutan; kedua log memuat pelaku dan timestamp yang valid. | LULUS - lokal |
| 8 | Transisi status tidak valid | Penanggung jawab mencoba mengubah TODO langsung menjadi DONE. | Permintaan ditolak dengan HTTP 409. | API mengembalikan HTTP 409. | LULUS - lokal |
| 9 | Perubahan status bersamaan | Kirim dua permintaan identik untuk mengubah status tugas secara bersamaan. | Tepat satu permintaan berhasil, satu menerima 409, dan hanya satu log tercatat. | Satu permintaan menerima HTTP 200, satu HTTP 409, dan satu log status tercatat. | LULUS - lokal |
| 10 | PM terakhir | PM terakhir mencoba menurunkan role atau keluar dari proyek. | Perubahan ditolak dengan HTTP 409 agar proyek tetap memiliki PM. | Penurunan role dan keluar oleh PM terakhir menerima HTTP 409. | LULUS - lokal |
| 11 | Anggota dengan tugas aktif | PM mencoba mengeluarkan anggota yang masih memiliki tugas aktif. | Pengeluaran ditolak dengan HTTP 409 sampai tugas ditugaskan ulang. | API mengembalikan HTTP 409. | LULUS - lokal |
| 12 | Konsistensi progres | Selesaikan sebagian tugas; bandingkan ringkasan progres daftar proyek dan endpoint `/progress`. | Kedua angka sesuai hitungan tugas selesai secara manual. | Dari 2 tugas, 1 DONE; endpoint progres melaporkan 50% dan hitungan status yang sesuai. | LULUS - lokal |
| 13 | Kepemilikan komentar | Pengguna lain mencoba mengubah dan menghapus komentar proyek maupun tugas. | Aksi terhadap komentar milik orang lain ditolak dengan HTTP 403. | Edit dan hapus komentar proyek serta tugas oleh non-pembuat menerima HTTP 403. | LULUS - lokal |
| 14 | Responsivitas antarmuka | Buka 7 halaman terautentikasi dan 4 halaman autentikasi pada viewport 360 px, 768 px, dan 1280 px; ukur lebar dokumen dan periksa visual halaman detail proyek pada 360 px. | Halaman tidak mengalami overflow horizontal dan kontrol utama tetap dapat ditampilkan. | Tidak ada overflow horizontal pada 33 kombinasi halaman dan viewport; halaman detail proyek diperiksa visual pada 360 px. | LULUS - lokal |
| 15 | Validasi registrasi | Registrasi dengan email duplikat, kata sandi pendek, dan kata sandi 73 byte. | Email duplikat ditolak dengan 409; kata sandi tidak valid ditolak dengan 400. | Email duplikat menerima HTTP 409; kata sandi pendek dan 73 byte menerima HTTP 400. | LULUS - lokal |

## Referensi pengujian

- Backend unit test: `cd backend; npm test` - 7 tes lulus.
- Backend build: `cd backend; npm run build` - lulus.
- Integrasi role dan aturan bisnis: `cd backend; npm run test:integration` - 1 tes integrasi lulus pada database sementara terisolasi.
- Frontend lint/build lulus. Pengujian responsif lokal mencakup halaman autentikasi dan semua halaman utama pada viewport 360 px, 768 px, dan 1280 px; tidak ditemukan overflow horizontal.
- Pengujian produksi/VPS sengaja tidak dijalankan.
