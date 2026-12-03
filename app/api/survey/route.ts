import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { computeQualityFlag } from '@/lib/scoring';
import { validateSurveySubmission } from '@/lib/surveyPayload';
import { todayUtc } from '@/lib/utils';

/**
 * Anonymous survey submission.
 *
 * Privacy guarantees:
 *  - only campusToken + broad bands + fixed answer codes are accepted; any other
 *    field (name, email, studentId, device, timing...) is rejected
 *  - the request is never logged with IP/User-Agent
 *  - no cookies or sessions are read
 *  - the stored row has no person, session or device reference, and the
 *    timestamp is day precision only
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get('content-length') ?? 0);
  if (contentLength > 20_000) return bad('payload too large', 413);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return bad('invalid json');
  }

  const activeQuestions = await prisma.question.findMany({ where: { active: true }, select: { id: true } });
  const validation = validateSurveySubmission(body, new Set(activeQuestions.map((question) => question.id)));
  if (!validation.ok) return bad(validation.error);

  const submission = validation.data;
  const wave = await prisma.wave.findUnique({
    where: { token: submission.campusToken },
    select: { id: true, collegeId: true, status: true },
  });
  if (!wave) return bad('invalid campus token', 404);
  if (wave.status !== 'OPEN') return bad('this survey is closed', 409);

  await prisma.response.create({
    data: {
      collegeId: wave.collegeId,
      waveId: wave.id,
      ageBand: submission.ageBand,
      yearBand: submission.yearBand,
      streamGroup: submission.streamGroup,
      gender: submission.gender,
      answers: JSON.stringify(submission.answers),
      qualityFlag: computeQualityFlag(submission.answers),
      dateOnly: todayUtc(),
    },
  });

  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

export async function GET() {
  return bad('method not allowed', 405);
}
