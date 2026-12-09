/**
 * The only widths and quality `next/image` asks for. The /media route resizes
 * to these and refuses anything else, so nobody can run up Cloudflare Images
 * transformations (5,000 unique a month are free) with made-up sizes.
 */
export const DEVICE_SIZES = [640, 750, 828, 1080, 1200, 1920, 2048, 3840];
export const IMAGE_SIZES = [32, 48, 64, 96, 128, 256, 384];
export const IMAGE_WIDTHS: readonly number[] = [...IMAGE_SIZES, ...DEVICE_SIZES];
export const IMAGE_QUALITY = 75;
