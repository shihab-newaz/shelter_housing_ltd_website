import { ServiceError } from "@/server/errors";

/** Reads a JSON body, turning a malformed one into a 400. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ServiceError("Invalid request body.", 400);
  }
}
