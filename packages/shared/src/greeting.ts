export const GREETING_MAX_LENGTH = 200;

/** A greeting is a non-blank text of at most GREETING_MAX_LENGTH characters. */
export function isValidGreeting(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= GREETING_MAX_LENGTH;
}
