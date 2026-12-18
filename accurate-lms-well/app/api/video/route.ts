import https from 'node:https';
import type { IncomingMessage } from 'node:http';
import { NextRequest, NextResponse } from 'next/server';
import { getServerSessionUser } from '../../lib/lms-auth';
import { catalogCourses } from '../../lib/data';
import { canAccess } from '../../lib/courses-access';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const CONNECT_TIMEOUT_MS = 15_000;
const MAX_RANGE_CHUNK_BYTES = 3 * 1024 * 1024; // 3 MiB keeps responses safely under Vercel's 4.5 MB payload limit & prevents function timeouts
const NULL_BODY_STATUSES = new Set([204, 205, 304]);
const RETRYABLE_CODES = new Set([
  'ETIMEDOUT',
  'UND_ERR_CONNECT_TIMEOUT',
  'ECONNRESET',
  'EPIPE',
  'EAI_AGAIN',
  'ENETUNREACH',
  'EHOSTUNREACH',
]);

export async function GET(req: NextRequest) {
  return handleVideoProxy(req, 'GET');
}

export async function HEAD(req: NextRequest) {
  return handleVideoProxy(req, 'HEAD');
}

function openUpstreamStream(
  targetUrl: URL,
  method: 'GET' | 'HEAD',
  headers: Record<string, string>,
  signal: AbortSignal,
  family?: 4 | 6
): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
      return;
    }

    let settled = false;

    const upstreamReq = https.request(
      targetUrl,
      {
        method,
        headers,
        family,
      },
      (res) => {
        if (settled) {
          res.destroy();
          return;
        }
        settled = true;
        signal.removeEventListener('abort', onAbort);
        upstreamReq.setTimeout(0);
        resolve(res);
      }
    );

    const onAbort = () => {
      if (!settled) {
        settled = true;
        upstreamReq.destroy();
        reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
      }
    };

    signal.addEventListener('abort', onAbort, { once: true });

    upstreamReq.setTimeout(CONNECT_TIMEOUT_MS, () => {
      upstreamReq.destroy(
        Object.assign(new Error(`Connect timeout (${CONNECT_TIMEOUT_MS}ms)`), {
          code: 'ETIMEDOUT',
        })
      );
    });

    upstreamReq.on('error', (err) => {
      if (!settled) {
        settled = true;
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    });

    upstreamReq.end();
  });
}

async function fetchUpstreamWithRetry(
  targetUrl: URL,
  method: 'GET' | 'HEAD',
  headers: Record<string, string>,
  signal: AbortSignal
): Promise<IncomingMessage> {
  const attempts: Array<4 | undefined> = [4, undefined];
  let lastError: unknown;

  for (let i = 0; i < attempts.length; i++) {
    try {
      return await openUpstreamStream(targetUrl, method, headers, signal, attempts[i]);
    } catch (err: unknown) {
      lastError = err;
      const e = err as { name?: string; code?: string };
      if (e?.name === 'AbortError' || signal.aborted) {
        throw err;
      }
      const isRetryable = e?.code ? RETRYABLE_CODES.has(e.code) : true;
      if (!isRetryable || i === attempts.length - 1) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 150));
    }
  }

  throw lastError;
}

function nodeStreamToWeb(upstreamRes: IncomingMessage, signal: AbortSignal): ReadableStream<Uint8Array> {
  let closed = false;
  let cleanup = () => {};

  return new ReadableStream<Uint8Array>({
    start(controller) {
      const onAbort = () => {
        if (!closed) {
          closed = true;
          cleanup();
          upstreamRes.destroy();
          try {
            controller.close();
          } catch {}
        }
      };

      cleanup = () => {
        signal.removeEventListener('abort', onAbort);
      };

      if (signal.aborted) {
        onAbort();
        return;
      }

      signal.addEventListener('abort', onAbort, { once: true });

      upstreamRes.on('data', (chunk: Buffer) => {
        if (closed) return;
        try {
          controller.enqueue(new Uint8Array(chunk));
          if (controller.desiredSize !== null && controller.desiredSize <= 0) {
            upstreamRes.pause();
          }
        } catch {
          closed = true;
          cleanup();
          upstreamRes.destroy();
        }
      });

      upstreamRes.on('end', () => {
        if (!closed) {
          closed = true;
          cleanup();
          try {
            controller.close();
          } catch {}
        }
      });

      upstreamRes.on('close', () => {
        if (!closed) {
          closed = true;
          cleanup();
          if (!upstreamRes.complete) {
            try {
              controller.error(new Error('Upstream video stream closed prematurely'));
            } catch {}
          } else {
            try {
              controller.close();
            } catch {}
          }
        }
      });

      upstreamRes.on('error', (err) => {
        if (!closed) {
          closed = true;
          cleanup();
          try {
            controller.error(err);
          } catch {}
        }
      });
    },
    pull() {
      if (!closed) {
        upstreamRes.resume();
      }
    },
    cancel() {
      closed = true;
      cleanup();
      upstreamRes.destroy();
    },
  });
}

function clampRangeHeader(rangeHeader: string): string {
  const match = rangeHeader.trim().match(/^bytes=(\d+)-(\d*)$/i);
  if (!match) return rangeHeader;

  const start = Number(match[1]);
  if (!Number.isSafeInteger(start) || start < 0) return rangeHeader;

  const maxEnd = start + MAX_RANGE_CHUNK_BYTES - 1;
  if (!match[2]) {
    return `bytes=${start}-${maxEnd}`;
  }

  const requestedEnd = Number(match[2]);
  if (!Number.isSafeInteger(requestedEnd) || requestedEnd < start) return rangeHeader;

  return `bytes=${start}-${Math.min(requestedEnd, maxEnd)}`;
}

async function handleVideoProxy(req: NextRequest, method: 'GET' | 'HEAD') {
  const sessionUser = await getServerSessionUser(req);
  if (!sessionUser) {
    return new NextResponse('Unauthorized: Sign in as a Student, Tutor, or Admin to stream course videos', {
      status: 401,
    });
  }

  const urlParam = req.nextUrl.searchParams.get('url');

  if (!urlParam) {
    return new NextResponse('Missing "url" query parameter', { status: 400 });
  }

  let targetUrl: URL;
  try {
    targetUrl = new URL(urlParam);
  } catch {
    return new NextResponse('Invalid URL parameter', { status: 400 });
  }

  // Security: Only allow proxying from the exact trusted Azure Blob Storage host
  if (targetUrl.protocol !== 'https:' || targetUrl.hostname !== 'accuratelmsstorage.blob.core.windows.net') {
    return new NextResponse('Forbidden: Only trusted Accurate LMS Azure Blob Storage URLs are supported', {
      status: 403,
    });
  }

  const resource = catalogCourses.flatMap((course) => course.lessons.map((lesson) => ({ course, lesson })))
    .find(({ lesson }) => [lesson.videoUrl, ...Object.values(lesson.videoUrls ?? {})].some((source) => source && new URL(source).href === targetUrl.href));
  if (!resource) return new NextResponse('Forbidden: Unknown course video.', { status: 403 });
  const courseUser: Parameters<typeof canAccess>[0] = {
    userId: sessionUser.studentId ?? sessionUser.id,
    role: sessionUser.role === 'admin' ? 'manager' : 'learner',
    isAdmin: sessionUser.role === 'admin',
  };
  const isAssignedTutor = sessionUser.role === 'tutor' && sessionUser.assignedCourseIds?.includes(resource.course.id);
  if (!isAssignedTutor && !await canAccess(courseUser, resource.course, resource.lesson)) {
    return new NextResponse('Course purchase or approved exemption required.', { status: 403 });
  }

  // Forward Range & caching headers from the client
  const fetchHeaders: Record<string, string> = {
    // Azure Blob Storage requires modern API version to return Accept-Ranges: bytes and support seeking
    'x-ms-version': '2020-10-02',
    'User-Agent': req.headers.get('user-agent') || 'AccurateAcademy/1.0',
  };

  for (const key of ['range', 'if-range', 'if-none-match', 'if-modified-since'] as const) {
    const value = req.headers.get(key);
    if (value) {
      fetchHeaders[key] = key === 'range' && method === 'GET' ? clampRangeHeader(value) : value;
    }
  }

  try {
    const upstreamRes = await fetchUpstreamWithRetry(targetUrl, method, fetchHeaders, req.signal);
    const responseHeaders = new Headers();
    const status = upstreamRes.statusCode || 200;

    // Critical: Tell the browser that byte-range seeking is supported
    responseHeaders.set('Accept-Ranges', 'bytes');

    const getHeader = (name: string) => {
      const val = upstreamRes.headers[name];
      return Array.isArray(val) ? val[0] : val;
    };

    if (!NULL_BODY_STATUSES.has(status)) {
      responseHeaders.set('Content-Type', getHeader('content-type') || 'video/mp4');
    }

    const headerKeys = NULL_BODY_STATUSES.has(status)
      ? (['last-modified', 'etag'] as const)
      : (['content-range', 'content-length', 'last-modified', 'etag'] as const);

    for (const key of headerKeys) {
      const value = getHeader(key);
      if (value) {
        const canonical = key === 'etag' ? 'ETag' : key.replace(/\b\w/g, (c) => c.toUpperCase());
        responseHeaders.set(canonical, value);
      }
    }

    // Browser-local caching only: prevent shared/Vercel CDNs from caching one byte-range across different Range requests
    responseHeaders.set('Cache-Control', 'private, max-age=3600');
    responseHeaders.set('CDN-Cache-Control', 'no-store');
    responseHeaders.set('Vercel-CDN-Cache-Control', 'no-store');
    responseHeaders.set('Vary', 'Range');
    responseHeaders.set('Access-Control-Allow-Origin', '*');
    responseHeaders.set(
      'Access-Control-Expose-Headers',
      'Content-Range, Accept-Ranges, Content-Length, Content-Type, ETag, Last-Modified'
    );

    if (method === 'HEAD' || NULL_BODY_STATUSES.has(status)) {
      upstreamRes.resume();
      return new NextResponse(null, { status, headers: responseHeaders });
    }

    const webStream = nodeStreamToWeb(upstreamRes, req.signal);
    return new NextResponse(webStream, { status, headers: responseHeaders });
  } catch (error: unknown) {
    const e = error as { name?: string };
    if (e?.name === 'AbortError' || req.signal.aborted) {
      // Client aborted the request while seeking/scrubbing
      return new NextResponse(null, { status: 499 });
    }
    console.error('[Video Proxy] Failed to stream upstream video:', error);
    return new NextResponse('Upstream video fetch failed', { status: 502 });
  }
}
