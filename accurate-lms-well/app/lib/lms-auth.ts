


import crypto from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import {
  DEMO_ACCOUNTS,
  toPublicAccountUser,
  type AccountRole,
  type PublicAccountUser,
} from './lms-accounts';
import { getSessionSecret, readLmsStore } from './lms-server';

export const AUTH_TOKEN_COOKIE = 'acqe_auth_token';
export const LEGACY_SESSION_COOKIE = 'acqe_session';
export const LEGACY_USER_COOKIE = 'acqe_user';

type TokenPayload = {
  sub: string;
  role: AccountRole;
  iat: number;
  exp: number;
};

function toBase64Url(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function fromBase64Url(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export async function signSessionToken(user: PublicAccountUser): Promise<string> {
  const secret = await getSessionSecret();
  const now = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    sub: user.id,
    role: user.role,
    iat: now,
    exp: now + 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = toBase64Url(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export async function verifySessionToken(token: string | undefined | null): Promise<TokenPayload | null> {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  try {
    const secret = await getSessionSecret();
    const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const payload = JSON.parse(fromBase64Url(encoded)) as Partial<TokenPayload>;
    if (
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      (payload.role !== 'learner' && payload.role !== 'tutor' && payload.role !== 'admin') ||
      typeof payload.exp !== 'number' ||
      payload.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return payload as TokenPayload;
  } catch {
    return null;
  }
}

export async function setAuthCookiesOnResponse(
  res: NextResponse,
  user: PublicAccountUser,
): Promise<void> {
  const token = await signSessionToken(user);
  res.cookies.set(AUTH_TOKEN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  res.cookies.set(LEGACY_SESSION_COOKIE, user.role, {
    httpOnly: false,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  res.cookies.set(
    LEGACY_USER_COOKIE,
    JSON.stringify({
      id: user.id,
      name: user.name,
      avatar: user.avatar,
      role: user.role,
      title: user.title,
    }),
    {
      httpOnly: false,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    },
  );
}

export function clearAuthCookiesOnResponse(res: NextResponse): void {
  res.cookies.set(AUTH_TOKEN_COOKIE, '', { path: '/', maxAge: 0, sameSite: 'lax' });
  res.cookies.set(LEGACY_SESSION_COOKIE, '', { path: '/', maxAge: 0, sameSite: 'lax' });
  res.cookies.set(LEGACY_USER_COOKIE, '', { path: '/', maxAge: 0, sameSite: 'lax' });
}

export async function getServerSessionUser(req: NextRequest): Promise<PublicAccountUser | null> {
  const token = req.cookies.get(AUTH_TOKEN_COOKIE)?.value;
  const verified = await verifySessionToken(token);
  if (!verified) return null;

  const store = await readLmsStore();
  const demoMatch = DEMO_ACCOUNTS.find((a) => a.id === verified.sub);
  const regMatch = store.registeredUsers.find((a) => a.id === verified.sub);
  const matched = demoMatch ?? regMatch;
  if (!matched) return null;

  const publicUser = toPublicAccountUser(matched);
  if (publicUser.role === 'tutor') {
    const tutorProfile = store.tutors.find((t) => t.id === publicUser.id);
    if (tutorProfile) {
      publicUser.assignedCourseIds = tutorProfile.assignedCourseIds;
    }
  } else if (publicUser.role === 'learner') {
    const studentRec = store.students.find(
      (s) => s.id === publicUser.studentId || s.id === publicUser.id,
    );
    if (studentRec) {
      publicUser.enrolledCourseIds = studentRec.enrolledCourses;
    }
  }
  return publicUser;
}
