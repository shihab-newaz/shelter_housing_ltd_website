/** What the admin may upload. Shared by the server's checks and the form's file pickers. */
export type UploadKind = "image" | "brochure";

export interface UploadRule {
  /** Accepted content types, mapped to the file extension used in the R2 key. */
  types: Record<string, string>;
  maxBytes: number;
  /** Shown next to the file picker and in errors. */
  description: string;
}

const MB = 1024 * 1024;

export const UPLOAD_RULES: Record<UploadKind, UploadRule> = {
  image: {
    types: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" },
    maxBytes: 10 * MB,
    description: "JPEG, PNG or WebP, up to 10 MB",
  },
  brochure: {
    types: { "application/pdf": "pdf" },
    maxBytes: 20 * MB,
    description: "PDF, up to 20 MB",
  },
};

/** For `<input type="file" accept>`. */
export function acceptFor(kind: UploadKind): string {
  return Object.keys(UPLOAD_RULES[kind].types).join(",");
}
