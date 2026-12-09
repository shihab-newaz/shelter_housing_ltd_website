import { describe, expect, it } from "vitest";
import { projectDescription } from "./project-seo";

describe("projectDescription", () => {
  it("includes the known facts", () => {
    expect(
      projectDescription({
        title: "Shelter Valencia",
        location: "Bashundhara R/A",
        status: "completed",
        landArea: "12 Katha",
        buildingHeight: "G + 9",
        flatSizes: ["Type-A 1700 sft", "Type-B 2300 sft"],
      }),
    ).toBe(
      "Shelter Valencia is a completed residential project by Shelter Housing Ltd. in Bashundhara R/A. " +
        "Land area: 12 Katha. Building: G + 9. Flat sizes: Type-A 1700 sft, Type-B 2300 sft.",
    );
  });

  it("leaves out placeholders like TBD and empty values", () => {
    expect(
      projectDescription({
        title: "Shelter Safara",
        location: "TBD",
        status: "upcoming",
        landArea: "TBD",
        buildingHeight: null,
        flatSizes: ["TBD", ""],
      }),
    ).toBe("Shelter Safara is an upcoming residential project by Shelter Housing Ltd.");
  });
});
