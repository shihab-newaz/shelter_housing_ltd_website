/**
 * Creates the first Owner (the superadmin), who then adds everyone else on
 * the Team page. Refuses if an Owner already exists.
 *
 *   npm run admin:create-owner
 *
 * Uses DATABASE_URL from the environment or .env. The password is typed
 * without being shown, and hashed by Postgres; it never appears in a log.
 */
import { createInterface } from "node:readline/promises";
import { getDb } from "@/server/db";
import { ServiceError } from "@/server/errors";
import { createFirstOwner } from "@/server/services/admins";
import { PASSWORD_HINT } from "@/lib/password-rules";

async function ask(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(question);
  rl.close();
  return answer.trim();
}

/** Reads a line without echoing it. */
function askHidden(question: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) return reject(new Error("Run this in an interactive terminal, so the password isn't echoed."));
    process.stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === "\r" || char === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          process.stdout.write("\n");
          return resolve(value);
        }
        if (char === "\u0003") {
          process.stdout.write("\n");
          process.exit(130);
        }
        if (char === "\u007f" || char === "\b") value = value.slice(0, -1);
        else value += char;
      }
    };
    stdin.on("data", onData);
  });
}

console.log("Create the first Owner (superadmin) for the admin panel.\n");
const name = await ask("Name: ");
const email = await ask("Email: ");
console.log(PASSWORD_HINT);
const password = await askHidden("Password: ");
const again = await askHidden("Password again: ");
if (password !== again) {
  console.error("The passwords don't match. Nothing was created.");
  process.exit(1);
}

try {
  const owner = await createFirstOwner({ db: getDb() }, { name, email, password });
  console.log(`\nCreated ${owner.email} as Owner. Sign in at /admin/sign-in.`);
  process.exit(0);
} catch (error) {
  if (error instanceof ServiceError) {
    const details = error.fieldErrors ? Object.values(error.fieldErrors).join(" ") : "";
    console.error(`\nNot created: ${error.message} ${details}`.trim());
    process.exit(1);
  }
  throw error;
}
