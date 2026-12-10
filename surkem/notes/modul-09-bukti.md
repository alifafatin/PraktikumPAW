# Bukti Modul 9 — Checkpoint 1

## GET cuaca berhasil

Perintah:

```powershell
curl.exe -i http://127.0.0.1:3039/api/v1/cuaca
```

Keluaran:

```http
HTTP/1.1 200 OK
cache-control: no-store
content-type: application/json

{"suhuC":28.2,"waktu":"2026-12-10T07:45"}
```

## Layanan cuaca tidak tersedia

Dengan `CUACA_API_URL` sementara diarahkan ke domain `.invalid`, perintah yang sama menghasilkan:

```http
HTTP/1.1 503 Service Unavailable
content-type: application/problem+json

{"type":"about:blank","title":"Service Unavailable","status":503,"detail":"Layanan cuaca belum dapat dihubungi. Coba lagi beberapa saat.","instance":"/api/v1/cuaca"}
```

Log server:

```text
cuaca: gagal TypeError
GET /api/v1/cuaca 503
```

Setelah pengujian, `CUACA_API_URL` dikembalikan ke `https://api.open-meteo.com/v1/forecast`, server direstart, dan endpoint kembali merespons `200 OK` dengan `cache-control: no-store`.

## Bukti Vitest dan mutasi — 2026-12-10

Tes penuh setelah perubahan 422 dikembalikan:

```text
npm run test:run
Test Files  4 passed (4)
Tests       18 passed (18)
Start       08:35:50
```

Lint OpenAPI:

```text
npx @redocly/cli lint docs/api/openapi.yaml
API description is valid.
1 warning: GET /cuaca must have at least one 4XX response (operation-4xx-response).
```

### Uji mutasi sementara

Hanya status respons validasi POST pada `app/api/v1/reports/route.ts` diubah sementara dari 422 menjadi 400. Cuplikan hasil tes saat mutasi:

```text
FAIL POST returns 422 when a required field is empty
AssertionError: expected 400 to be 422

FAIL POST returns 422 when an enum value is invalid
AssertionError: expected 400 to be 422

Test Files  1 failed (1)
Tests       2 failed | 4 passed (6)
```

Setelah itu status kode dipulihkan menjadi 422. Tes penuh sesudah pemulihan lulus: `4 passed`, `18 passed`. Perbandingan Git memastikan perubahan yang tersisa pada route adalah import `revalidateTag` dan pemanggilannya setelah POST berhasil; mutasi 400 tidak tersisa.
