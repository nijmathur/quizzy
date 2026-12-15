// decodeURIComponent throws on a bad escape such as "%E0%A4%A". A mistyped or hostile
// link should show "no questions found", not a blank page, so fall back to the raw text.
export function safeDecode(value: string | undefined): string {
  if (!value) return '';
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
