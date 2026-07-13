/**
 * The 36 states of Nigeria plus the Federal Capital Territory (Abuja).
 * This list is the source of truth for a user's location; GPS is only a convenience
 * that pre-selects one of these values.
 */
export const NIGERIAN_STATES = [
  'Abia',
  'Adamawa',
  'Akwa Ibom',
  'Anambra',
  'Bauchi',
  'Bayelsa',
  'Benue',
  'Borno',
  'Cross River',
  'Delta',
  'Ebonyi',
  'Edo',
  'Ekiti',
  'Enugu',
  'FCT (Abuja)',
  'Gombe',
  'Imo',
  'Jigawa',
  'Kaduna',
  'Kano',
  'Katsina',
  'Kebbi',
  'Kogi',
  'Kwara',
  'Lagos',
  'Nasarawa',
  'Niger',
  'Ogun',
  'Ondo',
  'Osun',
  'Oyo',
  'Plateau',
  'Rivers',
  'Sokoto',
  'Taraba',
  'Yobe',
  'Zamfara',
] as const;

export type NigerianState = (typeof NIGERIAN_STATES)[number];

/**
 * Best-effort mapping from a raw GPS reverse-geocode region string to one of our
 * canonical states. Returns null when we can't confidently match (the UI then falls
 * back to a manual picker).
 */
export function matchState(raw?: string | null): NigerianState | null {
  if (!raw) return null;
  const normalized = raw
    .trim()
    .toLowerCase()
    .replace(/\s+state$/i, '')
    .trim();

  if (!normalized) return null;

  // Abuja / FCT special cases
  if (['abuja', 'federal capital territory', 'fct'].includes(normalized)) {
    return 'FCT (Abuja)';
  }

  // Exact match
  for (const state of NIGERIAN_STATES) {
    if (state.toLowerCase() === normalized) return state;
  }

  // Partial match (e.g. "Lagos" inside "Lagos State", or the reverse)
  for (const state of NIGERIAN_STATES) {
    const base = state.replace(/\s*\(abuja\)/i, '').toLowerCase();
    if (normalized.includes(base) || base.includes(normalized)) return state;
  }

  return null;
}
