import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { toDeathReport } from '@/lib/api/death-report';
import prisma from '../../../../../backend/src/config/prisma';
import {
  createProblemDetails,
  validationErrors,
} from '../../../../../backend/src/http/problem-details';

export const runtime = 'nodejs';

const reportStatuses = [
  'DRAFT_ENCRYPTED',
  'AWAITING_RTRW_APPROVAL',
  'ED25519_SIGNED',
  'PROCESSING_DUKCAPIL',
  'CERTIFICATE_ISSUED',
] as const;

const registrationNumberSchema = z.string().trim().min(1).max(100);

const updateReportSchema = z.object({
  status: z.enum(reportStatuses).optional(),
  rtRwSignature: z.record(z.string(), z.json()).optional(),
  dukcapilIssuance: z.record(z.string(), z.json()).optional(),
  notes: z.string().trim().max(1000).optional(),
}).strict().refine((data) => Object.keys(data).length > 0, {
  message: 'Minimal satu field perubahan harus dikirim.',
});

type RouteContext = {
  params: Promise<{ registrationNumber: string }>;
};

function problemResponse(
  request: Request,
  status: number,
  title: string,
  detail: string,
  errors?: Array<{ pointer: string; detail: string }>
) {
  const url = new URL(request.url);
  return Response.json(
    createProblemDetails({
      status,
      title,
      detail,
      instance: `${url.pathname}${url.search}`,
      errors,
    }),
    {
      status,
      headers: { 'Content-Type': 'application/problem+json' },
    }
  );
}

function isPrismaError(error: unknown, code: string): boolean {
  return Boolean(
    error &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === code
  );
}

export async function GET(request: Request, { params }: RouteContext) {
  const { registrationNumber } = await params;
  const id = registrationNumberSchema.safeParse(registrationNumber);
  if (!id.success) {
    return problemResponse(
      request,
      400,
      'Bad Request',
      'The registration number is invalid.',
      validationErrors(id.error, 'path')
    );
  }

  try {
    const row = await prisma.deathReport.findUnique({
      where: { registrationNumber: id.data },
    });
    if (!row) {
      return problemResponse(
        request,
        404,
        'Not Found',
        'The report was not found.'
      );
    }
    return Response.json({ report: toDeathReport(row) });
  } catch (error) {
    console.error('Failed to load death report from Next.js API:', error);
    return problemResponse(
      request,
      500,
      'Internal Server Error',
      'The report could not be loaded.'
    );
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const { registrationNumber } = await params;
  const id = registrationNumberSchema.safeParse(registrationNumber);
  if (!id.success) {
    return problemResponse(
      request,
      400,
      'Bad Request',
      'The registration number is invalid.',
      validationErrors(id.error, 'path')
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return problemResponse(
      request,
      400,
      'Bad Request',
      'The request body is not valid JSON.'
    );
  }

  const input = updateReportSchema.safeParse(body);
  if (!input.success) {
    return problemResponse(
      request,
      422,
      'Unprocessable Content',
      'The request body contains invalid report data.',
      validationErrors(input.error, 'body')
    );
  }

  try {
    const row = await prisma.deathReport.update({
      where: { registrationNumber: id.data },
      data: input.data,
    });
    revalidateTag('DeathReport', 'max');
    return Response.json({ report: toDeathReport(row) });
  } catch (error) {
    if (isPrismaError(error, 'P2025')) {
      return problemResponse(
        request,
        404,
        'Not Found',
        'The report was not found.'
      );
    }
    console.error('Failed to update death report from Next.js API:', error);
    return problemResponse(
      request,
      500,
      'Internal Server Error',
      'The report could not be updated.'
    );
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const { registrationNumber } = await params;
  const id = registrationNumberSchema.safeParse(registrationNumber);
  if (!id.success) {
    return problemResponse(
      request,
      400,
      'Bad Request',
      'The registration number is invalid.',
      validationErrors(id.error, 'path')
    );
  }

  try {
    await prisma.deathReport.delete({
      where: { registrationNumber: id.data },
    });
    revalidateTag('DeathReport', 'max');
    return new Response(null, { status: 204 });
  } catch (error) {
    if (isPrismaError(error, 'P2025')) {
      return problemResponse(
        request,
        404,
        'Not Found',
        'The report was not found.'
      );
    }
    if (isPrismaError(error, 'P2003')) {
      return problemResponse(
        request,
        409,
        'Conflict',
        'The report cannot be deleted while related records reference it.'
      );
    }
    console.error('Failed to delete death report from Next.js API:', error);
    return problemResponse(
      request,
      500,
      'Internal Server Error',
      'The report could not be deleted.'
    );
  }
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: { Allow: 'GET, HEAD, PATCH, DELETE, OPTIONS' },
  });
}
