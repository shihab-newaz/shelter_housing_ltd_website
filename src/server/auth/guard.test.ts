import { describe, expect, it, vi } from "vitest";
import { ConflictError, ForbiddenError, ValidationError } from "@/server/errors";
import { withAdmin, type AdminSession } from "./guard";

const admin: AdminSession = { userId: "u1", email: "rahim@example.com", name: "Rahim", image: null, role: "admin" };
const owner: AdminSession = { ...admin, userId: "u2", email: "owner@example.com", role: "owner" };

const request = new Request("http://localhost/api/admin/thing");
const context = { params: Promise.resolve({}) };

describe("withAdmin", () => {
  it("returns 401 without a session and never runs the handler", async () => {
    const handler = vi.fn();
    const route = withAdmin(async () => null, handler);

    const response = await route(request, context);

    expect(response.status).toBe(401);
    expect(handler).not.toHaveBeenCalled();
  });

  it("returns 403 when an Admin calls an Owner-only route", async () => {
    const handler = vi.fn();
    const route = withAdmin(async () => admin, handler, { role: "owner" });

    expect((await route(request, context)).status).toBe(403);
    expect(handler).not.toHaveBeenCalled();
  });

  it("lets an Owner call Admin and Owner routes", async () => {
    const handler = vi.fn(async () => Response.json({ ok: true }));

    expect((await withAdmin(async () => owner, handler)(request, context)).status).toBe(200);
    expect((await withAdmin(async () => owner, handler, { role: "owner" })(request, context)).status).toBe(200);
  });

  it("passes the session to the handler", async () => {
    const route = withAdmin(async () => admin, async (_req, { session }) => Response.json({ email: session.email }));

    expect(await (await route(request, context)).json()).toEqual({ email: "rahim@example.com" });
  });

  it("turns a ForbiddenError from a service into 403", async () => {
    const route = withAdmin(async () => admin, async () => {
      throw new ForbiddenError("Only Owners can delete inquiries.");
    });

    const response = await route(request, context);

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "Only Owners can delete inquiries." });
  });

  it("maps other service errors to their status", async () => {
    const conflict = withAdmin(async () => owner, async () => {
      throw new ConflictError("There must be at least one Owner.");
    });
    const invalid = withAdmin(async () => owner, async () => {
      throw new ValidationError({ email: "Please enter a valid email address" });
    });

    expect((await conflict(request, context)).status).toBe(409);
    const response = await invalid(request, context);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Please fix the highlighted fields.",
      fieldErrors: { email: "Please enter a valid email address" },
    });
  });

  it("rethrows unexpected errors", async () => {
    const route = withAdmin(async () => owner, async () => {
      throw new Error("boom");
    });

    await expect(route(request, context)).rejects.toThrow("boom");
  });
});
