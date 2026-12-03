const assert = require('node:assert/strict');
const express = require('express');
const test = require('node:test');
const {
  problemErrorHandler,
  sendProblem,
} = require('../src/http/problem-details');
const { createReportsV1Router } = require('../src/routes/reports-v1');

const registrationNumber = 'SRK-20261127-ABC123';

function makeReport(overrides = {}) {
  return {
    id: 'report-id',
    registrationNumber,
    status: 'AWAITING_RTRW_APPROVAL',
    submittedAt: new Date('2026-11-27T00:00:00.000Z'),
    reporterName: 'Warga Contoh',
    reporterNik: null,
    reporterContact: 'contoh@example.test',
    reporterProfileId: null,
    authMethod: 'email',
    relation: 'Anak',
    deceasedName: 'Almarhum Contoh',
    deceasedNik: 'encrypted-deceased-nik',
    gender: 'Laki-laki',
    dateOfBirth: null,
    dateOfDeath: '2026-11-26',
    timeOfDeath: '10:00',
    placeOfDeath: 'Rumah',
    causeOfDeath: 'Sebab sintetis',
    address: 'Jalan Contoh',
    rt: '01',
    rw: '02',
    kelurahan: 'Kelurahan Contoh',
    kecamatan: 'Kecamatan Contoh',
    city: 'Kota Contoh',
    assignedRTRW: {
      rt: '01',
      rw: '02',
      kelurahan: 'Kelurahan Contoh',
      kecamatan: 'Kecamatan Contoh',
      city: 'Kota Contoh',
      officerName: 'Petugas Contoh',
      officerPhone: '',
      officerEmail: '',
      publicKeyEd25519: '',
    },
    documentNames: {
      ktpDeceasedName: 'ktp.pdf',
      kkDeceasedName: 'kk.pdf',
      hospitalLetterName: 'surat.pdf',
    },
    rtRwSignature: null,
    dukcapilIssuance: null,
    notes: null,
    ...overrides,
  };
}

function makeFixture({ withProfile = true } = {}) {
  const rows = new Map([[registrationNumber, makeReport({
    reporterProfileId: withProfile ? 42 : null,
  })]]);
  const profile = withProfile
    ? { id: 42, nama: 'Warga Contoh', phone: '628111000000' }
    : null;
  const calls = {};
  const prisma = {
    deathReport: {
      async findMany(args) {
        calls.findMany = args;
        return [...rows.values()];
      },
      async count(args) {
        calls.count = args;
        return rows.size;
      },
      async create({ data }) {
        calls.create = data;
        const row = makeReport({
          ...data,
          submittedAt: new Date('2026-11-27T00:00:00.000Z'),
        });
        rows.set(row.registrationNumber, row);
        return row;
      },
      async findUnique({ where, select }) {
        const row = rows.get(where.registrationNumber);
        if (!row) return null;
        if (select && select.reporterProfile) {
          calls.relationSelect = select;
          return {
            id: row.id,
            reporterProfile: row.reporterProfileId === 42
              ? { nama: profile.nama, phone: profile.phone }
              : null,
          };
        }
        if (select) return { id: row.id };
        return row;
      },
      async update({ where, data }) {
        calls.update = { where, data };
        const current = [...rows.values()].find((row) => row.id === where.id);
        if (!current) {
          const error = new Error('Record not found');
          error.code = 'P2025';
          throw error;
        }
        const updated = { ...current, ...data };
        rows.set(updated.registrationNumber, updated);
        return updated;
      },
      async deleteMany({ where }) {
        const deleted = rows.delete(where.registrationNumber);
        return { count: Number(deleted) };
      },
    },
    wargaProfile: {
      async findUnique(args) {
        calls.profileLookup = args;
        return profile;
      },
    },
  };

  const app = express();
  app.use(express.json());
  app.use('/api/v1/reports', createReportsV1Router({
    prisma,
    encryptValue: (value, context) => `encrypted:${context}:${value}`,
    decryptValue: (_value, context) => `decrypted:${context}`,
  }));
  app.use('/api/v1', (req, res) => sendProblem(res, req, {
    status: 404,
    title: 'Not Found',
    detail: 'The requested API resource was not found.',
  }));
  app.use(problemErrorHandler);

  return { app, calls, rows };
}

async function withServer(fixture, callback) {
  const server = await new Promise((resolve) => {
    const listeningServer = fixture.app.listen(0, '127.0.0.1', () => {
      resolve(listeningServer);
    });
  });
  const address = server.address();
  try {
    await callback(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

function validCreateBody() {
  return {
    reporterName: 'Warga Contoh',
    reporterContact: 'contoh@example.test',
    authMethod: 'email',
    relation: 'Anak',
    deceasedName: 'Almarhum Contoh',
    deceasedNik: '3201010101010002',
    gender: 'Laki-laki',
    dateOfDeath: '2026-11-26',
    timeOfDeath: '10:00',
    placeOfDeath: 'Rumah',
    causeOfDeath: 'Sebab sintetis',
    address: 'Jalan Contoh',
    rt: '01',
    rw: '02',
    kelurahan: 'Kelurahan Contoh',
    kecamatan: 'Kecamatan Contoh',
    city: 'Kota Contoh',
    assignedRTRW: makeReport().assignedRTRW,
    documentNames: makeReport().documentNames,
    consent: true,
  };
}

async function readProblem(response) {
  assert.match(response.headers.get('content-type'), /^application\/problem\+json/);
  const body = await response.json();
  assert.equal(body.status, response.status);
  assert.ok(body.type);
  assert.ok(body.title);
  assert.ok(body.instance);
  return body;
}

test('GET koleksi memvalidasi dan menerapkan paginasi serta filter', async () => {
  const fixture = makeFixture();
  await withServer(fixture, async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/api/v1/reports?page=2&limit=10&status=AWAITING_RTRW_APPROVAL`
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.reports.length, 1);
    assert.deepEqual(body.pagination, { page: 2, limit: 10, total: 1, totalPages: 1 });
    assert.deepEqual(fixture.calls.findMany.skip, 10);
    assert.deepEqual(fixture.calls.findMany.take, 10);
    assert.deepEqual(fixture.calls.findMany.where, { status: 'AWAITING_RTRW_APPROVAL' });
  });
});

test('GET koleksi menolak query yang tidak valid dengan Problem Details', async () => {
  await withServer(makeFixture(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/reports?page=0&limit=51`);
    const body = await readProblem(response);

    assert.equal(response.status, 400);
    assert.equal(body.errors[0].pointer, '/query/page');
    assert.ok(body.errors.some((issue) => issue.pointer === '/query/limit'));
  });
});

test('POST menolak body tidak lengkap dengan Problem Details', async () => {
  await withServer(makeFixture(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ consent: true }),
    });
    const body = await readProblem(response);

    assert.equal(response.status, 422);
    assert.ok(body.errors.some((issue) => issue.pointer === '/body/reporterName'));
  });
});

test('POST membuat laporan dan mengenkripsi NIK sebelum persistensi', async () => {
  const fixture = makeFixture();
  await withServer(fixture, async (baseUrl) => {
    const input = {
      ...validCreateBody(),
      reporterNik: '3201010101010001',
    };
    const response = await fetch(`${baseUrl}/api/v1/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.match(body.report.id, /^SRK-\d{8}-[A-F0-9]{6}$/);
    assert.equal(
      fixture.calls.create.reporterNik,
      'encrypted:DeathReport.reporterNik:3201010101010001'
    );
    assert.equal(
      fixture.calls.create.deceasedNik,
      'encrypted:DeathReport.deceasedNik:3201010101010002'
    );
    assert.equal(body.report.deceased.nik, 'decrypted:DeathReport.deceasedNik');
  });
});

test('GET detail mengembalikan laporan berdasarkan nomor registrasi', async () => {
  await withServer(makeFixture(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/reports/${registrationNumber}`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.report.id, registrationNumber);
  });
});

test('GET detail menolak nomor registrasi terlalu panjang', async () => {
  await withServer(makeFixture(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/reports/${'a'.repeat(101)}`);
    const body = await readProblem(response);

    assert.equal(response.status, 400);
    assert.equal(body.errors[0].pointer, '/path');
  });
});

test('GET detail mengembalikan 404 untuk laporan yang tidak ada', async () => {
  await withServer(makeFixture(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/reports/SRK-TIDAK-ADA`);
    const body = await readProblem(response);

    assert.equal(response.status, 404);
    assert.equal(body.detail, 'The report was not found.');
  });
});

test('PATCH memperbarui status dan catatan', async () => {
  const fixture = makeFixture();
  await withServer(fixture, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/reports/${registrationNumber}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'ED25519_SIGNED', notes: 'Sudah diverifikasi' }),
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.report.status, 'ED25519_SIGNED');
    assert.equal(fixture.calls.update.data.notes, 'Sudah diverifikasi');
  });
});

test('PATCH menolak status yang tidak dikenal', async () => {
  await withServer(makeFixture(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/reports/${registrationNumber}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'UNKNOWN' }),
    });
    const body = await readProblem(response);

    assert.equal(response.status, 422);
    assert.ok(body.errors.some((issue) => issue.pointer === '/body/status'));
  });
});

test('PATCH menerima satu field opsional tanpa mewajibkan status', async () => {
  const fixture = makeFixture();
  await withServer(fixture, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/reports/${registrationNumber}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes: 'Catatan sintetis' }),
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.report.notes, 'Catatan sintetis');
    assert.deepEqual(fixture.calls.update.data, { notes: 'Catatan sintetis' });
  });
});

test('PATCH menolak body kosong karena minimal satu field harus dikirim', async () => {
  await withServer(makeFixture(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/reports/${registrationNumber}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const body = await readProblem(response);

    assert.equal(response.status, 422);
    assert.equal(body.errors[0].pointer, '/body');
  });
});

test('PATCH mengembalikan 404 untuk laporan yang tidak ada', async () => {
  await withServer(makeFixture(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/reports/SRK-TIDAK-ADA`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'ED25519_SIGNED' }),
    });
    const body = await readProblem(response);

    assert.equal(response.status, 404);
    assert.equal(body.detail, 'The report was not found.');
  });
});

test('DELETE menghapus laporan dan mengembalikan 204', async () => {
  const fixture = makeFixture();
  await withServer(fixture, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/reports/${registrationNumber}`, {
      method: 'DELETE',
    });

    assert.equal(response.status, 204);
    assert.equal(fixture.rows.has(registrationNumber), false);
  });
});

test('DELETE mengembalikan 404 untuk laporan yang tidak ada', async () => {
  await withServer(makeFixture(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/reports/SRK-TIDAK-ADA`, {
      method: 'DELETE',
    });
    const body = await readProblem(response);

    assert.equal(response.status, 404);
    assert.equal(body.detail, 'The report was not found.');
  });
});

test('GET relasi mengembalikan profil yang terhubung tanpa field tambahan', async () => {
  const fixture = makeFixture();
  await withServer(fixture, async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/api/v1/reports/${registrationNumber}/reporter-profile`
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body, {
      profile: { nama: 'Warga Contoh', phone: '628111000000' },
    });
    assert.deepEqual(
      fixture.calls.relationSelect.reporterProfile.select,
      { nama: true, phone: true }
    );
  });
});

test('GET relasi mengembalikan 404 saat laporan tidak ditemukan', async () => {
  await withServer(makeFixture(), async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/api/v1/reports/SRK-TIDAK-ADA/reporter-profile`
    );
    const body = await readProblem(response);

    assert.equal(response.status, 404);
    assert.equal(body.detail, 'The report was not found.');
  });
});

test('GET relasi mengembalikan 404 saat profil tidak terhubung', async () => {
  await withServer(makeFixture({ withProfile: false }), async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/api/v1/reports/${registrationNumber}/reporter-profile`
    );
    const body = await readProblem(response);

    assert.equal(response.status, 404);
    assert.equal(body.detail, 'The report has no linked reporter profile.');
  });
});

test('JSON malformed pada API v1 dikembalikan sebagai Problem Details', async () => {
  await withServer(makeFixture(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{',
    });
    const body = await readProblem(response);

    assert.equal(response.status, 400);
    assert.equal(body.detail, 'The request body is not valid JSON.');
  });
});

test('route API v1 yang tidak dikenal mengembalikan Problem Details', async () => {
  await withServer(makeFixture(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/not-a-resource`);
    const body = await readProblem(response);

    assert.equal(response.status, 404);
    assert.equal(body.detail, 'The requested API resource was not found.');
  });
});
