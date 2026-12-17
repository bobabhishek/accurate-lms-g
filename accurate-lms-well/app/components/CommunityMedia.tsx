'use client';

import {
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Loader2,
  Paperclip,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  formatFileSize,
  uploadCommunityFiles,
  type CommunityAttachment,
} from '../lib/community';

export type PreviewTarget =
  | { kind: 'image'; attachment: CommunityAttachment }
  | { kind: 'pdf'; attachment: CommunityAttachment }
  | null;

export function AttachmentGallery({
  attachments,
  onPreview,
  compact = false,
}: {
  attachments: CommunityAttachment[];
  onPreview: (target: PreviewTarget) => void;
  compact?: boolean;
}) {
  if (!attachments || attachments.length === 0) return null;

  const images = attachments.filter((item) => item.kind === 'image');
  const docs = attachments.filter((item) => item.kind !== 'image');

  return (
    <div className="mt-3 space-y-2.5">
      {images.length > 0 && (
        <div
          className={`grid gap-2 ${
            images.length === 1
              ? 'grid-cols-1 max-w-md'
              : images.length === 2
              ? 'grid-cols-2 max-w-lg'
              : 'grid-cols-2 sm:grid-cols-3'
          }`}
        >
          {images.map((img) => (
            <button
              key={img.id}
              type="button"
              onClick={() => onPreview({ kind: 'image', attachment: img })}
              className={`group relative overflow-hidden rounded-xl border border-slate-200/90 bg-[#F5F6F8] text-left transition hover:border-slate-300 ${
                compact
                  ? images.length === 1
                    ? 'max-h-72 w-full'
                    : 'h-36 w-full'
                  : images.length === 1
                  ? 'max-h-96 w-full'
                  : 'h-44 w-full'
              }`}
              aria-label={`Preview image ${img.name}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.url}
                alt={img.name}
                loading="lazy"
                className={`w-full transition-transform duration-200 group-hover:scale-[1.01] ${
                  images.length === 1 ? 'max-h-72 object-contain bg-white' : 'h-full object-cover'
                }`}
              />
              <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/65 via-black/25 to-transparent px-2.5 py-2 text-[10px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                <span className="truncate">{img.name}</span>
                <Eye className="h-3.5 w-3.5 shrink-0" />
              </span>
            </button>
          ))}
        </div>
      )}

      {docs.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {docs.map((doc) => {
            const isPdf = doc.kind === 'pdf';
            return (
              <div
                key={doc.id}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200/90 bg-[#F8F9FA] px-3 py-2.5"
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                    isPdf
                      ? 'border-rose-200 bg-rose-50 text-[#B42318]'
                      : 'border-slate-200 bg-white text-[#4E5563]'
                  }`}
                >
                  {isPdf ? (
                    <FileText className="h-4 w-4" />
                  ) : (
                    <FileSpreadsheet className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-[#14161A]">{doc.name}</p>
                  <p className="font-mono text-[10px] uppercase text-[#687080]">
                    {isPdf ? 'PDF' : 'FILE'} · {formatFileSize(doc.size)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {isPdf && (
                    <button
                      type="button"
                      onClick={() => onPreview({ kind: 'pdf', attachment: doc })}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-[#14161A] hover:border-[#B42318] hover:text-[#B42318]"
                    >
                      Preview
                    </button>
                  )}
                  <a
                    href={`${doc.url}?download=1`}
                    download={doc.name}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#4E5563] hover:text-[#14161A]"
                    aria-label={`Download ${doc.name}`}
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AttachmentComposerBar({
  attachments,
  onChange,
  onError,
  compact = false,
}: {
  attachments: CommunityAttachment[];
  onChange: (next: CommunityAttachment[]) => void;
  onError: (message: string) => void;
  compact?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;
    if (attachments.length + incoming.length > 4) {
      onError('You can attach up to 4 files per message.');
      return;
    }

    setUploading(true);
    try {
      const uploaded = await uploadCommunityFiles(incoming);
      onChange([...attachments, ...uploaded]);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'File upload failed.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,.pdf,.txt,.csv,.docx,.xlsx"
          onChange={(event) => {
            if (event.target.files) void handleFiles(event.target.files);
          }}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading || attachments.length >= 4}
          onClick={() => inputRef.current?.click()}
          className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8F9FA] font-medium text-[#4E5563] transition hover:border-slate-300 hover:bg-white hover:text-[#14161A] disabled:opacity-45 ${
            compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-1.5 text-xs'
          }`}
        >
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#B42318]" />
          ) : (
            <Paperclip className="h-3.5 w-3.5" />
          )}
          <span>{uploading ? 'Uploading...' : 'Attach Image / PDF'}</span>
        </button>
        <span className="text-[10px] text-[#9299A5]">
          Paste screenshots or upload PNG, JPG, PDF, CSV, DOCX, XLSX (max 10 MB · {attachments.length}/4)
        </span>
      </div>

      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="inline-flex max-w-[250px] items-center gap-2 rounded-lg border border-slate-200 bg-[#F5F6F8] px-2 py-1.5 text-[11px]"
            >
              {att.kind === 'image' ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={att.url}
                  alt={att.name}
                  className="h-8 w-8 shrink-0 rounded border border-slate-200 object-cover bg-white"
                />
              ) : (
                <FileText className="h-4 w-4 shrink-0 text-[#B42318]" />
              )}
              <span className="truncate font-medium text-[#14161A]">{att.name}</span>
              <span className="shrink-0 font-mono text-[10px] text-[#687080]">
                {formatFileSize(att.size)}
              </span>
              <button
                type="button"
                onClick={() => onChange(attachments.filter((item) => item.id !== att.id))}
                className="rounded p-0.5 text-[#687080] hover:bg-white hover:text-[#B42318]"
                aria-label={`Remove ${att.name}`}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AttachmentPreviewModal({
  preview,
  onClose,
}: {
  preview: PreviewTarget;
  onClose: () => void;
}) {
  if (!preview) return null;
  const { kind, attachment } = preview;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#14161A]/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${attachment.name}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[#14161A]">{attachment.name}</p>
            <p className="font-mono text-[10px] uppercase text-[#687080]">
              {kind} · {formatFileSize(attachment.size)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <a
              href={attachment.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-[#4E5563] hover:bg-[#F5F6F8]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open
            </a>
            <a
              href={`${attachment.url}?download=1`}
              download={attachment.name}
              className="inline-flex items-center gap-1 rounded-lg bg-[#14161A] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#B42318]"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-[#4E5563] hover:bg-[#F5F6F8]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-[#F5F6F8] p-3">
          {kind === 'image' ? (
            <div className="flex min-h-[300px] items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={attachment.url}
                alt={attachment.name}
                className="max-h-[74vh] w-auto rounded-lg object-contain shadow-sm"
              />
            </div>
          ) : (
            <iframe
              src={attachment.url}
              title={attachment.name}
              className="h-[74vh] w-full rounded-lg border border-slate-200 bg-white"
            />
          )}
        </div>
      </div>
    </div>
  );
}
