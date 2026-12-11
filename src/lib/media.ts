/**
 * Public URL for an R2 object key. Served by the /media route through the
 * Worker's R2 binding; set NEXT_PUBLIC_MEDIA_BASE_URL to serve from an R2
 * custom domain instead (e.g. https://media.shelterhousinglimited.com).
 */
export function mediaUrl(key: string): string {
  const base = (process.env.NEXT_PUBLIC_MEDIA_BASE_URL || "/media").replace(/\/+$/, "");
  return `${base}/${key.split("/").map(encodeURIComponent).join("/")}`;
}

/** True for URLs made by mediaUrl: files in R2 that the /media route can resize. */
export function isMediaUrl(src: string): boolean {
  const base = (process.env.NEXT_PUBLIC_MEDIA_BASE_URL || "/media").replace(/\/+$/, "");
  return src.startsWith(`${base}/`);
}

const CONTENT_TYPES: Record<string, string> = {
  avif: "image/avif",
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  pdf: "application/pdf",
  png: "image/png",
  svg: "image/svg+xml",
  webp: "image/webp",
};

export function contentTypeFor(fileName: string): string {
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  return CONTENT_TYPES[extension] ?? "application/octet-stream";
}
