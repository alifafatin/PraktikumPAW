import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

import { revalidateTag } from "next/cache";
import { GET, POST } from "@/app/api/v1/reports/route";
import prisma from "../../backend/src/config/prisma";
import {
  resetDeathReports,
  validCreateReportPayload,
} from "./death-report-fixture";

const mockedRevalidateTag = vi.mocked(revalidateTag);

beforeEach(async () => {
  mockedRevalidateTag.mockClear();
  await resetDeathReports();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("/api/v1/reports", () => {
  it("GET returns the seeded report and pagination", async () => {
    const response = await GET(
      new Request("http://localhost/api/v1/reports")
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.reports).toHaveLength(1);
    expect(body.reports[0].id).toBe("SRK-20261016-ABCDEF");
    expect(body.pagination).toMatchObject({ page: 1, total: 1 });
  });

  it("POST creates a report and includes the resource Location", async () => {
    const response = await POST(
      new Request("http://localhost/api/v1/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validCreateReportPayload()),
      })
    );
    const location = response.headers.get("Location");

    expect(response.status).toBe(201);
    expect(location).toMatch(
      /^http:\/\/localhost\/api\/v1\/reports\/SRK-\d{8}-[A-F0-9]{6}$/
    );
    expect(mockedRevalidateTag).toHaveBeenCalledWith("DeathReport", "max");
  });

  it("POST returns Problem Details for malformed JSON", async () => {
    const response = await POST(
      new Request("http://localhost/api/v1/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{",
      })
    );

    expect(response.status).toBe(400);
    expect(response.headers.get("Content-Type")).toContain(
      "application/problem+json"
    );
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });

  it("POST returns 422 when a required field is empty", async () => {
    const payload = {
      ...validCreateReportPayload(),
      deceasedName: "",
    };
    const response = await POST(
      new Request("http://localhost/api/v1/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
    );

    expect(response.status).toBe(422);
    expect(response.headers.get("Content-Type")).toContain(
      "application/problem+json"
    );
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });

  it("POST returns 422 when an enum value is invalid", async () => {
    const payload = {
      ...validCreateReportPayload(),
      gender: "Tidak diketahui",
    };
    const response = await POST(
      new Request("http://localhost/api/v1/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
    );

    expect(response.status).toBe(422);
    expect(response.headers.get("Content-Type")).toContain(
      "application/problem+json"
    );
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });

  it("GET returns 400 for unrecognized query parameters", async () => {
    const response = await GET(
      new Request("http://localhost/api/v1/reports?unexpected=true")
    );

    expect(response.status).toBe(400);
    expect(response.headers.get("Content-Type")).toContain(
      "application/problem+json"
    );
  });
});
