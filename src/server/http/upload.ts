import { UPLOAD_RULES, type UploadKind } from "@/lib/upload-rules";
import { ServiceError } from "@/server/errors";
import type { UploadedFile } from "@/server/services/uploads";

/**
 * Reads an upload sent as the raw request body (the browser sends the File
 * itself, not a multipart form). Stops reading once the body passes the size
 * limit, so an oversized upload never fills the Worker's memory.
 */
export async function readUpload(request: Request, kind: UploadKind): Promise<UploadedFile> {
  const { maxBytes, description } = UPLOAD_RULES[kind];
  const tooLarge = () =>
    new ServiceError(`The file is too large. Use ${description}.`, 413, { file: `The file is too large. Use ${description}.` });

  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) throw tooLarge();
  if (!request.body) return { bytes: new Uint8Array() };

  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw tooLarge();
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes };
}
