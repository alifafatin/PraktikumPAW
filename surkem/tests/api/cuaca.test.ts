import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/eksternal/cuaca", () => ({
  ambilCuaca: vi.fn(),
}));

import { GET } from "@/app/api/v1/cuaca/route";
import { ambilCuaca } from "@/lib/eksternal/cuaca";

const mockedAmbilCuaca = vi.mocked(ambilCuaca);

beforeEach(() => {
  vi.resetAllMocks();
});

describe("GET /api/v1/cuaca", () => {
  it("returns the weather with no-store caching", async () => {
    const cuaca = { suhuC: 31.2, waktu: "2026-10-16T15:30" };
    mockedAmbilCuaca.mockResolvedValue(cuaca);

    const response = await GET(new Request("http://localhost/api/v1/cuaca"));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual(cuaca);
  });

  it("returns Problem Details when weather is unavailable", async () => {
    mockedAmbilCuaca.mockResolvedValue(null);

    const response = await GET(new Request("http://localhost/api/v1/cuaca"));

    expect(response.status).toBe(503);
    expect(response.headers.get("Content-Type")).toContain(
      "application/problem+json"
    );
  });
});
