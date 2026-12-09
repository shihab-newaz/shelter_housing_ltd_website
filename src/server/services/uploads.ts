import { UPLOAD_RULES, type UploadKind } from "@/lib/upload-rules";
import { ValidationError } from "@/server/errors";
import type { MediaStorage } from "@/server/storage";

export interface UploadedFile {
  bytes: Uint8Array;
}

/**
 * The file's real type, from its first bytes. The browser's Content-Type and
 * the file name are not trusted: anything can be renamed to .jpg.
 */
export function sniffContentType(bytes: Uint8Array): string | null {
  const starts = (...signature: number[]) => signature.every((byte, i) => bytes[i] === byte);
  const ascii = (offset: number, text: string) => [...text].every((char, i) => bytes[offset + i] === char.charCodeAt(0));

  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (ascii(0, "RIFF") && ascii(8, "WEBP")) return "image/webp";
  if (ascii(0, "%PDF-")) return "application/pdf";
  return null;
}

/** Checks size and type. Returns the content type and extension to store it with. */
export function checkUpload(kind: UploadKind, file: UploadedFile): { contentType: string; extension: string } {
  const rule = UPLOAD_RULES[kind];
  const what = kind === "image" ? "photo" : "brochure";

  if (file.bytes.length === 0) throw new ValidationError({ file: `The ${what} is empty.` });
  if (file.bytes.length > rule.maxBytes) {
    throw new ValidationError({ file: `The ${what} is too large. Use ${rule.description}.` });
  }
  const contentType = sniffContentType(file.bytes);
  const extension = contentType ? rule.types[contentType] : undefined;
  if (!extension) throw new ValidationError({ file: `That file type isn't accepted. Use ${rule.description}.` });

  return { contentType, extension };
}

/** A key that has never been used: files are cached forever, so a replacement always gets a new one. */
export function newMediaKey(projectId: string, extension: string): string {
  return `projects/${projectId}/${crypto.randomUUID()}.${extension}`;
}

/** Checks the file and stores it in R2. Returns its new key. */
export async function storeUpload(
  storage: MediaStorage,
  kind: UploadKind,
  projectId: string,
  file: UploadedFile,
): Promise<string> {
  const { contentType, extension } = checkUpload(kind, file);
  const key = newMediaKey(projectId, extension);
  await storage.put(key, file.bytes, contentType);
  return key;
}
