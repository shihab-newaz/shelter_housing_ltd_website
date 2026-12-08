import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Serves project images and brochures from the R2 bucket bound as MEDIA.
 * Object keys are never reused (replacements get new keys), so responses
 * can be cached as immutable by browsers and Cloudflare.
 */
export async function GET(request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key } = await params;
  const objectKey = key.map(decodeURIComponent).join("/");
  const { env } = await getCloudflareContext({ async: true });

  const object = await env.MEDIA.get(objectKey, { onlyIf: request.headers });
  if (!object) return new Response("Not found", { status: 404 });

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("cache-control", "public, max-age=31536000, immutable");

  // `onlyIf` matched (If-None-Match etc.): R2 returns metadata without a body.
  if (!("body" in object)) return new Response(null, { status: 304, headers });

  return new Response(object.body, { headers });
}
