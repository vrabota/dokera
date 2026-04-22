import { describe, expect, it } from "vitest";

import {
  APPLICATION_ERROR_CODES,
  canCreateFor,
  jobNotOpenError,
} from "./applications.utils";

describe("applications workflow helpers", () => {
  it("canCreateFor returns true only when job status is 'open'", () => {
    expect(canCreateFor({ status: "open" })).toBe(true);
    expect(canCreateFor({ status: "draft" })).toBe(false);
    expect(canCreateFor({ status: "closed" })).toBe(false);
  });

  it("exposes stable error codes", () => {
    expect(APPLICATION_ERROR_CODES.JOB_NOT_OPEN).toBe("JOB_NOT_OPEN");
    expect(APPLICATION_ERROR_CODES.ALREADY_APPLIED).toBe("ALREADY_APPLIED");
  });

  it("jobNotOpenError carries the job status in its data payload", () => {
    const err = jobNotOpenError("closed");
    expect(err.data).toEqual({ code: "JOB_NOT_OPEN", jobStatus: "closed" });
    expect(err.message).toMatch(/closed/i);
  });
});
