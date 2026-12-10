import { cacheLife, cacheTag } from "next/cache";
import prisma from "../../backend/src/config/prisma";

export async function daftarDeathReportsRingkas() {
  "use cache";

  cacheLife("hours");
  cacheTag("DeathReport");

  const items = await prisma.deathReport.findMany({
    select: {
      registrationNumber: true,
      status: true,
      submittedAt: true,
    },
    orderBy: { id: "asc" },
  });

  return {
    items,
    diambilPada: new Date().toISOString(),
  };
}
