import "server-only";

import { cookies } from "next/headers";
import { z } from "zod";

const sessionResponseSchema = z.object({
  user: z.object({
    id: z.number().int().positive(),
    email: z.string().email(),
    nama: z.string(),
  }),
});

export async function getAuthenticatedUser() {
  const token = (await cookies()).get("surkem_session")?.value;
  if (!token) return null;

  const backendUrl = process.env.BACKEND_API_URL;
  if (!backendUrl) {
    throw new Error("BACKEND_API_URL belum dikonfigurasi untuk validasi sesi.");
  }

  const response = await fetch(
    `${backendUrl.replace(/\/$/, "")}/api/auth/session`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    }
  );
  if (response.status === 401) return null;
  if (!response.ok) {
    throw new Error(`Validasi sesi gagal dengan status ${response.status}.`);
  }

  const parsed = sessionResponseSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new Error("Respons validasi sesi tidak sesuai format.");
  }

  return parsed.data.user;
}
