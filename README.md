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
- Pada backend, atur `CORS_ORIGIN` ke origin dashboard, misalnya
  `http://localhost:3000` (tanpa path). Konfigurasi backend saat ini hanya
  menerima satu origin.
- Backend `main` belum melayani endpoint admin. UI menggunakan
  [API_CONTRACT.md §3](https://github.com/A26-CS059-GifteryArt/giftery-backend/blob/main/API_CONTRACT.md#3-endpoint-admin--operator-apiv1admin)
  dan mock untuk verifikasi lokal. Kontrak belum merinci envelope paginasi,
  isi log review, payload Shopee, atau nama field URL unduhan. Mock memakai
  `{ items, total, page, limit }`, field log sesuai skema database, field
  pemetaan katalog, serta `{ url }` untuk URL bertanda tangan. Cocokkan
  konvensi ini dengan implementasi backend sebelum integrasi.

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