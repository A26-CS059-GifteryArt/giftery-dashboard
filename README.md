# giftery-dashboard

Dashboard internal Giftery Art untuk melihat desain produksi, mengunduh berkas,
mencatat review operator, dan mengelola pemetaan Shopee. Antarmuka pelanggan
berada di [giftery-frontend](https://github.com/A26-CS059-GifteryArt/giftery-frontend#panduan-penggunaan).

## Panduan Penggunaan

Panduan ini menjelaskan langkah operasional Admin UMKM dan Operator Produksi pada [https://giftery-dashboard.vercel.app/](https://giftery-dashboard.vercel.app/) untuk menindaklanjuti kode desain `GFT-XXXXXX` dari pesanan Shopee. Untuk panduan alur pelanggan, lihat [Panduan Penggunaan `giftery-frontend`](https://github.com/A26-CS059-GifteryArt/giftery-frontend#panduan-penggunaan).

### 1. Masuk ke Dashboard (`/admin/login`)

1. Buka [https://giftery-dashboard.vercel.app/admin/login](https://giftery-dashboard.vercel.app/admin/login).
2. Masukkan **Email** dan **Kata sandi** akun Admin atau Operator, lalu klik **Masuk**.
   - Peran **Admin** dapat mengakses menu **Desain produksi** dan **Pemetaan Shopee**.
   - Peran **Operator** hanya mengakses menu **Desain produksi**.

![Halaman login Dashboard Admin dan Operator Giftery Art](./docs/images/01-admin-login.png)

### 2. Cari Kode Desain dari Pesanan Shopee (`/admin`)

1. Masukkan kode desain dari kolom Catatan Pesanan Shopee (mis. `GFT-SE34RH`) atau judul desain pada kolom **Kode desain atau judul**.
2. Gunakan filter **Kategori** dan **Status review** bila diperlukan, lalu klik **Terapkan** (atau **Reset** untuk menghapus filter).
3. Buka dropdown pada baris desain untuk melihat **pratinjau cepat** tampak atas model `.3mf` dan daftar warna filamen unik, atau klik judul desain untuk membuka halaman rincian produksi.

### 3. Inspeksi Rincian, Unduh Berkas Produksi, dan Catat Review (`/admin/designs/[code]`)

1. **Pratinjau 3D desain**: putar, zoom, reset kamera, ganti sudut (**Perspektif / Atas / Bawah**), serta pilih tampilan **Disatukan / Terpisah**.
2. **Komponen & Filamen AMS**: periksa rincian komponen produksi dan daftar **Filamen AMS (Slot 1–4)** beserta kode warna hex untuk persiapan di Bambu Studio. Untuk desain UV, panel **Penyelarasan UV** otomatis tampil bersama overlay dan parameter koordinat `mm`.
3. **Berkas produksi**: klik **Unduh** untuk mengambil berkas `.3mf`, `.stl` (jika tersedia), atau gambar UV `.png` siap produksi.
4. **Review operator**: pilih **Status review**, tentukan **Hasil uji fisik** (`Belum diuji`, `Lulus`, atau `Tidak lulus`), centang **Pemeriksaan dimensi dan orientasi digital lulus** bila sesuai, isi **Catatan inspeksi**, lalu klik **Simpan review**.

### 4. Kelola Pemetaan Varian Shopee — Khusus Admin (`/admin/shopee-mappings`)

1. Buka menu **Pemetaan Shopee** untuk melihat daftar varian, harga, tautan listing, dan status konfirmasi UMKM.
2. Klik **Tambah varian** (untuk pemetaan baru) atau **Ubah** (pada baris yang ada), lalu isi **Nama varian**, **Harga (Rp)**, dan **Tautan listing**.
3. Centang **Pemetaan sudah dikonfirmasi oleh UMKM** untuk mengubah status dari *Simulasi* menjadi *Terkonfirmasi*, lalu klik **Simpan pemetaan**.

### Arti Pesan dan Status Penting

| Pesan / Status | Lokasi | Arti dan Tindakan yang Perlu Dilakukan |
| :--- | :--- | :--- |
| **Status review operator** (`Menunggu review`, `Terverifikasi digital`, `Terverifikasi fisik`, `Perlu klarifikasi`, `Sudah dicetak`) | `/admin` & `/admin/designs/[code]` | Menunjukkan progres verifikasi digital, uji cetak fisik, permintaan klarifikasi ke pelanggan, hingga pesanan selesai dicetak. |
| **Kode desain tidak dikenal** / **Tidak ada desain** | `/admin` & `/admin/designs/[code]` | Kode dari catatan pesanan Shopee tidak cocok dengan desain tersimpan; periksa kembali ejaan kode `GFT-XXXXXX` bersama pembeli. |
| **Status Shopee: Simulasi / Terkonfirmasi** | `/admin/shopee-mappings` | *Simulasi* berarti harga/tautan varian masih data uji; centang konfirmasi UMKM agar berubah menjadi *Terkonfirmasi* pada aplikasi pelanggan. |
| **Akses dibatasi** | `/admin/shopee-mappings` | Halaman pemetaan Shopee khusus untuk peran **Admin**; akun **Operator** tidak dapat mengakses atau mengubah pemetaan. |

## Fitur utama

- **Daftar desain (`/admin`)**: pencarian berdasarkan kode desain atau judul,
  filter kategori & status review, serta dropdown pratinjau cepat per baris yang
  menampilkan pratinjau tampak atas model `.3mf` (render offscreen Three.js di
  browser dengan fallback `PREVIEW_PNG`) dan daftar warna filamen unik.
- **Rincian desain (`/admin/designs/[code]`)**:
  - **Pratinjau 3D interaktif** dari arsip `.3mf` (Three.js + parser `.3mf` di
    browser) dengan pilihan mode **Disatukan / Terpisah**, sudut kamera
    (**Perspektif / Atas / Bawah**), zoom, reset kamera, serta fallback ke
    `PREVIEW_PNG`.
  - Tata letak 2 kolom terpisah: **Komponen produksi** & **Berkas produksi** di
    kolom kiri; **Penyelarasan UV** (hanya tampil jika desain memiliki
    `ALIGNMENT_OVERLAY` atau `uvRegistration`) & **Review operator** di kolom
    kanan sehingga kartu **Review operator** otomatis naik ke atas pada desain
    non-UV.
- **Pemetaan Shopee (`/admin/shopee-mappings`)**: pengelolaan varian, harga,
  tautan Shopee, dan status konfirmasi (`isSimulated`).

## Jalankan secara lokal

Gunakan Node.js 22 dan npm, lalu jalankan:

```sh
npm ci
cp .env.example .env.local
npm run mock:api  # terminal 1, localhost:4000
npm run dev       # terminal 2, localhost:3000
```

Buka [localhost:3000/admin](http://localhost:3000/admin). Akun fixture:

| Peran | Email | Kata sandi fixture |
| --- | --- | --- |
| Admin | `admin@gifteryart.id` | `giftery-demo` |
| Operator | `operator@gifteryart.id` | `giftery-demo` |

Mock berjalan di loopback untuk pengembangan saja. Perubahan dan sesi hilang
saat proses mock dihentikan. Mulai dari `GFT-A8K92M` untuk melihat contoh
overlay UV. PNG adalah gambar contoh; unduhan 3MF adalah placeholder, bukan
model yang dapat dicetak. Mock tidak memerlukan database, akun nyata, atau R2.

## Hubungkan ke backend

- Referensi backend: [API_CONTRACT.md](https://github.com/A26-CS059-GifteryArt/giftery-backend/blob/main/API_CONTRACT.md) dan [DATABASE.md](https://github.com/A26-CS059-GifteryArt/giftery-backend/blob/main/DATABASE.md).
- Isi `NEXT_PUBLIC_API_BASE_URL` dengan alamat API backend lengkap hingga
  `/api/v1`, lalu mulai ulang server pengembangan atau bangun ulang aplikasi.
- Gunakan backend `main` (7a73493 atau lebih baru). Di backend, atur
  `DASHBOARD_CORS_ORIGIN` ke origin dashboard tanpa path. Jika frontend
  pelanggan memakai port 3000, jalankan dashboard dengan
  `npm run dev -- --port 3001` dan atur `DASHBOARD_CORS_ORIGIN=http://localhost:3001`.
  `CORS_ORIGIN` tetap menunjuk ke frontend pelanggan.
- Matikan mock ketika menggunakan backend di port yang sama. Masuk dengan
  akun hasil seed backend, bukan akun fixture.

Token Bearer disimpan di `sessionStorage` tab. Dashboard memeriksa profil
melalui endpoint `auth/me`; backend tetap bertanggung jawab untuk
mengotorisasi semua rute.

## Verifikasi

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

## CI/CD (GitHub Actions)

Alur integrasi berkelanjutan dan deployment didefinisikan pada [.github/workflows/ci.yml](./.github/workflows/ci.yml) menggunakan **Node.js 22**:

- **Trigger**: berjalan otomatis pada setiap **Pull Request** ke `main`, **push** ke `main`, atau manual melalui `workflow_dispatch`.
- **Job `check`**: menjalankan `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, dan `npm run build` (tanpa langkah migrasi database).
- **Job `deploy`**: hanya berjalan setelah `check` lolos saat push/merge ke `main` (atau `workflow_dispatch`) untuk men-deploy Production ke Vercel (`vercel deploy --prod`).
- **GitHub Repository Secrets**: atur `VERCEL_TOKEN`, `VERCEL_ORG_ID`, dan `VERCEL_PROJECT_ID` pada **Settings → Secrets and variables → Actions** di repository GitHub.
- **Konfigurasi Vercel (`vercel.json`)**: `git.deploymentEnabled.main` disetel `false` agar Vercel tidak otomatis men-deploy branch `main` sebelum job `check` lolos.