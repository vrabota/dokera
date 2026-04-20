export const REQUIRED_FIELDS = ["title", "specialty", "location"] as const;
export type RequiredField = (typeof REQUIRED_FIELDS)[number];

export type JobPostRequired = Partial<Record<RequiredField, string | null | undefined>>;

function isPresent(value: string | null | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

export function missingRequired(input: JobPostRequired): RequiredField[] {
  return REQUIRED_FIELDS.filter((field) => !isPresent(input[field]));
}

export function canOpen(input: JobPostRequired): boolean {
  return missingRequired(input).length === 0;
}
