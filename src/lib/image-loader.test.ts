import { describe, expect, it } from "vitest";
import imageLoader from "./image-loader";
import { mediaUrl } from "./media";

describe("imageLoader", () => {
  it("asks the /media route for a resized photo", () => {
    expect(imageLoader({ src: mediaUrl("projects/p1/a b.jpg"), width: 640 })).toBe("/media/projects/p1/a%20b.jpg?w=640&q=75");
  });

  it("leaves bundled files alone", () => {
    expect(imageLoader({ src: "/_next/static/media/logo.123.png", width: 640 })).toBe("/_next/static/media/logo.123.png");
  });
});
