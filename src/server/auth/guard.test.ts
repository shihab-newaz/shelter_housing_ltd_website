import { describe, expect, it, vi } from "vitest";
import { ForbiddenError, withAdmin, type AdminSession } from "./guard";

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
});
