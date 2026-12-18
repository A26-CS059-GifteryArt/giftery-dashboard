# giftery-dashboard

Dashboard internal Giftery Art untuk melihat desain produksi, mengunduh berkas,
mencatat review operator, dan mengelola pemetaan Shopee. Antarmuka pelanggan
berada di `giftery-frontend`.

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