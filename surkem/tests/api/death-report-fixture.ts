import prisma from "../../backend/src/config/prisma";
import { encryptSensitiveValue } from "../../backend/src/security/sensitive-data";

export function assertTestDatabase() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl || new URL(databaseUrl).pathname.slice(1).split("/")[0] !== "produk_test") {
    throw new Error("API tests must use the produk_test database.");
  }
}

export async function resetDeathReports() {
  assertTestDatabase();
  await prisma.deathReport.deleteMany();
  return prisma.deathReport.create({
    data: {
      registrationNumber: "SRK-20261016-ABCDEF",
      reporterName: "Pelapor Sintetis",
      reporterNik: null,
      reporterContact: "pelapor@example.test",
      authMethod: "email",
      relation: "Keluarga",
      deceasedName: "Almarhum Sintetis",
      deceasedNik: encryptSensitiveValue(
        "1234567890123456",
        "DeathReport.deceasedNik"
      ),
      gender: "Laki-laki",
      dateOfBirth: "1950-01-01",
      dateOfDeath: "2026-10-16",
      timeOfDeath: "15:30",
      placeOfDeath: "Rumah",
      causeOfDeath: "Uji otomatis",
      address: "Alamat Sintetis",
      rt: "001",
      rw: "002",
      kelurahan: "Kelurahan Uji",
      kecamatan: "Kecamatan Uji",
      city: "Kota Uji",
      assignedRTRW: {
        rt: "001",
        rw: "002",
        kelurahan: "Kelurahan Uji",
        kecamatan: "Kecamatan Uji",
        city: "Kota Uji",
        officerName: "Petugas Sintetis",
        officerPhone: "081234567890",
        officerEmail: "petugas@example.test",
        publicKeyEd25519: "kunci-sintetis",
      },
      documentNames: {
        ktpDeceasedName: "ktp-sintetis.png",
        kkDeceasedName: "kk-sintetis.png",
        hospitalLetterName: "surat-sintetis.pdf",
      },
    },
  });
}

export function validCreateReportPayload(): Record<string, unknown> {
  return {
    reporterName: "Pelapor Sintetis",
    reporterNik: "",
    reporterContact: "pelapor@example.test",
    authMethod: "email",
    relation: "Keluarga",
    deceasedName: "Almarhum Sintetis",
    deceasedNik: "1234567890123456",
    gender: "Laki-laki",
    dateOfBirth: "1950-01-01",
    dateOfDeath: "2026-10-16",
    timeOfDeath: "15:30",
    placeOfDeath: "Rumah",
    causeOfDeath: "Uji otomatis",
    address: "Alamat Sintetis",
    rt: "001",
    rw: "002",
    kelurahan: "Kelurahan Uji",
    kecamatan: "Kecamatan Uji",
    city: "Kota Uji",
    assignedRTRW: {
      rt: "001",
      rw: "002",
      kelurahan: "Kelurahan Uji",
      kecamatan: "Kecamatan Uji",
      city: "Kota Uji",
      officerName: "Petugas Sintetis",
      officerPhone: "081234567890",
      officerEmail: "petugas@example.test",
      publicKeyEd25519: "kunci-sintetis",
    },
    documentNames: {
      ktpDeceasedName: "ktp-sintetis.png",
      kkDeceasedName: "kk-sintetis.png",
      hospitalLetterName: "surat-sintetis.pdf",
    },
    consent: true,
  };
}
