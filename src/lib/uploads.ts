import "server-only";

import { db } from "@/lib/db";
import { uploads } from "@/lib/db/schema";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const ALLOWED: Record<string, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "application/pdf": ["pdf"],
};

export interface UploadResult {
  url: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export class UploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UploadError";
  }
}

function extensionOf(name: string): string {
  return name.split(".").pop()?.toLowerCase() ?? "";
}

/**
 * Validates and stores an uploaded document.
 *
 * When UPLOAD_SERVICE_URL is configured the file is forwarded to that service
 * (S3/Cloudinary/UploadThing compatible contract: multipart POST, JSON `{url}` in
 * response). Otherwise the bytes are persisted in PostgreSQL and served through
 * the authenticated `/api/files/:id` route, which keeps deployments self-contained
 * on Vercel without extra infrastructure.
 */
export async function saveUpload(
  file: File,
  options: { ownerId?: string | null; purpose?: string },
): Promise<UploadResult> {
  if (!file || typeof file.arrayBuffer !== "function") {
    throw new UploadError("No file received");
  }
  if (file.size === 0) throw new UploadError("The selected file is empty");
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new UploadError("File is larger than the 5 MB limit");
  }

  const mime = file.type || "application/octet-stream";
  const allowedExtensions = ALLOWED[mime];
  if (!allowedExtensions) {
    throw new UploadError("Only JPG, PNG, WEBP images or PDF documents are accepted");
  }
  if (!allowedExtensions.includes(extensionOf(file.name))) {
    throw new UploadError("File extension does not match its reported type");
  }

  const serviceUrl = process.env.UPLOAD_SERVICE_URL;
  const serviceKey = process.env.UPLOAD_SERVICE_KEY;

  if (serviceUrl) {
    const form = new FormData();
    form.append("file", file, file.name);
    form.append("purpose", options.purpose ?? "GENERAL");
    const response = await fetch(serviceUrl, {
      method: "POST",
      headers: serviceKey ? { Authorization: `Bearer ${serviceKey}` } : undefined,
      body: form,
    });
    if (!response.ok) {
      throw new UploadError(`Upload service rejected the file (${response.status})`);
    }
    const data = (await response.json()) as { url?: string };
    if (!data.url) throw new UploadError("Upload service returned no file URL");
    return {
      url: data.url,
      fileName: file.name,
      mimeType: mime,
      sizeBytes: file.size,
    };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const safeName = file.name.replace(/[^\w.\- ]+/g, "_").slice(0, 200);

  const [row] = await db
    .insert(uploads)
    .values({
      ownerId: options.ownerId ?? null,
      fileName: safeName || "upload",
      mimeType: mime,
      sizeBytes: buffer.byteLength,
      purpose: options.purpose ?? "GENERAL",
      data: buffer,
    })
    .returning({ id: uploads.id });

  return {
    url: `/api/files/${row.id}`,
    fileName: safeName,
    mimeType: mime,
    sizeBytes: buffer.byteLength,
  };
}

export function isManagedUploadUrl(url: string | null | undefined): boolean {
  return Boolean(url && url.startsWith("/api/files/"));
}

export function uploadIdFromUrl(url: string): string | null {
  const match = /^\/api\/files\/([0-9a-fA-F-]{36})$/.exec(url);
  return match ? match[1] : null;
}
