# Dokumen Teknis Modul 8 RESTful API dengan Route Handlers
Nama/NIM : Alifa Fatin Ramadhani / 105224019
Repositori : https://github.com/alifafatin/PraktikumPAW

## 1. Daftar Endpoint
Tabel: metode, path, kebutuhan (ID di docs/kebutuhan.md), kode status yang mungkin.
Minimal lima endpoint.

Jawaban:

Resource utama yang benar-benar ada pada schema Prisma adalah `DeathReport`,
dengan relasi opsional ke `WargaProfile`. Model `Item` dan `Ulasan` tidak ada,
jadi nama endpoint mengikuti resource aktual project, bukan contoh pada
lembar modul. `docs/kebutuhan.md` tidak ditemukan saat inspeksi; kebutuhan di
bawah diambil dari model dan CRUD yang sudah ada.

| Metode | Path | Kebutuhan | Status yang mungkin |
| --- | --- | --- | --- |
| GET | `/api/v1/reports` | Melihat daftar laporan kematian dengan halaman, batas dan filter status. | 200, 400, 500 |
| POST | `/api/v1/reports` | Membuat laporan kematian. | 201, 400, 409, 422, 500 |
| GET | `/api/v1/reports/{registrationNumber}` | Melihat detail laporan berdasarkan nomor registrasi. | 200, 400, 404, 500 |
| PATCH | `/api/v1/reports/{registrationNumber}` | Memperbarui status, tanda tangan, penerbitan atau catatan. | 200, 400, 404, 422, 500 |
| DELETE | `/api/v1/reports/{registrationNumber}` | Menghapus satu laporan. | 204, 400, 404, 409, 500 |
| GET | `/api/v1/reports/{registrationNumber}/reporter-profile` | Melihat profil WargaProfile yang terhubung. | 200, 400, 404, 500 |

`registrationNumber` adalah string unik dan ID publik API. ID primary key
Prisma `DeathReport.id` juga string, sedangkan `WargaProfile.id` dan
`reporterProfileId` bertipe `Int`; API detail tidak menerima ID integer.

## 2. Implementasi Route Handler dan Validasi
Struktur folder app/api/v1 dan isi lib/api/problem.ts
Skema Zod yang dipakai (body, parameter path, parameter kueri)
Aturan pemetaan hasil ke kode status (kapan 400, 404, 409, 422)

Jawaban:

- `app/api/v1/reports/route.ts`: GET koleksi memakai
  `prisma.deathReport.findMany` dan `count` dalam `$transaction`; POST memakai
  `create`, mengenkripsi NIK sebelum persistensi, dan mengembalikan 201 beserta
  header `Location`.
- `app/api/v1/reports/[registrationNumber]/route.ts`: GET detail memakai
  `findUnique`, PATCH memakai `update`, DELETE memakai `delete`.
- `app/api/v1/reports/[registrationNumber]/reporter-profile/route.ts`: GET
  relasi memakai `findUnique` dengan `select` terbatas ke `nama` dan `phone`.
- Mapper respons bersama berada di `lib/api/death-report.ts`. Helper Problem
  Details yang benar-benar dipakai ada di
  `backend/src/http/problem-details.js` (bukan `lib/api/problem.ts`): helper
  ini membentuk body RFC 9457 dan pointer kesalahan Zod.
- Body POST menggunakan `createDeathReportSchema` di
  `lib/schemas/death-report-api.ts`, ditambah validasi tanggal kalender dan
  format kontak pada route koleksi. PATCH hanya menerima `status`,
  `rtRwSignature`, `dukcapilIssuance`, atau `notes`, dan menolak objek kosong.
- Path memakai Zod string trim dengan panjang 1–100 karakter. Query GET
  memvalidasi `page` (minimal 1), `limit` atau alias `batas` (1–50, tidak boleh
  dikirim bersamaan), dan `status` dari enum yang ada. Query asing ditolak.
- JSON rusak atau path/query tidak valid menghasilkan 400. JSON valid dengan
  isi yang ditolak Zod menghasilkan 422. Record yang tidak ada/P2025
  menghasilkan 404. DELETE sukses menghasilkan 204 tanpa body. P2003 dipetakan
  ke 409 jika constraint FK menghalangi penghapusan. Kegagalan tak terduga
  menghasilkan 500.
- Next Route Handler memakai `params: Promise<...>` dan `await params`;
  `PUT` tidak dibuat. `OPTIONS` memberikan 204 dan header `Allow`.

## 3. Format Galat Problem Details
Contoh respons lengkap (header dan body) untuk 400, 404, 409, dan 422.

Jawaban:

Semua contoh menggunakan `Content-Type: application/problem+json`. Body
berisi properti inti RFC 9457 `type`, `title`, `status`, `detail`, dan
`instance`; `errors` ditambahkan untuk validasi. Contoh berikut menunjukkan
bentuk yang dibangun oleh handler, bukan klaim bahwa record contoh sudah ada
di database.

**400 — JSON rusak**

```http
HTTP/1.1 400 Bad Request
Content-Type: application/problem+json
```

```json
{
  "type": "about:blank",
  "title": "Bad Request",
  "status": 400,
  "detail": "The request body is not valid JSON.",
  "instance": "/api/v1/reports"
}
```

**404 — laporan tidak ditemukan**

```http
HTTP/1.1 404 Not Found
Content-Type: application/problem+json
```

```json
{
  "type": "about:blank",
  "title": "Not Found",
  "status": 404,
  "detail": "The report was not found.",
  "instance": "/api/v1/reports/SRK-TIDAK-ADA"
}
```

**409 — konflik FK (cabang penanganan P2003)**

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json
```

```json
{
  "type": "about:blank",
  "title": "Conflict",
  "status": 409,
  "detail": "The report cannot be deleted while related records reference it.",
  "instance": "/api/v1/reports/SRK-CONTOH"
}
```

409 belum dapat direproduksi dengan relasi aktual; lihat bagian 6.

**422 — PATCH dengan body kosong**

```http
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json
```

```json
{
  "type": "about:blank",
  "title": "Unprocessable Content",
  "status": 422,
  "detail": "The request body contains invalid report data.",
  "instance": "/api/v1/reports/SRK-TEST-NO-DB",
  "errors": [
    {
      "pointer": "/body",
      "detail": "Minimal satu field perubahan harus dikirim."
    }
  ]
}
```

## 4. Spesifikasi OpenAPI
Tautan docs/api/openapi.yaml
Keluaran npx @redocly/cli lint (tanpa galat)
Selisih yang ditemukan antara spesifikasi dan kode, beserta perbaikannya

Jawaban:

Spesifikasi OpenAPI kanonis: [docs/api/openapi.yaml](../api/openapi.yaml).
Dokumentasi hasil build: [docs/api/index.html](../api/index.html). Redocly
menggunakan konfigurasi [redocly.yaml](../../redocly.yaml).

Hasil lint yang benar-benar tercatat:

```text
validating docs\api\openapi.yaml using lint rules for api 'death-reports'...
docs\api\openapi.yaml: validated
Woohoo! Your API description is valid.
```

`build-docs` juga berhasil menghasilkan `docs/api/index.html` (sekitar 302
KiB). Spesifikasi memuat enam operasi di atas, `operationId` unik, query dan
path aktual, schema request/response, `Location` untuk POST 201, serta
`application/problem+json`.

Draf sebelumnya memakai server backend `localhost:5000`; spesifikasi kanonis
disesuaikan ke Route Handler Next.js `localhost:3000/api/v1`. Alias query
`batas`, batas maksimum 50, status 400/422, respons 409 dari kode P2003, dan
header `Location` juga dicocokkan. Contoh path `item/ulasan` tidak digunakan
karena model tersebut tidak ada pada schema.

## 5. Hasil Pengujian Manual
Tabel minimal 12 kasus uji: No, permintaan, status harapan, status aktual, lulus/gagal
Persentase kasus lulus (target minimal 90%)
Tangkapan layar koleksi Bruno atau Thunder Client, atau keluaran curl -i

Jawaban dan bukti yang tersedia:

Pada sesi bantuan sebelumnya, 15 request `curl.exe` lokal berikut dijalankan
khusus untuk menguji validasi. Semua berhenti sebelum query/mutasi Prisma:

| No. | Permintaan | Harapan | Aktual | Hasil |
| ---: | --- | ---: | ---: | --- |
| 1 | `GET /reports?batas=500` | 400 | 400 | Lulus |
| 2 | `GET /reports?limit=51` | 400 | 400 | Lulus |
| 3 | `GET /reports?page=0` | 400 | 400 | Lulus |
| 4 | `GET /reports?foo=bar` | 400 | 400 | Lulus |
| 5 | `GET /reports/{registrationNumber 101 karakter}` | 400 | 400 | Lulus |
| 6 | `GET /reports/{registrationNumber 101 karakter}/reporter-profile` | 400 | 400 | Lulus |
| 7 | `PATCH /reports/{registrationNumber 101 karakter}` dengan `{}` | 400 | 400 | Lulus |
| 8 | `PATCH /reports/SRK-TEST-NO-DB` dengan `{}` | 422 | 422 | Lulus |
| 9 | `PATCH /reports/SRK-TEST-NO-DB` dengan `{"status":"UNKNOWN"}` | 422 | 422 | Lulus |
| 10 | `PATCH /reports/SRK-TEST-NO-DB` dengan JSON `{` | 400 | 400 | Lulus |
| 11 | `POST /reports` dengan JSON `{` | 400 | 400 | Lulus |
| 12 | `POST /reports` dengan `{}` | 422 | 422 | Lulus |
| 13 | `POST /reports` dengan `[]` | 422 | 422 | Lulus |
| 14 | `DELETE /reports/{registrationNumber 101 karakter}` | 400 | 400 | Lulus |
| 15 | `PUT /reports/SRK-TEST-NO-DB` | 405 | 405 | Lulus |

Rekap **subset validasi HTTP: 15/15 (100%)**. Ini bukan hasil pengujian
end-to-end CRUD dan bukan pengganti tes individual yang diminta Step 7.
OPTIONS juga diuji terpisah: aktual 204 dengan `Allow: GET, HEAD, PATCH,
DELETE, OPTIONS`. Tes backend dengan Prisma tiruan lulus 30/30; `npx tsc
--noEmit`, `npm run lint`, dan Redocly lint lulus. Tidak ada tangkapan layar
Bruno/Thunder yang direkam; bukti yang ada adalah ringkasan hasil curl ini.

Kasus berikut **belum diuji** karena memerlukan data database atau mutasi:
GET koleksi sukses 200, GET detail sukses/tidak ditemukan, POST valid 201,
PATCH valid 200, DELETE sukses 204/ulangan 404, dan GET relasi 200/404.
Pengujian harus diulang oleh mahasiswa sendiri pada database dummy lokal yang
terisolasi, dengan ID data dummy aktual. Jangan mengisi kolom aktual sebagai
lulus sebelum menjalankannya.

## 6. Keputusan Teknis dan Kendala
Alasan memilih 400 vs 422, 409 pada DELETE, dan batas maksimum paginasi.

Jawaban:

- **400** dipakai ketika request tidak dapat diparse/dialamatkan dengan benar:
  JSON rusak atau path/query gagal schema.
- **422** dipakai ketika JSON berhasil diparse tetapi nilainya tidak memenuhi
  aturan body Zod; PATCH `{}` ditolak karena perubahan minimal satu field.
- **409** sesuai untuk konflik constraint yang menghalangi penghapusan
  (Prisma P2003), bukan untuk sekadar adanya relasi opsional.
- POST juga memetakan Prisma P2002 ke 409 jika nilai unik bertabrakan.
- Schema aktual mempunyai
  `DeathReport.reporterProfile -> WargaProfile?` dengan `onDelete: SetNull`.
  Relasi ini berarti menghapus profil akan mengosongkan foreign key laporan;
  tidak ada model anak yang menunjuk ke `DeathReport`. Karena itu tidak ada
  relasi yang dapat dipakai untuk menguji DELETE 409 secara sah tanpa mengubah
  schema, dan schema tidak diubah.
- Batas page size 50 mencegah permintaan koleksi mengembalikan terlalu banyak
  record sekaligus. Nilai lebih dari 50 atau pengiriman `limit` bersama
  `batas` menghasilkan 400.
- Uji database end-to-end belum dijalankan. Database yang tersedia sebelumnya
  terbukti mengandung data pribadi dan bermasalah saat dekripsi NIK, sehingga
  tidak dipakai sebagai database dummy.

## 7. Catatan Pemanfaatan AI
Alat, perintah utama, bagian yang digunakan, dan cara memverifikasinya.
Tulis "Tidak menggunakan AI" apabila tidak menggunakan AI.

Jawaban:

AI digunakan untuk membantu tugas pendahuluan, implementasi Route Handler,
validasi Zod/Problem Details, OpenAPI, dan penyusunan dokumentasi teknis.
Perintah verifikasi yang dijalankan selama pengerjaan meliputi:
`npx tsc --noEmit`, `npm run lint`, `npm test`,
`npx @redocly/cli lint docs/api/openapi.yaml`,
`npx @redocly/cli build-docs ...`, serta request curl lokal untuk validasi
tanpa database.

Hasil AI tersebut bukan klaim bahwa mahasiswa sudah melakukan tes individual.
Mahasiswa tetap perlu membaca dan memahami handler, mengulang pengujian
individual tanpa AI sesuai instruksi pengajar, memastikan penggunaan AI
diizinkan, dan mengisi hasil database dummy aktual sendiri. API mutasi tidak
di-deploy; tidak ada commit atau push yang dilakukan pada tahap ini.