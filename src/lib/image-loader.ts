import { isMediaUrl } from "./media";

/**
 * next/image loader. Photos in R2 are resized by the /media route with the
 * Cloudflare Images binding; anything else (bundled files) is served as is.
 *
 * OpenNext's own optimizer can't be used: it fetches relative URLs from the
 * static assets, and /media is a Worker route, not an asset.
 */
export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }): string {
  if (!isMediaUrl(src)) return src;
  return `${src}?w=${width}&q=${quality ?? 75}`;
}
