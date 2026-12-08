import { beforeEach, describe, expect, it } from "vitest";
import type { Database } from "@/server/db";
import { createTestDb } from "@/server/testing/db";
import { listPublishedProjects } from "@/server/services/projects";
import { projects as hardcodedProjects } from "@/constants/projects";
import { ProjectStatus } from "@/types/project";
import { seedProjects, type SeedDeps, type SeedProject } from "./projects";

let db: Database;
let uploads: { key: string; filePath: string; contentType: string }[];
let deps: SeedDeps;

beforeEach(async () => {
  db = await createTestDb();
  uploads = [];
  deps = {
    db,
    upload: async (key, filePath, contentType) => {
      uploads.push({ key, filePath, contentType });
    },
  };
});

const valencia: SeedProject = {
  id: "completed-1",
  title: "Shelter Valencia",
  location: "Bashundhara R/A",
  status: ProjectStatus.COMPLETED,
  imageFile: "src/assets/Projects/Completed/shelter-valencia.webp",
  flatSizes: ["Type-A 1700 sft"],
  details: { elevator: "2 Nos", fullAddress: "Plot 289" },
};

describe("seedProjects", () => {
  it("publishes every hardcoded project in its original order", async () => {
    await seedProjects(deps, hardcodedProjects);

    const published = await listPublishedProjects({ db });

    expect(published.map((p) => p.title)).toEqual(hardcodedProjects.map((p) => p.title));
  });

  it("uploads images and brochures under the project's slug and stores the keys", async () => {
    const allahdad: SeedProject = {
      ...valencia,
      title: "Shelter Allahdad",
      status: ProjectStatus.ONGOING,
      imageFile: "src/assets/Projects/Ongoing/shelter-allahdad.webp",
      brochureFile: "public/brochures/shelter-allahdad-jolshiri.pdf",
    };

    await seedProjects(deps, [allahdad]);
    const [project] = await listPublishedProjects({ db });

    expect(uploads).toEqual([
      {
        key: "projects/shelter-allahdad/shelter-allahdad.webp",
        filePath: "src/assets/Projects/Ongoing/shelter-allahdad.webp",
        contentType: "image/webp",
      },
      {
        key: "projects/shelter-allahdad/shelter-allahdad-jolshiri.pdf",
        filePath: "public/brochures/shelter-allahdad-jolshiri.pdf",
        contentType: "application/pdf",
      },
    ]);
    expect(project.slug).toBe("shelter-allahdad");
    expect(project.images).toEqual([{ key: "projects/shelter-allahdad/shelter-allahdad.webp", alt: "Shelter Allahdad" }]);
    expect(project.brochureKey).toBe("projects/shelter-allahdad/shelter-allahdad-jolshiri.pdf");
  });

  it("maps the old detail fields onto the free-text columns", async () => {
    await seedProjects(deps, [valencia]);
    const [project] = await listPublishedProjects({ db });

    expect(project).toMatchObject({
      location: "Bashundhara R/A",
      status: "completed",
      flatSizes: ["Type-A 1700 sft"],
      elevator: "2 Nos",
      fullAddress: "Plot 289",
      parking: null,
    });
  });

  it("can run twice without creating duplicates", async () => {
    await seedProjects(deps, hardcodedProjects);
    await seedProjects(deps, hardcodedProjects);

    const published = await listPublishedProjects({ db });

    expect(published).toHaveLength(hardcodedProjects.length);
    expect(published.every((p) => p.images.length <= 1)).toBe(true);
  });

  it("leaves projects without photos with no images", async () => {
    await seedProjects(deps, [{ ...valencia, imageFile: undefined }]);
    const [project] = await listPublishedProjects({ db });

    expect(project.images).toEqual([]);
    expect(uploads).toEqual([]);
  });

  it("gives projects with the same title distinct slugs", async () => {
    const seeded = await seedProjects(deps, [valencia, { ...valencia, location: "Gulshan" }]);

    expect(seeded.map((s) => s.slug)).toEqual(["shelter-valencia", "shelter-valencia-2"]);
  });
});
