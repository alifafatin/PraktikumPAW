import { Suspense } from "react";
import { redirect } from "next/navigation";
import { sesiWajib } from "@/lib/dal";

async function DashboardRedirect() {
  await sesiWajib();
  return redirect("/dasbor");
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <p className="p-8 text-center text-sm text-slate-600">
          Mengalihkan ke dasbor...
        </p>
      }
    >
      <DashboardRedirect />
    </Suspense>
  );
}
