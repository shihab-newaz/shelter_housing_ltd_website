/**
 * One-off seed: copies the hardcoded projects and testimonials into the
 * database and the project images/brochures into R2. Safe to re-run.
 *
 *   npm run db:seed            # R2: local emulation (.wrangler/state), DB: DATABASE_URL
 *   npm run db:seed -- --remote  # R2: the real bucket (needs `wrangler login`)
 */
import { spawnSync } from "node:child_process";
import { getDb } from "@/server/db";
import { seedProjects } from "@/server/seed/projects";
import { projects } from "@/constants/projects";
import { testimonials } from "@/constants/testimonials";
import { seedTestimonials } from "@/server/services/testimonials";

const remote = process.argv.includes("--remote");
const bucket = process.env.R2_BUCKET || "shelter-media";

async function upload(key: string, filePath: string, contentType: string) {
  const result = spawnSync(
    "npx",
    [
      "wrangler",
      "r2",
      "object",
      "put",
      `${bucket}/${key}`,
      `--file=${filePath}`,
      `--content-type=${contentType}`,
      remote ? "--remote" : "--local",
    ],
    { stdio: ["ignore", "ignore", "inherit"], shell: process.platform === "win32" },
  );
  if (result.status !== 0) throw new Error(`Upload failed for ${key}`);
  console.log(`  uploaded ${key}`);
}

const seeded = await seedProjects({ db: getDb(), upload }, projects);
console.log(`Seeded ${seeded.length} projects (R2: ${remote ? "remote" : "local"} bucket "${bucket}").`);

const addedTestimonials = await seedTestimonials({ db: getDb() }, testimonials);
console.log(`Seeded ${addedTestimonials} new testimonials (existing ones are left as they are).`);
