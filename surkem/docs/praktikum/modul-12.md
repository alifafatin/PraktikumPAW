# Dokumen Teknis Modul 12 — Penyesuaian Next.js 16 (Cache Components, Instant Navigation, & Pembersihan Deprecation)

Nama/NIM   : Alifa Fatin Ramadhani/105224019
Repositori : https://github.com/alifafatin/PraktikumPAW
Branch     : `Praktikum/modul-12`

## 1. Latar Belakang dan Acuan

Berdasarkan instruksi pada `surkem/AGENTS.md`, penyesuaian kode pada proyek Next.js 16 harus merujuk langsung pada dokumentasi bawaan versi terpasang di `node_modules/next/dist/docs/` serta menindaklanjuti *breaking changes* dan *deprecation notices*.

- **Versi Runtime & Dependensi:**
  - `next`: `16.4.5` (Turbopack, `cacheComponents: true`, `partialPrefetching: true`)
  - `react` & `react-dom`: `19.3.1`
  - `eslint`: `9` (`eslint-config-next@16.4.0`, Flat Config)
  - `vitest`: `5.1.2` / `vite`: `8.4.2`
- **Panduan Acuan di `node_modules/next/dist/docs/`:**
  - `01-app/02-guides/upgrading/version-16.md`
  - `01-app/02-guides/migrating-to-cache-components.md`
  - `01-app/02-guides/instant-navigation.md`
  - `01-app/03-api-reference/04-functions/updateTag.md`

## 2. Hasil Audit Kodebase

### Bagian yang Sudah Sesuai Konvensi Next.js 16
- Konvensi `proxy.ts` sudah digunakan menggantikan `middleware.ts`.
- Seluruh *Async Request APIs* (`await params`, `await searchParams`, `await headers()`, `await cookies()`) sudah diakses secara asinkron.
- Pemanggilan `revalidateTag('DeathReport', 'max')` di Route Handler sudah memakai tanda tangan 2 argumen.
- Konfigurasi ESLint sudah menggunakan format Flat Config (`eslint.config.mjs`) tanpa `next lint`.
- Seluruh mitigasi keamanan dari Modul 11 (IDOR, SQL Injection, Stored XSS, security headers, rate limiting, dan security logging) tetap dipertahankan.

### Temuan yang Diperbarui
1. **Scroll Behavior Override (`app/layout.tsx`):** `app/globals.css` menetapkan `scroll-behavior: smooth` pada `html`, sedangkan Next.js 16 tidak lagi menimpa perilaku scroll saat navigasi SPA secara otomatis kecuali atribut `data-scroll-behavior="smooth"` ditambahkan pada elemen `<html>`.
2. **Opt-out Cache Components (`export const instant = false`):** Lima rute dinamis masih menonaktifkan validasi *Instant Navigation* menggunakan `export const instant = false` alih-alih membungkus bagian asinkron dinamis dengan `<Suspense>`.
3. **Invalidasi Cache di Server Actions (`lib/report-actions.ts`):** Mutasi `DeathReport` pada Server Actions (`saveDeathReport`, `updateDeathReport`, `deleteDeathReport`) belum memanggil `updateTag('DeathReport')` untuk semantik *read-your-own-writes* di Next.js 16.
4. **Peringatan Deprecation Vitest/Vite 8 (`vitest.config.mts`):** Penggunaan plugin `vite-tsconfig-paths` memunculkan peringatan deprecation karena Vite 8 sudah mendukung resolusi *tsconfig paths* secara bawaan melalui `resolve.tsconfigPaths: true`.

## 3. Ringkasan Perubahan (8 File)

| File | Perubahan yang Dilakukan | Alasan Teknis |
|---|---|---|
| `surkem/app/layout.tsx` | Menambahkan `data-scroll-behavior="smooth"` pada `<html lang="id">` | Menyesuaikan *breaking change* Scroll Behavior Override di Next.js 16 karena `globals.css` memakai `scroll-behavior: smooth`. |
| `surkem/app/unduh/page.tsx` | Menghapus `export const instant = false` | Komponen `UnduhCatalogContent` sudah dibungkus `<Suspense>`, sehingga opt-out tidak lagi diperlukan. |
| `surkem/app/unduh/[noRegis]/page.tsx` | Menghapus `export const instant = false`, memisahkan `PublicStatusContent`, dan membungkusnya dengan `<Suspense>` | Mengaktifkan *static shell* dan *streaming* konten dinamis untuk Instant Navigation. |
| `surkem/app/(auth)/dasbor/page.tsx` | Menghapus `export const instant = false`, memisahkan `DasborContent`, dan membungkusnya dengan `<Suspense>` | Memastikan halaman dasbor terautentikasi langsung menampilkan shell statis sambil menunggu sesi & data. |
| `surkem/app/dashboard/page.tsx` | Menghapus `export const instant = false`, memisahkan `DashboardRedirect` dengan `return redirect("/dasbor")`, dan membungkusnya dengan `<Suspense>` | Menghilangkan opt-out sekaligus menjaga tipe return `Promise<never>` agar valid sebagai async Server Component di TypeScript. |
| `surkem/app/dashboard/[id]/page.tsx` | Menghapus `export const instant = false`, memisahkan `DashboardDetailContent`, dan membungkusnya dengan `<Suspense>` | Mengaktifkan Partial Prerender dan streaming pada halaman rincian berkas. |
| `surkem/lib/report-actions.ts` | Mengimpor `updateTag` dari `next/cache` dan memanggil `updateTag('DeathReport')` pada `saveDeathReport`, `updateDeathReport`, dan `deleteDeathReport` | Menerapkan invalidasi cache *read-your-own-writes* di Server Actions yang selaras dengan `revalidateTag('DeathReport', 'max')` di Route Handlers. |
| `surkem/vitest.config.mts` | Mengganti `plugins: [tsconfigPaths()]` dengan `resolve: { tsconfigPaths: true }` | Menghilangkan peringatan deprecation plugin `vite-tsconfig-paths` pada Vite 8 / Vitest 5. |

## 4. Hasil Verifikasi

Seluruh pemeriksaan dijalankan pada folder `surkem`:

1. **ESLint (`npm run lint`):**
   - Hasil: Lulus (0 galat, 0 peringatan).
2. **TypeScript (`npx tsc --noEmit`):**
   - Hasil: Lulus (0 galat tipe).
3. **Production Build (`npm run build` — Next.js `16.4.5` Turbopack):**
   - Mode aktif: `Cache Components enabled` dan `Partial Prefetching enabled`.
   - Hasil: Seluruh **20 rute** berhasil dibangun (`Static` dan `Partial Prerender` tanpa satu pun opt-out `export const instant = false`), termasuk `/dasbor`, `/dashboard`, `/dashboard/[id]`, `/unduh`, dan `/unduh/[noRegis]`.
4. **Unit Test (`npx vitest run`):**
   - Hasil pengujian non-database (`tests/api/report-idor.test.ts`, `tests/eksternal/cuaca.test.ts`, `tests/api/cuaca.test.ts`, `tests/auth-actions.test.ts`, `tests/auth-dal.test.ts`): **5 file / 11 tes lulus** tanpa peringatan deprecation `vite-tsconfig-paths`.
   - Catatan: 3 file uji integrasi database (`death-reports.test.ts`, `death-reports-id.test.ts`, `users.test.ts`) memerlukan instance PostgreSQL lokal dengan database `produk_test` yang aktif.

## 5. Catatan Pemanfaatan AI

- **Alat yang Digunakan:** Asisten pengkodean AI (Antigravity).
- **Perintah Utama:** Audit kodebase `surkem` terhadap panduan Next.js `16.4.5` di `node_modules/next/dist/docs/` sesuai `AGENTS.md`, migrasi halaman dari `export const instant = false` ke `<Suspense>`, penambahan `updateTag` pada Server Actions, penyesuaian `data-scroll-behavior`, serta pembersihan konfigurasi `vitest.config.mts`.
- **Cara Memverifikasi:** Menjalankan `npm run lint`, `npx tsc --noEmit`, `npm run build`, dan `npx vitest run` secara langsung serta memeriksa hasil *Partial Prerender* untuk seluruh rute.
