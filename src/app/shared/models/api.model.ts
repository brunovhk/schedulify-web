export interface ApiResource<T> {
  readonly data: T;
}

/** Field errors of a `422` response, keyed by attribute name. */
export type ValidationErrors = Readonly<Record<string, readonly string[]>>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export function readValidationErrors(body: unknown): ValidationErrors {
  if (!isRecord(body) || !isRecord(body['errors'])) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(body['errors']).filter((entry): entry is [string, string[]] =>
      isStringArray(entry[1]),
    ),
  );
}
