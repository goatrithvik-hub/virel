export interface PendingAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  base64Data: string;
  previewUrl?: string;
}

export interface StoredAttachmentMeta {
  id: string;
  name: string;
  mimeType: string;
  size: number;
}

export interface AttachmentApiItem {
  name: string;
  mimeType: string;
  data: string;
}

export const MAX_ATTACHMENTS_PER_MESSAGE = 3;
export const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024; // 4 MB per file

export const ALLOWED_ATTACHMENT_MIME_TYPES = new Set<string>([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

export const ATTACHMENT_ACCEPT_ATTR =
  'image/png,image/jpeg,image/webp,image/gif,application/pdf';

export function isImageMimeType(mimeType: string): boolean {
  return mimeType.trim().toLowerCase().startsWith('image/');
}

export function stripDataUrlPrefix(raw: string): string {
  const trimmed = raw.trim();
  const commaIdx = trimmed.indexOf(',');
  if (trimmed.startsWith('data:') && commaIdx !== -1) {
    return trimmed.slice(commaIdx + 1).trim();
  }
  return trimmed;
}

export function formatFileSize(bytes: number): string {
  const safe = Math.max(0, Number.isFinite(bytes) ? bytes : 0);
  if (safe < 1024) return `${Math.round(safe)} B`;
  if (safe < 1024 * 1024) return `${Math.round(safe / 1024)} KB`;
  return `${(safe / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateAttachmentFile(
  file: { name: string; type: string; size: number },
  currentCount: number,
): { valid: boolean; error?: string } {
  if (currentCount >= MAX_ATTACHMENTS_PER_MESSAGE) {
    return {
      valid: false,
      error: `You can attach up to ${MAX_ATTACHMENTS_PER_MESSAGE} files per message.`,
    };
  }

  const mime = file.type.trim().toLowerCase();
  if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(mime)) {
    return {
      valid: false,
      error: `"${file.name || 'File'}" is not supported. Use PNG, JPEG, WebP, GIF, or PDF.`,
    };
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      valid: false,
      error: `"${file.name || 'File'}" appears to be empty.`,
    };
  }

  if (file.size > MAX_ATTACHMENT_BYTES) {
    return {
      valid: false,
      error: `"${file.name || 'File'}" is larger than 4 MB. Please pick a smaller file.`,
    };
  }

  return { valid: true };
}

export function toStoredAttachmentMeta(item: PendingAttachment): StoredAttachmentMeta {
  return {
    id: item.id,
    name: item.name,
    mimeType: item.mimeType,
    size: item.size,
  };
}

export function toAttachmentApiPayload(items: PendingAttachment[]): AttachmentApiItem[] {
  return items.map((item) => ({
    name: item.name,
    mimeType: item.mimeType,
    data: stripDataUrlPrefix(item.base64Data),
  }));
}
