const { randomUUID } = require('node:crypto');
const { Router } = require('express');
const { z } = require('zod');
const {
  decryptSensitiveValue,
  encryptSensitiveValue,
} = require('../security/sensitive-data');
const { deleteReportByRegistrationNumber } = require('../services/delete-report');
const { sendProblem, validationErrors } = require('../http/problem-details');

const reportStatuses = [
  'DRAFT_ENCRYPTED',
  'AWAITING_RTRW_APPROVAL',
  'ED25519_SIGNED',
  'PROCESSING_DUKCAPIL',
  'CERTIFICATE_ISSUED',
];

function isValidDate(value) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const officerSchema = z.object({
  rt: z.string().trim().min(1).max(10),
  rw: z.string().trim().min(1).max(10),
  kelurahan: z.string().trim().min(1).max(120),
  kecamatan: z.string().trim().min(1).max(120),
  city: z.string().trim().min(1).max(120),
  officerName: z.string().trim().min(1).max(120),
  officerPhone: z.string().trim().max(30),
  officerEmail: z.string().trim().max(254),
  publicKeyEd25519: z.string().max(512),
}).strict();

const createReportSchema = z.object({
  reporterName: z.string().trim().min(1).max(120),
  reporterNik: z
    .string()
    .trim()
    .regex(/^\d{16}$/, 'NIK pelapor harus tepat 16 digit angka.')
    .optional()
    .or(z.literal('')),
  reporterContact: z.string().trim().min(1).max(254),
  authMethod: z.enum(['email', 'whatsapp']),
  relation: z.string().trim().min(1).max(120),
  deceasedName: z.string().trim().min(1).max(120),
  deceasedNik: z.string().trim().regex(/^\d{16}$/, 'NIK almarhum harus tepat 16 digit angka.'),
  gender: z.enum(['Laki-laki', 'Perempuan']),
  dateOfBirth: z.string().trim().max(10).optional().or(z.literal('')),
  dateOfDeath: z.string().refine(isValidDate, 'Tanggal kematian tidak valid.'),
  timeOfDeath: z.string().trim().min(1).max(20),
  placeOfDeath: z.string().trim().min(1).max(160),
  causeOfDeath: z.string().trim().min(1).max(500),
  address: z.string().trim().min(1).max(300),
  rt: z.string().trim().min(1).max(10),
  rw: z.string().trim().min(1).max(10),
  kelurahan: z.string().trim().min(1).max(120),
  kecamatan: z.string().trim().min(1).max(120),
  city: z.string().trim().min(1).max(120),
  assignedRTRW: officerSchema,
  documentNames: z.object({
    ktpDeceasedName: z.string().trim().min(1).max(255),
    kkDeceasedName: z.string().trim().min(1).max(255),
    hospitalLetterName: z.string().trim().min(1).max(255),
  }).strict(),
  consent: z.literal(true),
}).strict().superRefine((data, context) => {
  if (data.dateOfBirth && !isValidDate(data.dateOfBirth)) {
    context.addIssue({
      code: 'custom',
      path: ['dateOfBirth'],
      message: 'Tanggal lahir tidak valid.',
    });
  }

  if (
    data.authMethod === 'email' &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.reporterContact)
  ) {
    context.addIssue({
      code: 'custom',
      path: ['reporterContact'],
      message: 'Email tidak valid.',
    });
  }

  if (data.authMethod === 'whatsapp') {
    const digits = data.reporterContact.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) {
      context.addIssue({
        code: 'custom',
        path: ['reporterContact'],
        message: 'Nomor telepon tidak valid.',
      });
    }
  }
});

const updateReportSchema = z.object({
  status: z.enum(reportStatuses).optional(),
  rtRwSignature: z.record(z.string(), z.unknown()).optional(),
  dukcapilIssuance: z.record(z.string(), z.unknown()).optional(),
  notes: z.string().trim().max(1000).optional(),
}).strict().refine((data) => Object.keys(data).length > 0, {
  message: 'Minimal satu field perubahan harus dikirim.',
});

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(25),
  status: z.enum(reportStatuses).optional(),
}).strict();

const registrationNumberSchema = z.string().trim().min(1).max(100);

function toReport(row, decryptValue) {
  const isEmail = row.authMethod === 'email';
  return {
    id: row.registrationNumber,
    reporter: {
      name: row.reporterName,
      nik: row.reporterNik
        ? decryptValue(row.reporterNik, 'DeathReport.reporterNik')
        : '',
      email: isEmail ? row.reporterContact : '',
      phone: isEmail ? '' : row.reporterContact,
      relation: row.relation,
      authMethod: row.authMethod,
      isVerified: false,
    },
    deceased: {
      fullName: row.deceasedName,
      nik: decryptValue(row.deceasedNik, 'DeathReport.deceasedNik'),
      gender: row.gender,
      dateOfBirth: row.dateOfBirth || '',
      dateOfDeath: row.dateOfDeath,
      timeOfDeath: row.timeOfDeath,
      causeOfDeath: row.causeOfDeath,
      placeOfDeath: row.placeOfDeath,
      address: row.address,
      rt: row.rt,
      rw: row.rw,
      kelurahan: row.kelurahan,
      kecamatan: row.kecamatan,
      city: row.city,
    },
    status: row.status,
    assignedRTRW: row.assignedRTRW,
    submittedAt: row.submittedAt.toISOString(),
    documents: row.documentNames,
    rtRwSignature: row.rtRwSignature || undefined,
    dukcapilIssuance: row.dukcapilIssuance || undefined,
    notes: row.notes || undefined,
  };
}

function isPrismaError(error, code) {
  return Boolean(error && typeof error === 'object' && error.code === code);
}

function createReportsV1Router({
  prisma,
  encryptValue = encryptSensitiveValue,
  decryptValue = decryptSensitiveValue,
}) {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = listQuerySchema.safeParse(req.query);
    if (!query.success) {
      return sendProblem(res, req, {
        status: 400,
        title: 'Bad Request',
        detail: 'One or more query parameters are invalid.',
        errors: validationErrors(query.error, 'query'),
      });
    }

    const { page, limit, status } = query.data;
    const where = status ? { status } : {};
    try {
      const [rows, total] = await Promise.all([
        prisma.deathReport.findMany({
          where,
          orderBy: { submittedAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.deathReport.count({ where }),
      ]);

      return res.json({
        reports: rows.map((row) => toReport(row, decryptValue)),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      });
    } catch (error) {
      console.error('Failed to list death reports:', error);
      return sendProblem(res, req, {
        status: 500,
        title: 'Internal Server Error',
        detail: 'The report collection could not be loaded.',
      });
    }
  });

  router.post('/', async (req, res) => {
    const input = createReportSchema.safeParse(req.body);
    if (!input.success) {
      return sendProblem(res, req, {
        status: 422,
        title: 'Unprocessable Content',
        detail: 'The request body contains invalid report data.',
        errors: validationErrors(input.error, 'body'),
      });
    }

    try {
      const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const id = randomUUID();
      const registrationNumber = `SRK-${dateStamp}-${id.slice(0, 6).toUpperCase()}`;
      const { consent: _consent, ...reportData } = input.data;
      const reporterProfile =
        input.data.authMethod === 'whatsapp'
          ? await prisma.wargaProfile.findUnique({
              where: {
                phone: input.data.reporterContact.replace(/\D/g, ''),
              },
              select: { id: true },
            })
          : null;

      const row = await prisma.deathReport.create({
        data: {
          id,
          registrationNumber,
          ...reportData,
          reporterNik: input.data.reporterNik
            ? encryptValue(input.data.reporterNik, 'DeathReport.reporterNik')
            : null,
          deceasedNik: encryptValue(input.data.deceasedNik, 'DeathReport.deceasedNik'),
          dateOfBirth: input.data.dateOfBirth || null,
          reporterProfileId: reporterProfile ? reporterProfile.id : undefined,
        },
      });
      return res.status(201).json({ report: toReport(row, decryptValue) });
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        return sendProblem(res, req, {
          status: 409,
          title: 'Conflict',
          detail: 'A report with the same unique value already exists.',
        });
      }

      console.error('Failed to create death report:', error);
      return sendProblem(res, req, {
        status: 500,
        title: 'Internal Server Error',
        detail: 'The report could not be created.',
      });
    }
  });

  router.get('/:registrationNumber', async (req, res) => {
    const id = registrationNumberSchema.safeParse(req.params.registrationNumber);
    if (!id.success) {
      return sendProblem(res, req, {
        status: 400,
        title: 'Bad Request',
        detail: 'The registration number is invalid.',
        errors: validationErrors(id.error, 'path'),
      });
    }

    try {
      const row = await prisma.deathReport.findUnique({
        where: { registrationNumber: id.data },
      });
      if (!row) {
        return sendProblem(res, req, {
          status: 404,
          title: 'Not Found',
          detail: 'The report was not found.',
        });
      }
      return res.json({ report: toReport(row, decryptValue) });
    } catch (error) {
      console.error('Failed to load death report:', error);
      return sendProblem(res, req, {
        status: 500,
        title: 'Internal Server Error',
        detail: 'The report could not be loaded.',
      });
    }
  });

  router.patch('/:registrationNumber', async (req, res) => {
    const id = registrationNumberSchema.safeParse(req.params.registrationNumber);
    const input = updateReportSchema.safeParse(req.body);
    if (!id.success) {
      return sendProblem(res, req, {
        status: 400,
        title: 'Bad Request',
        detail: 'The registration number is invalid.',
        errors: validationErrors(id.error, 'path'),
      });
    }
    if (!input.success) {
      return sendProblem(res, req, {
        status: 422,
        title: 'Unprocessable Content',
        detail: 'The request body contains invalid report data.',
        errors: validationErrors(input.error, 'body'),
      });
    }

    try {
      const existing = await prisma.deathReport.findUnique({
        where: { registrationNumber: id.data },
        select: { id: true },
      });
      if (!existing) {
        return sendProblem(res, req, {
          status: 404,
          title: 'Not Found',
          detail: 'The report was not found.',
        });
      }

      const row = await prisma.deathReport.update({
        where: { id: existing.id },
        data: {
          ...(input.data.status !== undefined ? { status: input.data.status } : {}),
          ...(input.data.rtRwSignature
            ? { rtRwSignature: input.data.rtRwSignature }
            : {}),
          ...(input.data.dukcapilIssuance
            ? { dukcapilIssuance: input.data.dukcapilIssuance }
            : {}),
          ...(input.data.notes !== undefined ? { notes: input.data.notes } : {}),
        },
      });
      return res.json({ report: toReport(row, decryptValue) });
    } catch (error) {
      if (isPrismaError(error, 'P2025')) {
        return sendProblem(res, req, {
          status: 404,
          title: 'Not Found',
          detail: 'The report was not found.',
        });
      }

      console.error('Failed to update death report:', error);
      return sendProblem(res, req, {
        status: 500,
        title: 'Internal Server Error',
        detail: 'The report could not be updated.',
      });
    }
  });

  router.delete('/:registrationNumber', async (req, res) => {
    const id = registrationNumberSchema.safeParse(req.params.registrationNumber);
    if (!id.success) {
      return sendProblem(res, req, {
        status: 400,
        title: 'Bad Request',
        detail: 'The registration number is invalid.',
        errors: validationErrors(id.error, 'path'),
      });
    }

    try {
      const deleted = await deleteReportByRegistrationNumber(prisma, id.data);
      if (!deleted) {
        return sendProblem(res, req, {
          status: 404,
          title: 'Not Found',
          detail: 'The report was not found.',
        });
      }
      return res.status(204).end();
    } catch (error) {
      console.error('Failed to delete death report:', error);
      return sendProblem(res, req, {
        status: 500,
        title: 'Internal Server Error',
        detail: 'The report could not be deleted.',
      });
    }
  });

  router.get('/:registrationNumber/reporter-profile', async (req, res) => {
    const id = registrationNumberSchema.safeParse(req.params.registrationNumber);
    if (!id.success) {
      return sendProblem(res, req, {
        status: 400,
        title: 'Bad Request',
        detail: 'The registration number is invalid.',
        errors: validationErrors(id.error, 'path'),
      });
    }

    try {
      const report = await prisma.deathReport.findUnique({
        where: { registrationNumber: id.data },
        select: {
          id: true,
          reporterProfile: {
            select: { nama: true, phone: true },
          },
        },
      });
      if (!report) {
        return sendProblem(res, req, {
          status: 404,
          title: 'Not Found',
          detail: 'The report was not found.',
        });
      }
      if (!report.reporterProfile) {
        return sendProblem(res, req, {
          status: 404,
          title: 'Not Found',
          detail: 'The report has no linked reporter profile.',
        });
      }
      return res.json({ profile: report.reporterProfile });
    } catch (error) {
      console.error('Failed to load death report reporter profile:', error);
      return sendProblem(res, req, {
        status: 500,
        title: 'Internal Server Error',
        detail: 'The reporter profile could not be loaded.',
      });
    }
  });

  return router;
}

module.exports = { createReportsV1Router };
