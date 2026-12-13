import { describe, expect, it } from "vitest";
import { formatProjectBrief } from "./briefExport.js";

describe("downloadable brief formatting", () => {
  it("exports the editable brief and checklist without private analysis context", () => {
    const markdown = formatProjectBrief({
      title: "Fixture learning platform",
      brief: {
        projectName: "Fixture learning platform",
        client: "Fixture client",
        objective: "Teach online.",
        audience: "Students",
        scope: "Watch courses\nUpload lessons",
        experience: "",
        timeline: "",
        openItems: "Course access",
      },
      deliverables: [
        { id: "fixture-1", text: "Course viewer", checked: true },
      ],
      reviewStatus: "confirmed",
      requestText: "Do not include this private request.",
      analysis: { extracted_requirements: ["private evidence"] },
    });

    expect(markdown).toContain("# Fixture learning platform");
    expect(markdown).toContain("Status: Confirmed");
    expect(markdown).toContain("- Watch courses");
    expect(markdown).toContain("- [x] Course viewer");
    expect(markdown).not.toContain("private request");
    expect(markdown).not.toContain("private evidence");
  });
});
