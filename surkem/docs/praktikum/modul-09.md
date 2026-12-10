# Dokumen Teknis Modul 9 — Konsumsi Layanan dan Pengujian API

Nama/NIM : Alifa Fatin Ramadhani / 105224019  
Repositori : https://github.com/alifafatin/PraktikumPAW.git

## 1. Konsumsi Layanan API Surat Kematian

Fokus Surkem adalah pengajuan dan pengelolaan surat kematian melalui entitas `DeathReport`. Aplikasi web mengonsumsi REST API backend Surkem untuk mengelola pengajuan; API v1 juga tersedia melalui Route Handler Next.js dan didokumentasikan di [`../api/openapi.yaml`](../api/openapi.yaml). Ini adalah layanan domain inti aplikasi.

- **Nama layanan:** Surkem Death Report API.
- **Endpoint backend yang dikonsumsi aplikasi:** `${BACKEND_API_URL}/api/reports` untuk daftar dan pembuatan; `${BACKEND_API_URL}/api/reports/{registrationNumber}` untuk membaca, memperbarui, dan menghapus laporan. Route Handler API v1 yang diuji tersedia pada `/api/v1/reports` dan `/api/v1/reports/{registrationNumber}`.
- **Dokumentasi kontrak:** [`../api/openapi.yaml`](../api/openapi.yaml), OpenAPI 3.1.
- **Data yang diproses:** informasi pelapor, almarhum, kontak, tanggal/waktu dan lokasi kematian, data RT/RW, status pengajuan, serta nama dokumen pendukung. NIK diproses sebagai data sensitif dan dienkripsi saat disimpan. Respons daftar memakai bentuk `reports` dan `pagination`; respons detail/mutasi membungkus objek sebagai `report`.
- **Environment variable relevan (nama saja):** `BACKEND_API_URL` untuk backend dan `DATABASE_URL` untuk basis data. File `.env.example` saat ini belum menyediakan contoh `BACKEND_API_URL`; lengkapi bila contoh konfigurasi proyek perlu mencakup endpoint backend:

  ```dotenv
  BACKEND_API_URL=
  DATABASE_URL=
  ```

- **Timeout dan validasi:** pemanggilan REST API dari Server Actions memakai timeout 10 detik dan `cache: "no-store"`. Payload serta respons divalidasi dengan Zod. Route Handler API v1 mengembalikan 400 untuk JSON/query/path yang tidak valid dan 422 untuk payload yang gagal validasi.
- **Penanganan kegagalan:** status 404 ditampilkan sebagai pengajuan tidak ditemukan; kegagalan jaringan, status non-OK, dan respons dengan bentuk tidak valid menghasilkan pesan gagal yang sesuai, bukan respons sukses palsu.
- **Contoh pemeriksaan respons daftar tanpa mencetak isi laporan atau data pribadi:**

  ```powershell
  curl.exe -sS -o NUL -w "HTTP %{http_code}`n" "$env:BACKEND_API_URL/api/reports"
  ```

  **Hasil pemeriksaan langsung:** [ISI: status HTTP yang Anda dapatkan saat menjalankan perintah dengan backend Surkem aktif].

## 2. Strategi Cache (isi next.config.ts, tabel data bersama vs per pengguna dengan profil cacheLife, tag, dan fungsi pembatalan, hasil pengamatan empat waktu "Data diambil pukul")

Konfigurasi aktual berada di [`../../next.config.mjs`](../../next.config.mjs), bukan `next.config.ts`:

```js
const nextConfig = {
  output: 'standalone',
  cacheComponents: true,
  partialPrefetching: true,
};
```

| Jenis data | Data/fungsi | Profil dan tag | Pembatalan |
|---|---|---|---|
| Ringkasan laporan bersama | `daftarDeathReportsRingkas()` hanya memilih `registrationNumber`, `status`, dan `submittedAt`; hasil tidak memuat PII. | `"use cache"`, `cacheLife("hours")`, `cacheTag("DeathReport")`. | Route Handler POST, PATCH, dan DELETE memanggil `revalidateTag("DeathReport", "max")` setelah mutasi berhasil. |

| Sesi/pengguna | `getAuthenticatedUser()` membaca cookie `surkem_session` dan memvalidasi token ke backend. | Tidak memakai cache bersama; request backend `cache: "no-store"` dan timeout 3000 ms. | Tidak ada tag cache pengguna untuk dibatalkan. |

Pemeriksaan autentikasi dilakukan sebelum ringkasan pengajuan surat kematian diambil pada halaman dashboard. Halaman aktual menampilkan **Ringkasan Pengajuan** dan teks `Data diambil pukul ... WIB`. Empat waktu pengamatan dan tangkapan layar yang sudah dicantumkan di bawah adalah catatan pengamatan pengguna.

Empat waktu pengamatan manual tidak tercatat dalam repositori. Isi setelah melakukan pengamatan sendiri:

| Pengamatan | Waktu `Data diambil pukul` |
|---|---|
| [ISI: 10/12/2026] | [ISI: 09:37:40 WIB] |
| [ISI: 10/12/2026] | [ISI: 09:40:20 WIB] |
| [ISI: 10/12/2026] | [ISI: 09:45:30 WIB] |
| [ISI: 10/12/2026] | [ISI: 10:00:50 WIB] |

## 3. Kondisi Antarmuka (tempat tangkapan layar kondisi memuat, sebagian, dan galat)

Tangkapan layar yang dicantumkan adalah kondisi antarmuka aplikasi pengajuan surat kematian yang sudah tersedia pada repositori.

- Kondisi memuat: ![memuat halaman](image-38.png)
- Kondisi sebagian saat login  gagal: ![login gagal](image-36.png)
- Kondisi galat halaman: ![kondisi galat halaman](image-37.png)

## 4. Pengujian API (tabel endpoint x skenario x status harapan dari openapi.yaml x hasil, keluaran test:run dan lint, tautan koleksi Postman, bukti uji mutasi sebelum dan sesudah)

Fokus pengujian API adalah siklus hidup laporan surat kematian (`DeathReport`): membuat laporan, membaca berdasarkan nomor registrasi, memperbarui status, dan menghapus. Ekspektasi status pada tabel mengikuti [`../api/openapi.yaml`](../api/openapi.yaml); hasil berasal dari pengujian Vitest yang ada.

| Endpoint | Skenario | Status harapan | Hasil |
|---|---|---:|---|
| `GET /api/v1/reports` | Daftar berisi satu laporan sintetis dan informasi pagination. | 200 | Lulus |
| `GET /api/v1/reports?unexpected=true` | Query tidak dikenal ditolak. | 400 | Lulus |
| `POST /api/v1/reports` | Payload valid; `Location` menunjuk `/api/v1/reports/{registrationNumber}`. | 201 | Lulus; header `Location` diperiksa |
| `POST /api/v1/reports` | JSON rusak. | 400 | Lulus |
| `POST /api/v1/reports` | Field wajib kosong. | 422 | Lulus |
| `POST /api/v1/reports` | Enum `gender` di luar pilihan. | 422 | Lulus |
| `GET /api/v1/reports/{registrationNumber}` | Laporan ditemukan. | 200 | Lulus |
| `GET /api/v1/reports/{registrationNumber}` | Laporan tidak ditemukan. | 404 | Lulus |
| `PATCH /api/v1/reports/{registrationNumber}` | Status valid; laporan diperbarui. | 200 | Lulus |
| `PATCH /api/v1/reports/{registrationNumber}` | Status tidak valid; Problem Details. | 422 | Lulus |
| `DELETE /api/v1/reports/{registrationNumber}` | Hapus laporan, lalu GET setelah penghapusan. | 204, lalu 404 | Lulus |
| `DELETE /api/v1/reports/{registrationNumber}` | Hapus laporan yang tidak ditemukan. | 404 | Lulus |

Tabel memuat 12 skenario API surat kematian. Total `18 passed` juga mencakup enam tes adapter tambahan yang terpisah dari alur inti surat kematian.

Perintah terbaru dijalankan dari direktori aplikasi `surkem/`:

```text
npm run test:run
Test Files  4 passed (4)
Tests       18 passed (18)
```

```text
npx @redocly/cli lint docs/api/openapi.yaml
API description is valid. 1 warning.
```

Peringatan Redocly: satu operasi dalam OpenAPI belum mendokumentasikan respons `4XX` (`operation-4xx-response`). Lint tetap selesai dengan sukses.

- Koleksi Postman API laporan: **[ISI: tautan koleksi Postman Surkem]**
- Bukti uji mutasi tersimpan di [`../../notes/modul-09-bukti.md`](../../notes/modul-09-bukti.md). Saat status validasi POST diubah sementara dari 422 menjadi 400, tes field wajib kosong menunjukkan `expected 400 to be 422` (tes enum juga gagal dengan ketidaksesuaian yang sama). Setelah kode dipulihkan ke 422, tes penuh kembali lulus 18/18.

## 5. Keputusan Teknis (alasan profil "hours", revalidateTag "max" dan bukan { expire: 0 }, serta teknik tiruan yang dipakai)

- Profil `"hours"` digunakan untuk ringkasan bersama pengajuan surat kematian yang relatif jarang berubah. Fungsi cache hanya mengambil tiga properti ringkas dan bukan data identitas pribadi.
- Ringkasan `DeathReport` hanya menampilkan nomor registrasi, status, dan waktu pengajuan untuk kebutuhan pemantauan. NIK dan identitas sensitif tidak dimasukkan ke cache bersama.
- `revalidateTag("DeathReport", "max")` dipilih agar data lama tetap dapat disajikan sambil cache diperbarui secara stale-while-revalidate. Dengan demikian, pemuatan pertama setelah mutasi dapat menampilkan data lama; permintaan berikutnya dapat menerima hasil segar setelah revalidasi. Proyek tidak memakai `{ expire: 0 }` untuk menghindari invalidasi blocking pada permintaan berikutnya.
- Tag invalidasi persis sama dengan tag cache (`"DeathReport"`). `updateTag` tidak digunakan.
- `vi.mock` mengganti modul seperti `next/cache`, `server-only`, dan adapter layanan untuk mengisolasi Route Handler maupun unit yang diuji. `vi.stubGlobal("fetch", vi.fn(fn))` mengganti global `fetch` agar tes adapter dapat mensimulasikan respons sukses, penolakan, format yang berubah, dan timeout.
- Tes adapter menggunakan tiruan, bukan layanan jaringan asli. Hasil tes deterministik dan tidak bergantung ketersediaan jaringan atau layanan pihak ketiga.

## 6. Kendala dan Penyelesaian

- Struktur proyek berbeda dari contoh soal: konfigurasi Next.js adalah `next.config.mjs`, OpenAPI berada di `docs/api/openapi.yaml`, entitas utama adalah `DeathReport` (surat kematian), dan halaman ringkasan berada di dashboard. Dokumen ini mengikuti domain dan lokasi aktual tersebut.
- Redocly memberi satu peringatan bahwa satu operasi belum mencantumkan respons 4XX; lint tetap valid.
- Vitest menampilkan saran bahwa Vite kini mendukung resolusi path tsconfig secara native; konfigurasi yang diminta tetap memakai `vite-tsconfig-paths()` dan pengujian lulus.
- Riwayat Git saat dokumen disusun: branch `praktikum/modul-09`, HEAD `013c523` (basis yang sama dengan branch Modul 8); belum ada commit Modul 9 dan perubahan masih di worktree.
- Kendala pribadi: belum ada

## 7. Catatan Pemanfaatan AI (alat, perintah utama, bagian yang digunakan, cara verifikasi)

- **Agent:** AI assistant using Copilot SDK in VS Code.
- **Ringkasan prompt yang digunakan:**
  - Persiapan Modul 9: periksa endpoint Modul 8, siapkan dependency dan basis data uji yang terpisah, serta konfigurasikan lingkungan tes.
  - Bagian 1: dokumentasikan konsumsi layanan dalam konteks proyek dan verifikasi respons berhasil/gagal.
  - Bagian 2: aktifkan Cache Components, cache ringkasan bersama, dan invalidasi cache setelah mutasi.
  - Bagian 3: minta kondisi UI memuat/sebagian/galat dan bukti tangkapan layar pada aplikasi surat kematian.
  - Bagian 4: buat konfigurasi Vitest dan tes API berdasarkan kontrak OpenAPI.
  - Bagian 5: tambahkan tes adapter layanan dan Route Handler, lakukan mutasi status 422 secara sementara, lalu verifikasi pemulihannya.
  - Permintaan dokumen ini: susun laporan dari repositori dan catatan bukti, jalankan tes serta lint terbaru, dan tandai informasi yang belum tersedia.
- **Alat/perintah utama:** inspeksi Git dan berkas proyek; `npm run test:run`; `npx @redocly/cli lint docs/api/openapi.yaml`.
- **Verifikasi:** hasil tes terbaru 18/18 lulus; Redocly menyatakan dokumen valid dengan satu peringatan yang dicatat di atas. Status Git menunjukkan perubahan Modul 9 masih belum di-commit; tidak ada commit atau push yang dilakukan.
