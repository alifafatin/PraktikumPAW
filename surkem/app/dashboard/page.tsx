import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { daftarDeathReportsRingkas } from "@/lib/layanan/death-report";
import DashboardClient from "./DashboardClient";

async function DashboardContent() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const { items, diambilPada } = await daftarDeathReportsRingkas();
  const waktuAmbil = new Date(diambilPada).toLocaleTimeString("id-ID", {
    timeZone: "Asia/Jakarta",
  });

  return (
    <>
      <section
        aria-labelledby="ringkasan-laporan"
        className="mx-auto mt-8 max-w-7xl px-4 sm:px-6 lg:px-8"
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 id="ringkasan-laporan" className="text-xl font-bold text-slate-950">
            Ringkasan Pengajuan
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Data diambil pukul {waktuAmbil} WIB
          </p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <li
                key={item.registrationNumber}
                className="rounded-xl border border-slate-200 p-4"
              >
                <p className="font-mono text-sm font-semibold text-slate-900">
                  {item.registrationNumber}
                </p>
                <p className="mt-1 text-sm text-slate-700">{item.status}</p>
                <time
                  className="mt-2 block text-xs text-slate-500"
                  dateTime={item.submittedAt.toISOString()}
                >
                  {item.submittedAt.toLocaleString("id-ID", {
                    timeZone: "Asia/Jakarta",
                  })}
                </time>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <DashboardClient />
    </>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <p role="status" className="mx-auto max-w-7xl px-4 py-8">
          Memuat ringkasan pengajuan…
        </p>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
