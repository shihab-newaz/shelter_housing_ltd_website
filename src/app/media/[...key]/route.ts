import { getCloudflareContext } from "@opennextjs/cloudflare";
import { IMAGE_QUALITY, IMAGE_WIDTHS } from "@/lib/image-sizes";

const IMMUTABLE = "public, max-age=31536000, immutable";
const RESIZABLE = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * Serves project images and brochures from the R2 bucket bound as MEDIA.
 * Object keys are never reused (replacements get new keys), so responses
 * can be cached as immutable by browsers and Cloudflare.
 *
 * `?w=<width>&q=<quality>` (from next/image, see src/lib/image-loader.ts)
 * returns the photo resized with the Cloudflare Images binding, as AVIF or
 * WebP when the browser accepts them.
 */
export async function GET(request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key } = await params;
  const objectKey = key.map(decodeURIComponent).join("/");
  const { env } = await getCloudflareContext({ async: true });
  const search = new URL(request.url).searchParams;

  if (search.has("w")) {
    const width = Number(search.get("w"));
    const quality = Number(search.get("q") ?? IMAGE_QUALITY);
    if (!IMAGE_WIDTHS.includes(width) || quality !== IMAGE_QUALITY) return new Response("Unsupported size", { status: 400 });
    return resized(env, objectKey, width, quality, request.headers.get("accept") ?? "");
  }

  const object = await env.MEDIA.get(objectKey, { onlyIf: request.headers });
  if (!object) return new Response("Not found", { status: 404 });

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("cache-control", IMMUTABLE);

  // `onlyIf` matched (If-None-Match etc.): R2 returns metadata without a body.
  if (!("body" in object)) return new Response(null, { status: 304, headers });

  return new Response(object.body, { headers });
}

async function resized(env: CloudflareEnv, objectKey: string, width: number, quality: number, accept: string) {
  const object = await env.MEDIA.get(objectKey);
  if (!object) return new Response("Not found", { status: 404 });
  const contentType = object.httpMetadata?.contentType ?? "";

  // No Images binding (some local setups) or not a photo: serve the original.
  if (!env.IMAGES || !RESIZABLE.has(contentType)) {
    return new Response(object.body, { headers: { "content-type": contentType, "cache-control": IMMUTABLE } });
  }

  const format = accept.includes("image/avif") ? "image/avif" : accept.includes("image/webp") ? "image/webp" : "image/jpeg";
  try {
    const result = await env.IMAGES.input(object.body)
      .transform({ width, fit: "scale-down" })
      .output({ format, quality });
    const response = result.response();
    const headers = new Headers(response.headers);
    headers.set("cache-control", IMMUTABLE);
    headers.set("vary", "accept");
    return new Response(response.body, { status: response.status, headers });
  } catch (error) {
    console.error(`Could not resize ${objectKey}`, error);
    const original = await env.MEDIA.get(objectKey);
    if (!original) return new Response("Not found", { status: 404 });
    return new Response(original.body, { headers: { "content-type": contentType, "cache-control": "public, max-age=300" } });
  }
}
