import type { MediaStorage } from "@/server/storage";

/** In-memory MediaStorage. Set `failDeletes` to simulate R2 being unavailable for deletes. */
export class FakeStorage implements MediaStorage {
  readonly files = new Map<string, { body: Uint8Array; contentType: string }>();
  readonly deleted: string[] = [];
  failDeletes = false;

  async put(key: string, body: Uint8Array, contentType: string) {
    this.files.set(key, { body, contentType });
  }

  async delete(keys: string[]) {
    if (this.failDeletes) throw new Error("R2 is unavailable");
    for (const key of keys) {
      this.files.delete(key);
      this.deleted.push(key);
    }
  }
}

/** Minimal valid-looking file starts, enough for type sniffing. */
export const SAMPLE_FILES = {
  jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]),
  png: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]),
  webp: new TextEncoder().encode("RIFF\x24\0\0\0WEBPVP8 "),
  pdf: new TextEncoder().encode("%PDF-1.7\n%âãÏÓ\n"),
  gif: new TextEncoder().encode("GIF89a\x01\0\x01\0"),
  html: new TextEncoder().encode("<!doctype html><script>alert(1)</script>"),
};
