# Spesifikasi Alur Pengguna (User Flows) — Dashboard Giftery Art

Dokumen ini merinci perilaku antarmuka, validasi, dan kriteria penerimaan untuk 5 alur utama admin toko dan operator produksi **Giftery Art**.

---

## 1. Alur Masuk & Keluar Dashboard

**Rute**: `/admin/login` → `/admin`

### Langkah Admin / Operator
1. Buka dashboard. Jika belum memiliki sesi, pengguna diarahkan ke **Masuk ke dashboard**.
2. Isi **Email** dan **Kata sandi**, lalu klik **Masuk**. Dashboard mengirim kredensial ke `POST /api/v1/admin/auth/login`; jika berhasil, token disimpan di tab dan pengguna diarahkan ke `/admin`.
3. Dashboard menampilkan **Memeriksa sesi…** sambil memuat profil melalui `GET /api/v1/admin/auth/me`. Setelah berhasil, admin dan operator dapat membuka **Desain produksi**; hanya admin yang melihat navigasi **Pemetaan Shopee**.
4. Klik **Keluar** untuk menghapus sesi lokal dan kembali ke halaman login.

### Kriteria Penerimaan
- Kredensial yang ditolak menampilkan **Tidak dapat masuk** dan pengguna dapat mencoba kembali.
- Token yang ditolak saat pemeriksaan sesi dihapus dan pengguna kembali ke login. Jika pemeriksaan gagal karena kendala lain, pengguna dapat memilih **Coba lagi** atau **Kembali ke login**.

---

## 2. Alur Pencarian Kode Desain & Pratinjau Cepat

**Rute**: `/admin`

### Langkah Admin / Operator
1. Masukkan kode dari catatan pesanan Shopee (mis. `GFT-A8K92M`) atau cari berdasarkan judul di kolom **Kode desain atau judul**.
2. Pilih **Kategori** dan **Status review** bila diperlukan, lalu klik **Terapkan**. Daftar dimulai dari halaman pertama (8 desain per halaman). Gunakan **Sebelumnya** / **Berikutnya** untuk berpindah halaman atau **Reset** untuk menghapus filter.
3. Buka dropdown pada baris desain untuk melihat tampak atas dan daftar warna unik. Klik judul atau tombol buka rincian untuk melanjutkan ke `/admin/designs/[code]`.

### Kriteria Penerimaan
- Daftar menampilkan judul, kode, kategori, tanggal persetujuan, dan status review untuk desain yang cocok.
- Jika tidak ada hasil, dashboard menampilkan **Tidak ada desain**; jika permintaan gagal, dashboard menampilkan **Daftar desain tidak dapat dimuat** dengan **Coba lagi**.
- Jika data rincian untuk dropdown gagal dimuat, dropdown menyediakan **Coba lagi**. Jika model gagal dirender, gunakan gambar fallback yang tersedia; jika tidak ada, tampilkan **Pratinjau belum tersedia.**

---

## 3. Alur Inspeksi Rincian & Unduh Berkas Produksi

**Rute**: `/admin/designs/[code]`

### Langkah Admin / Operator
1. Buka desain dari daftar atau melalui URL rincian. Tinjau kode, judul, kategori, tanggal persetujuan, status review, serta nama, harga, dan status konfirmasi varian Shopee.
2. Pada **Pratinjau 3D desain**, geser untuk memutar model, gunakan kontrol zoom dan reset kamera, atau pilih sudut **Perspektif**, **Atas**, atau **Bawah**. Untuk model dengan lebih dari satu item, gunakan **Disatukan** / **Terpisah** untuk meninjau susunannya.
3. Periksa **Komponen produksi** menurut urutan komponen serta **Filamen AMS** (slot 1–4, dengan nama dan kode warna bila terisi). Untuk desain dengan data penyelarasan UV, periksa overlay dan parameter registrasi yang tersedia pada panel **Penyelarasan UV**.
4. Pada **Berkas produksi**, klik **Unduh** pada model 3MF, model STL, atau gambar UV PNG yang tersedia. Berkas dapat diunduh langsung sebagai data biner atau dibuka melalui tautan yang dikembalikan API.

### Kriteria Penerimaan
- Kode tidak dikenal menampilkan **Kode desain tidak dikenal** dan tautan kembali ke daftar tanpa menampilkan data desain. Kegagalan pemuatan lain menawarkan **Coba lagi**.
- Bila model 3D tidak dapat ditampilkan, rincian memakai gambar pratinjau yang tersedia atau memberi tahu bahwa pratinjau belum tersedia. Panel UV tidak muncul jika tidak ada overlay maupun data registrasi.
- Jika tidak ada aset produksi, panel menampilkan **Belum ada berkas produksi untuk desain ini.** Kegagalan unduh yang bukan penolakan sesi menampilkan **Unduhan gagal**. Overlay dan PNG pratinjau tidak muncul sebagai pilihan unduhan.

---

## 4. Alur Review Operator

**Rute**: Panel **Review operator** di `/admin/designs/[code]`

### Langkah Admin / Operator
1. Pilih **Status review**: **Menunggu review** (`PENDING_REVIEW`), **Terverifikasi digital** (`VERIFIED_DIGITAL`), **Terverifikasi fisik** (`VERIFIED_PHYSICAL`), **Perlu klarifikasi** (`NEEDS_CLARIFICATION`), atau **Sudah dicetak** (`PRINTED`).
2. Pilih **Hasil uji fisik**: **Belum diuji**, **Lulus**, atau **Tidak lulus**. Centang **Pemeriksaan dimensi dan orientasi digital lulus** jika sesuai hasil inspeksi, lalu isi **Catatan inspeksi** bila diperlukan.
3. Klik **Simpan review**. Dashboard mengirim status review, hasil uji fisik, hasil cek digital, dan catatan ke backend, lalu memuat ulang rincian jika berhasil.

### Kriteria Penerimaan
- Penyimpanan berhasil menampilkan **Review berhasil disimpan**. Rincian yang dimuat ulang menampilkan status terbaru dan, jika ada, riwayat yang memuat status, tanggal, hasil uji fisik, serta catatan.
- Jika penyimpanan gagal selain karena penolakan sesi, formulir menampilkan **Review tidak dapat disimpan** dan pengguna dapat mencoba lagi.

---

## 5. Alur Pengelolaan Pemetaan Shopee

**Rute**: `/admin/shopee-mappings`

### Langkah Admin
1. Buka **Pemetaan Shopee** untuk melihat nama dan kode varian, kategori, harga, tautan listing, serta status konfirmasi UMKM.
2. Klik **Tambah varian** untuk memilih kategori dan memasukkan kode varian baru, atau **Ubah** pada baris yang sudah ada. Kategori dan kode varian hanya diisi saat membuat pemetaan.
3. Isi **Nama varian**, **Harga (Rp)**, dan **Tautan listing**. Centang **Pemetaan sudah dikonfirmasi oleh UMKM** untuk menetapkan `isSimulated: false`; jika tidak dicentang, pemetaan tetap berstatus simulasi.
4. Klik **Simpan pemetaan** untuk menambahkan atau memperbarui pemetaan, atau **Batal** untuk menutup formulir tanpa menyimpan.

### Kriteria Penerimaan
- Nama varian wajib diisi, begitu pula kode untuk pemetaan baru. Harga harus berupa bilangan bulat positif dan tautan harus memakai `http://` atau `https://`. Bila API menolak penyimpanan, formulir menampilkan pesan kesalahan.
- Jika berhasil, dashboard menampilkan konfirmasi, menutup formulir, dan memuat ulang daftar dengan status **Simulasi** atau **Terkonfirmasi**. Daftar kosong menampilkan **Belum ada pemetaan** dan tetap menyediakan **Tambah varian**.
- Operator tidak melihat navigasi pemetaan; membuka URL tersebut langsung menampilkan **Akses dibatasi** tanpa daftar atau formulir pemetaan.
