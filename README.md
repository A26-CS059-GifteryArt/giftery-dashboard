# giftery-dashboard

Dashboard internal Giftery Art untuk melihat desain produksi, mengunduh berkas,
mencatat review operator, dan mengelola pemetaan Shopee. Antarmuka pelanggan
berada di `giftery-frontend`.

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
| Admin | `admin@gifteryart.test` | `giftery-demo` |
| Operator | `operator@gifteryart.test` | `giftery-demo` |

Mock berjalan di loopback untuk pengembangan saja. Perubahan dan sesi hilang
saat proses mock dihentikan. Mulai dari `GFT-A8K92M` untuk melihat contoh
overlay UV. PNG adalah gambar contoh; unduhan 3MF adalah placeholder, bukan
model yang dapat dicetak. Mock tidak memerlukan database, akun nyata, atau R2.

## Hubungkan ke backend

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