/** DRF returns either a paginated { results: T[] } or a plain T[] depending on page size.
 *  This helper normalizes both shapes. */
export function unwrap<T>(data: { results: T[] } | T[]): T[] {
  if (Array.isArray(data)) return data;
  return data.results ?? [];
}

/**
 * Format a course identifier as CODE-ID, e.g. "DSA-101"
 * Falls back gracefully if either part is missing.
 */
export function courseId(code?: string | null, id?: number | null): string {
  if (code && id) return `${code}-${id}`;
  if (code) return code;
  if (id) return `#${id}`;
  return "—";
}

/**
 * Full course label: "DSA-101 — Data Structures and Algorithms"
 */
export function courseLabel(code?: string | null, id?: number | null, title?: string | null): string {
  const identifier = courseId(code, id);
  return title ? `${identifier} — ${title}` : identifier;
}
