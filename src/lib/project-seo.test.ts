import { describe, expect, it } from "vitest";
import { projectDescription, projectJsonLd } from "./project-seo";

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

describe("projectJsonLd", () => {
  const base = {
    slug: "shelter-valencia",
    title: "Shelter Valencia",
    location: "Bashundhara R/A",
    status: "completed",
    landArea: null,
    buildingHeight: null,
    flatSizes: [],
    fullAddress: null,
    units: 24,
  };

  it("describes the building with absolute URLs and a breadcrumb", () => {
    const data = projectJsonLd(base, ["/media/projects/a.webp"]);
    const [complex, crumbs] = data["@graph"];

    expect(complex["@type"]).toBe("ApartmentComplex");
    expect(complex.url).toBe("https://www.shelterhousinglimited.com/projects/shelter-valencia");
    expect(complex.image).toEqual(["https://www.shelterhousinglimited.com/media/projects/a.webp"]);
    expect(complex.numberOfAccommodationUnits).toBe(24);
    expect(crumbs.itemListElement).toHaveLength(2);
  });

  it("leaves out unknown values instead of publishing placeholders", () => {
    const [complex] = projectJsonLd({ ...base, location: "TBD", units: null }, [])["@graph"];

    expect(complex).not.toHaveProperty("image");
    expect(complex).not.toHaveProperty("numberOfAccommodationUnits");
    expect(complex.address).not.toHaveProperty("addressLocality");
  });
});
