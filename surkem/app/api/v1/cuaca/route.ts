import { ambilCuaca } from "@/lib/eksternal/cuaca";
import { problem } from "@/lib/api/problem";

export async function GET(request: Request) {
  const cuaca = await ambilCuaca();
  if (!cuaca) {
    const url = new URL(request.url);
    return problem({
      status: 503,
      title: "Service Unavailable",
      detail: "Layanan cuaca belum dapat dihubungi. Coba lagi beberapa saat.",
      instance: `${url.pathname}${url.search}`,
    });
  }

  return Response.json(cuaca, {
    headers: { "Cache-Control": "no-store" },
  });
}
