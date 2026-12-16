import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { getServerCommunityUser } from '../../../../lib/community-auth';
import { UPLOADS_DIR } from '../../../../lib/community-server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  context: { params: { fileId: string } },
) {
  const user = getServerCommunityUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Sign in to view community attachments.' }, { status: 401 });
  }

  const rawId = decodeURIComponent(context.params.fileId || '');
  if (!/^[a-zA-Z0-9._-]+$/.test(rawId)) {
    return NextResponse.json({ error: 'Invalid file identifier.' }, { status: 400 });
  }

  const target = path.join(UPLOADS_DIR, rawId);
  const metaPath = `${target}.meta.json`;

  let buffer: Buffer;
  let metaRaw = '';
  try {
    [buffer, metaRaw] = await Promise.all([
      fs.readFile(target),
      fs.readFile(metaPath, 'utf8').catch(() => ''),
    ]);
  } catch {
    return NextResponse.json({ error: 'Attachment not found.' }, { status: 404 });
  }

  let mimeType = 'application/octet-stream';
  let fileName = rawId;
  if (metaRaw) {
    try {
      const meta = JSON.parse(metaRaw) as { mimeType?: string; name?: string };
      if (meta.mimeType) mimeType = meta.mimeType;
      if (meta.name) fileName = meta.name;
    } catch {
      // Fallback to defaults.
    }
  }

  const download = req.nextUrl.searchParams.get('download') === '1';
  const dispositionType = download ? 'attachment' : 'inline';
  // HTTP header values must be ByteString (<= 0xFF); macOS screenshots include U+202F.
  const asciiName = fileName.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
  const encodedName = encodeURIComponent(fileName);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': mimeType,
      'Content-Length': String(buffer.byteLength),
      'Content-Disposition': `${dispositionType}; filename="${asciiName}"; filename*=UTF-8''${encodedName}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=3600',
    },
  });
}
