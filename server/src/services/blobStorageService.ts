import { put, get, del } from '@vercel/blob';

/**
 * Checks whether Vercel Blob credentials are available in the current runtime.
 */
export function isBlobStorageConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.VERCEL_OIDC_TOKEN);
}

function sanitizeFileName(name: string): string {
  return (name || 'document')
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120) || 'document';
}

function parseDataUrlOrBase64(input: string, fallbackMime: string): { buffer: Buffer; contentType: string } {
  const match = input.match(/^data:([^;]+);base64,([\s\S]+)$/);
  if (match) {
    return {
      contentType: match[1] || fallbackMime || 'application/octet-stream',
      buffer: Buffer.from(match[2], 'base64')
    };
  }
  return {
    contentType: fallbackMime || 'application/octet-stream',
    buffer: Buffer.from(input, 'base64')
  };
}

/**
 * Uploads a base64 / Data URL document payload into the private Vercel Blob store.
 */
export async function uploadDataUrlToBlob(
  userId: number,
  originalFileName: string,
  fileType: string,
  dataUrlOrBase64: string
): Promise<string> {
  const { buffer, contentType } = parseDataUrlOrBase64(dataUrlOrBase64, fileType);
  const safeName = sanitizeFileName(originalFileName);
  const pathname = `vault/user-${userId}/${Date.now()}-${safeName}`;

  const result = await put(pathname, buffer, {
    access: 'private',
    contentType,
    addRandomSuffix: true
  });

  return result.url;
}

/**
 * Streams a private Vercel Blob object back as a base64 Data URL for preview/download.
 */
export async function fetchBlobAsDataUrl(blobUrl: string, fallbackMimeType: string): Promise<string | null> {
  const res = await get(blobUrl, { access: 'private' });
  if (!res || res.statusCode !== 200 || !res.stream) {
    return null;
  }

  const reader = res.stream.getReader();
  const chunks: Buffer[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(Buffer.from(value));
  }

  const combined = Buffer.concat(chunks);
  const mime = res.blob.contentType || fallbackMimeType || 'application/octet-stream';
  return `data:${mime};base64,${combined.toString('base64')}`;
}

/**
 * Deletes an object from Vercel Blob, ignoring already-missing blobs cleanly.
 */
export async function deleteBlobIfExists(blobUrl?: string | null): Promise<void> {
  if (!blobUrl || !blobUrl.startsWith('http') || !isBlobStorageConfigured()) return;
  try {
    await del(blobUrl);
  } catch (err: any) {
    console.warn('Vercel Blob cleanup notice:', err?.message || err);
  }
}
