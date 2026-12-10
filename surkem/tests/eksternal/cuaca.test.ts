import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { ambilCuaca } from "@/lib/eksternal/cuaca";

function stubFetch(fn: typeof fetch) {
  vi.stubGlobal("fetch", vi.fn(fn));
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("ambilCuaca", () => {
  it("maps a valid Open-Meteo response and requests current temperature", async () => {
    stubFetch(async () =>
      jsonResponse({
        current: {
          time: "2026-10-16T15:30",
          temperature_2m: 31.2,
        },
      })
    );

    await expect(ambilCuaca()).resolves.toEqual({
      suhuC: 31.2,
      waktu: "2026-10-16T15:30",
    });

    const calledUrl = vi.mocked(fetch).mock.calls[0]?.[0];
    expect(new URL(String(calledUrl)).searchParams.get("current")).toBe(
      "temperature_2m"
    );
  });

  it("returns null when Open-Meteo responds with a non-success status", async () => {
    stubFetch(async () => jsonResponse({}, 503));

    await expect(ambilCuaca()).resolves.toBeNull();
  });

  it("returns null when the response shape changes", async () => {
    stubFetch(async () => jsonResponse({ current: { temp: "panas" } }));

    await expect(ambilCuaca()).resolves.toBeNull();
  });

  it("returns null when fetch times out", async () => {
    stubFetch(async () => {
      throw new DOMException("habis", "TimeoutError");
    });

    await expect(ambilCuaca()).resolves.toBeNull();
  });
});
