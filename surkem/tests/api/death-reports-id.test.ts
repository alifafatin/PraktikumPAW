import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

import { revalidateTag } from "next/cache";
import {
  DELETE,
  GET,
  PATCH,
} from "@/app/api/v1/reports/[registrationNumber]/route";
import prisma from "../../backend/src/config/prisma";
import { resetDeathReports } from "./death-report-fixture";

const mockedRevalidateTag = vi.mocked(revalidateTag);
const registrationNumber = "SRK-20261016-ABCDEF";
const context = {
  params: Promise.resolve({ registrationNumber }),
};

beforeEach(async () => {
  mockedRevalidateTag.mockClear();
  await resetDeathReports();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("/api/v1/reports/{registrationNumber}", () => {
  it("GET returns the report by registration number", async () => {
    const response = await GET(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`),
      context
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.report.id).toBe(registrationNumber);
  });

  it("GET returns 404 for a missing report", async () => {
    const response = await GET(
      new Request("http://localhost/api/v1/reports/not-found"),
      { params: Promise.resolve({ registrationNumber: "not-found" }) }
    );

    expect(response.status).toBe(404);
    expect(response.headers.get("Content-Type")).toContain(
      "application/problem+json"
    );
  });

  it("PATCH updates the report and revalidates the cache tag", async () => {
    const response = await PATCH(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "CERTIFICATE_ISSUED" }),
      }),
      context
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.report.status).toBe("CERTIFICATE_ISSUED");
    expect(mockedRevalidateTag).toHaveBeenCalledWith("DeathReport", "max");
  });

  it("PATCH returns 422 and does not revalidate for an invalid status", async () => {
    const response = await PATCH(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "UNKNOWN" }),
      }),
      context
    );

    expect(response.status).toBe(422);
    expect(response.headers.get("Content-Type")).toContain(
      "application/problem+json"
    );
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });

  it("DELETE returns 204 and the deleted report is then 404", async () => {
    const deletion = await DELETE(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`, {
        method: "DELETE",
      }),
      context
    );

    expect(deletion.status).toBe(204);
    expect(await deletion.text()).toBe("");
    expect(mockedRevalidateTag).toHaveBeenCalledWith("DeathReport", "max");

    const lookup = await GET(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`),
      context
    );
    expect(lookup.status).toBe(404);
  });

  it("DELETE returns 404 for a missing report", async () => {
    const response = await DELETE(
      new Request("http://localhost/api/v1/reports/not-found", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ registrationNumber: "not-found" }) }
    );

    expect(response.status).toBe(404);
    expect(response.headers.get("Content-Type")).toContain(
      "application/problem+json"
    );
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });
});
