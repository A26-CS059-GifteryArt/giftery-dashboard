# Arsitektur Dashboard — Giftery Art

Dokumen ini menjelaskan struktur halaman, kontrol akses, pratinjau berkas produksi, serta integrasi API Backend untuk dashboard internal **Giftery Art**. Konfigurasi dan persetujuan desain pelanggan berada di aplikasi terpisah `giftery-frontend`.

---

## 1. Peta Rute Aplikasi (App Router)

| Rute | Akses | Fungsi |
| :--- | :--- | :--- |
| `/` | Publik | Mengarahkan ke `/admin`. |
| `/admin/login` | Publik | Halaman masuk admin toko dan operator produksi. |
| `/admin` | Bearer (`ADMIN` / `OPERATOR`) | Daftar desain final dengan pencarian kode atau judul, filter kategori dan status review, paginasi, serta pratinjau cepat per baris. |
| `/admin/designs/[code]` | Bearer (`ADMIN` / `OPERATOR`) | Rincian komponen, filamen AMS, varian Shopee, pratinjau 3D, penyelarasan UV, unduhan berkas produksi, dan review operator. |
| `/admin/shopee-mappings` | Bearer (`ADMIN`) | Daftar, penambahan, dan perubahan pemetaan varian, harga, tautan Shopee, dan status konfirmasi UMKM. |

Rute operasional memakai layout bersama di `app/admin/(protected)/layout.tsx`. Grup `(protected)` tidak menjadi bagian dari URL. Halaman login berada di luar grup tersebut.

---

## 2. Sistem Desain Visual

- **Palet & Tipografi**: `app/globals.css` memakai Tailwind CSS dan aturan CSS bersama: latar krem (`#FAF9F6`), panel putih, teks biru dongker (`#172C46`), aksen biru (`#265CF2`), serta font Geist dari root layout.
- **Navigasi Operasional**: Header memuat identitas akun dan tombol **Keluar** setelah sesi terverifikasi. Navigasi **Pemetaan Shopee** hanya tampil bagi admin.
- **Tata Letak Rincian**: Pratinjau 3D memenuhi lebar halaman. Di bawahnya, **Komponen produksi** dan **Berkas produksi** berada di kiri, sementara **Penyelarasan UV** (jika tersedia) dan **Review operator** berada di kanan. Di layar sempit, kedua kolom ditumpuk.
- **Komponen Bersama**: `components/dashboard-ui.tsx` menyediakan header, pengantar halaman, indikator pemuatan, pesan kesalahan, dan lencana status. Root layout memakai `lang="id"` dan menyediakan tautan **Lewati ke konten**.

---

## 3. Sesi & Kontrol Akses

```mermaid
flowchart LR
    Login["Form masuk"] -->|"POST /api/v1/admin/auth/login"| API["Giftery Backend"]
    Login -->|"Simpan token"| Storage["sessionStorage tab"]
    Storage --> Guard["ProtectedDashboard"]
    Guard -->|"GET /api/v1/admin/auth/me + Bearer"| API
    Guard -->|"Profil terverifikasi"| Pages["Desain produksi / Pemetaan Shopee"]
```

- **Sesi Tab**: Halaman login menyimpan token dengan kunci `giftery.admin.token` lalu membuka `/admin`. `ProtectedDashboard` di `components/session.tsx` mengambil profil sebelum merender konten operasional. Token dan profil diteruskan ke komponen melalui React Context.
- **Sesi Tidak Valid**: Jika token tidak ada, atau API mengembalikan `401` / `UNAUTHORIZED` pada permintaan yang ditangani penjaga sesi, dashboard mengarahkan pengguna ke login. Tombol **Keluar** menghapus token lokal. Kegagalan pemeriksaan sesi selain penolakan autentikasi menawarkan **Coba lagi** atau **Kembali ke login**.
- **Otorisasi**: Admin dan operator dapat membuka desain serta menyimpan review. Untuk operator, halaman pemetaan menampilkan **Akses dibatasi** tanpa memuat daftar. Pembatasan UI tidak menggantikan otorisasi di backend.

---

## 4. Pratinjau 3D, Penyelarasan UV & Berkas Produksi

- **Parser 3MF**: `lib/three-mf.ts` membaca arsip ZIP/XML di browser, lalu membangun mesh Three.js dari geometri, warna material, dan transformasi model. Mode `Disatukan` / `Terpisah` memakai transformasi susunan dan build plate. Dashboard membaca berkas yang sudah disimpan; dashboard tidak membuat ulang model pelanggan.
- **Pratinjau Cepat**: `DesignTopPreview` merender tampak atas model yang disatukan di luar layar (*offscreen*), lalu menampilkannya sebagai PNG. Jika model tidak tersedia atau gagal dirender, aset fallback dipilih berurutan: `ALIGNMENT_OVERLAY`, `PREVIEW_PNG`, lalu `UV_IMAGE`. Warna unik dihimpun dari ringkasan filamen dan warna komponen.
- **Pratinjau Rincian**: `Design3dViewer` menyediakan kontrol orbit, zoom, reset kamera, dan sudut `Perspektif` / `Atas` / `Bawah`. Pilihan susunan hanya tampil bila model memiliki lebih dari satu item. Fallback rincian memilih `PREVIEW_PNG`, lalu `UV_IMAGE` jika PNG pratinjau tidak tersedia.
- **Penyelarasan UV**: Jika `UV_IMAGE` dan `uvRegistration` tersedia, perender dapat menempelkan tekstur UV di atas model dengan ukuran area cetak dalam milimeter. Panel **Penyelarasan UV** terpisah muncul jika ada `ALIGNMENT_OVERLAY` atau `uvRegistration`; panel menampilkan overlay jika tersedia serta ukuran base dan area cetak, offset X/Y, skala, rotasi, dan DPI dari backend bila ada data registrasi.
- **Berkas Produksi**: Panel unduhan hanya menampilkan aset `THREE_MF`, `STL`, dan `UV_IMAGE` yang tersedia. `ALIGNMENT_OVERLAY` dan `PREVIEW_PNG` dipakai untuk pratinjau, bukan sebagai opsi unduhan produksi.

---

## 5. Lapisan Klien API & Penanganan State

- **`lib/api/client.mjs`**: Wrapper `fetch` memakai `NEXT_PUBLIC_API_BASE_URL` (termasuk `/api/v1`), mengirim `Authorization: Bearer <token>` untuk permintaan terproteksi, dan memetakan kesalahan API ke `ApiError` (kode, pesan, status HTTP, dan rincian jika ada). Tipe data ada di `lib/api/types.ts`.
- **Endpoint Dashboard** (relatif terhadap `/api/v1`):

  | Fungsi | Endpoint |
  | :--- | :--- |
  | Sesi | `POST /admin/auth/login`, `GET /admin/auth/me` |
  | Daftar dan rincian desain | `GET /admin/designs`, `GET /admin/designs/{code}` |
  | Review | `PATCH /admin/designs/{code}/review` |
  | Aset | `GET /admin/designs/{code}/assets/{assetId}/download` |
  | Pemetaan Shopee | `GET /admin/shopee-mappings`, `POST /admin/shopee-mappings`, `PATCH /admin/shopee-mappings/{id}` |

- **Aset**: Endpoint unduhan dapat mengembalikan berkas biner atau respons JSON berisi URL HTTP(S). Permintaan awal ke API memakai token; URL berkas yang dikembalikan tidak menerima header Bearer dashboard.
- **State Halaman**: Filter, panel yang terbuka, dan formulir memakai state lokal React. Hook `useResource` membatalkan pemuatan yang tidak lagi diperlukan dan menyediakan pemuatan ulang saat pengguna mencoba lagi atau setelah penyimpanan berhasil.
- **Integrasi Backend**: Dashboard mengakses API langsung dari browser, bukan database. Atur `DASHBOARD_CORS_ORIGIN` di backend ke origin dashboard; `CORS_ORIGIN` backend tetap menunjuk ke frontend pelanggan. Kontrak API dan skema database dirujuk dari [README](./README.md#hubungkan-ke-backend).
- **Mock Pengembangan**: `npm run mock:api` menjalankan `scripts/mock-api.mjs` di loopback (port `4000` secara default, dapat diubah dengan `MOCK_API_PORT`; origin yang diizinkan diatur lewat `CORS_ORIGIN` mock). Sesi, perubahan review, dan pemetaan hanya tersimpan di memori proses. PNG berasal dari fixture dan berkas 3MF hanya placeholder, bukan model siap cetak.
