'use client';

import Link from 'next/link';
import { useEffect } from 'react';

interface CatalogErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function CatalogError({ error, reset }: CatalogErrorProps) {
  useEffect(() => {
    console.error('Gagal memuat katalog akta:', error);
  }, [error]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <section
        role="alert"
        className="rounded-2xl border border-amber-300 bg-amber-50 p-8 text-center"
      >
        <h1 className="text-xl font-bold text-slate-900">Katalog belum dapat dimuat</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-700">
          Layanan katalog tidak dapat mengambil data dari backend. Pastikan backend dan
          database berjalan, lalu coba lagi.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={reset}
            className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Coba lagi
          </button>
          <Link
            href="/"
            className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Kembali ke beranda
          </Link>
        </div>
      </section>
    </main>
  );
}
