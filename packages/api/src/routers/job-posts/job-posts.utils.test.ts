import { describe, expect, it } from "vitest";

import { REQUIRED_FIELDS, canOpen, missingRequired } from "./job-posts.utils";

describe("job post workflow rules", () => {
  const complete = {
    title: "Cardiology Hospitalist",
    specialty: "Cardiology",
    location: "Boston, MA",
  };

  it("exposes the required fields", () => {
    expect(REQUIRED_FIELDS).toEqual(["title", "specialty", "location"]);
  });

  it("canOpen returns true when all required fields are present", () => {
    expect(canOpen(complete)).toBe(true);
  });

  it("canOpen returns false when any required field is empty", () => {
    expect(canOpen({ ...complete, title: "" })).toBe(false);
    expect(canOpen({ ...complete, specialty: "   " })).toBe(false);
    expect(canOpen({ ...complete, location: undefined })).toBe(false);
  });

  it("missingRequired lists the missing field names", () => {
    expect(missingRequired({ title: "", specialty: "", location: "X" })).toEqual([
      "title",
      "specialty",
    ]);
    expect(missingRequired(complete)).toEqual([]);
  });
});
