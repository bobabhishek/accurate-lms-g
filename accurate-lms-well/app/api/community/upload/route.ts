import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import type { CommunityAttachment, CommunityAttachmentKind } from '../../../lib/community';
import { getServerCommunityUser } from '../../../lib/community-auth';
import { cleanCommunityText, makeCommunityId, UPLOADS_DIR } from '../../../lib/community-server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_FILES_PER_REQUEST = 4;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_TYPES = new Map<string, { ext: string; kind: CommunityAttachmentKind }>([
  ['image/png', { ext: 'png', kind: 'image' }],
  ['image/jpeg', { ext: 'jpg', kind: 'image' }],
  ['image/jpg', { ext: 'jpg', kind: 'image' }],
  ['image/webp', { ext: 'webp', kind: 'image' }],
  ['image/gif', { ext: 'gif', kind: 'image' }],
  ['application/pdf', { ext: 'pdf', kind: 'pdf' }],
  ['text/plain', { ext: 'txt', kind: 'file' }],
  ['text/csv', { ext: 'csv', kind: 'file' }],
  ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', { ext: 'docx', kind: 'file' }],
  ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', { ext: 'xlsx', kind: 'file' }],
]);

function inferMimeFromFilename(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  switch (ext) {
    case 'png':
      return 'image/png';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'pdf':
      return 'application/pdf';
    case 'txt':
      return 'text/plain';
    case 'csv':
      return 'text/csv';
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'xlsx':
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    default:
      return '';
  }
}

export async function POST(req: NextRequest) {
  const user = getServerCommunityUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Sign in before uploading files.' }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Invalid upload payload.' }, { status: 400 });
  }

  const rawFiles = formData.getAll('files').filter((entry): entry is File => entry instanceof File);
  if (rawFiles.length === 0) {
    return NextResponse.json({ error: 'Choose at least one file to upload.' }, { status: 400 });
  }
  if (rawFiles.length > MAX_FILES_PER_REQUEST) {
    return NextResponse.json(
      { error: `You can upload up to ${MAX_FILES_PER_REQUEST} files at once.` },
      { status: 400 },
    );
  }

  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const attachments: CommunityAttachment[] = [];

  for (const file of rawFiles) {
    if (file.size <= 0) {
      return NextResponse.json({ error: `File "${file.name}" is empty.` }, { status: 400 });
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: `File "${file.name}" exceeds the 10 MB limit.` },
        { status: 400 },
      );
    }

    const mime = (file.type || inferMimeFromFilename(file.name)).toLowerCase();
    const spec = ALLOWED_MIME_TYPES.get(mime);
    if (!spec) {
      return NextResponse.json(
        {
          error: `Unsupported file type for "${file.name}". Allowed: PNG, JPG, WebP, GIF, PDF, TXT, CSV, DOCX, XLSX.`,
        },
        { status: 400 },
      );
    }

    const fileId = `${makeCommunityId('att')}.${spec.ext}`;
    const safeName = cleanCommunityText(file.name, 140) || `attachment.${spec.ext}`;
    const bytes = Buffer.from(await file.arrayBuffer());
    const dest = path.join(UPLOADS_DIR, fileId);

    await fs.writeFile(dest, bytes);
    await fs.writeFile(
      `${dest}.meta.json`,
      JSON.stringify({
        name: safeName,
        mimeType: mime,
        size: file.size,
        kind: spec.kind,
        uploadedBy: user.id,
        createdAt: new Date().toISOString(),
      }),
      'utf8',
    );

    attachments.push({
      id: fileId,
      name: safeName,
      mimeType: mime,
      size: file.size,
      kind: spec.kind,
      url: `/api/community/files/${encodeURIComponent(fileId)}`,
    });
  }

  return NextResponse.json({ attachments }, { status: 201 });
}
