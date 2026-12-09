import { describe, expect, it } from "vitest";
import { ValidationError } from "@/server/errors";
import { FakeStorage, SAMPLE_FILES } from "@/server/testing/storage";
import { checkUpload, storeUpload } from "./uploads";

const MB = 1024 * 1024;

function padded(start: Uint8Array, size: number): Uint8Array {
  const bytes = new Uint8Array(size);
  bytes.set(start);
  return bytes;
}

/** The `file` field error checkUpload throws, or null if it accepts the file. */
function fileError(...args: Parameters<typeof checkUpload>): string | null {
  try {
    checkUpload(...args);
    return null;
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error;
    return error.fieldErrors?.file ?? null;
  }
}

describe("checkUpload", () => {
  it.each([
    ["jpeg", "image/jpeg", "jpg"],
    ["png", "image/png", "png"],
    ["webp", "image/webp", "webp"],
  ] as const)("accepts %s photos", (sample, contentType, extension) => {
    expect(checkUpload("image", { bytes: SAMPLE_FILES[sample] })).toEqual({ contentType, extension });
  });

  it("accepts PDF brochures", () => {
    expect(checkUpload("brochure", { bytes: SAMPLE_FILES.pdf })).toEqual({ contentType: "application/pdf", extension: "pdf" });
  });

  it.each([
    ["a GIF as a photo", "image", SAMPLE_FILES.gif],
    ["HTML as a photo", "image", SAMPLE_FILES.html],
    ["a PDF as a photo", "image", SAMPLE_FILES.pdf],
    ["a photo as a brochure", "brochure", SAMPLE_FILES.jpeg],
  ] as const)("rejects %s, judging by the content", (_name, kind, bytes) => {
    expect(fileError(kind, { bytes })).toMatch(/file type isn't accepted/);
  });

  it("accepts photos up to 10 MB and brochures up to 20 MB", () => {
    expect(() => checkUpload("image", { bytes: padded(SAMPLE_FILES.png, 10 * MB) })).not.toThrow();
    expect(() => checkUpload("brochure", { bytes: padded(SAMPLE_FILES.pdf, 20 * MB) })).not.toThrow();
  });

  it("rejects larger files and empty ones", () => {
    expect(fileError("image", { bytes: padded(SAMPLE_FILES.png, 10 * MB + 1) })).toMatch(/too large/);
    expect(fileError("brochure", { bytes: padded(SAMPLE_FILES.pdf, 20 * MB + 1) })).toMatch(/too large/);
    expect(fileError("image", { bytes: new Uint8Array() })).toMatch(/empty/);
  });

});

describe("storeUpload", () => {
  it("stores under a new key in the project's folder, with the detected type", async () => {
    const storage = new FakeStorage();
    const first = await storeUpload(storage, "image", "p1", { bytes: SAMPLE_FILES.webp });
    const second = await storeUpload(storage, "image", "p1", { bytes: SAMPLE_FILES.webp });

    expect(first).toMatch(/^projects\/p1\/[0-9a-f-]{36}\.webp$/);
    expect(second).not.toBe(first);
    expect(storage.files.get(first)?.contentType).toBe("image/webp");
  });

  it("stores nothing when the file is rejected", async () => {
    const storage = new FakeStorage();
    await expect(storeUpload(storage, "brochure", "p1", { bytes: SAMPLE_FILES.html })).rejects.toThrow(ValidationError);
    expect(storage.files.size).toBe(0);
  });
});
