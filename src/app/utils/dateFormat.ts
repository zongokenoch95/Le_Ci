const FRENCH_WEEKDAYS = [
  'Dimanche',
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi'
];

const FRENCH_SHORT_MONTHS = [
  'Jan',
  'Fév',
  'Mar',
  'Avr',
  'Mai',
  'Juin',
  'Juil',
  'Août',
  'Sept',
  'Oct',
  'Nov',
  'Déc'
];

function parseDateSafe(input: Date | string): Date | null {
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }
  const raw = String(input || '').trim();
  if (!raw) return null;

  const ymdMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (ymdMatch) {
    const d = new Date(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function normalizeTimeHHMM(rawTime?: string): string {
  if (!rawTime) return '';
  const m = String(rawTime).trim().match(/^(\d{1,2})\s*[:hH]\s*(\d{1,2})?$/);
  if (!m) return '';
  const hh = String(Math.min(23, Math.max(0, Number(m[1])))).padStart(2, '0');
  const mm = String(Math.min(59, Math.max(0, Number(m[2] ?? '0')))).padStart(2, '0');
  return `${hh}:${mm}`;
}

/** Formate une date sous la forme "Mercredi 25 Nov". */
export function formatFrenchDate(dateInput: Date | string): string {
  const d = parseDateSafe(dateInput);
  if (!d) return String(dateInput || '');
  const dayName = FRENCH_WEEKDAYS[d.getDay()];
  const dayNum = d.getDate();
  const monthName = FRENCH_SHORT_MONTHS[d.getMonth()];
  return `${dayName} ${dayNum} ${monthName}`;
}

/** Formate une date et heure sous la forme "Mercredi 25 Nov à 18:00". */
export function formatFrenchDateTime(dateInput: Date | string, timeOverride?: string): string {
  const d = parseDateSafe(dateInput);
  if (!d) return String(dateInput || '');
  const datePart = formatFrenchDate(d);
  const timePart =
    normalizeTimeHHMM(timeOverride) ||
    `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${datePart} à ${timePart}`;
}

/** Convertit un créneau stocké dans order.notes (ex: "2026-11-25 (18:00)") en "Mercredi 25 Nov à 18:00". */
export function formatOrderSlotFromNotes(rawSlot: string): string {
  const clean = String(rawSlot || '').trim();
  if (!clean) return '';

  const matchWithTime = clean.match(/^(\d{4}-\d{2}-\d{2})\s*\(([^)]+)\)$/);
  if (matchWithTime) {
    const hhmm = normalizeTimeHHMM(matchWithTime[2]);
    return hhmm
      ? formatFrenchDateTime(matchWithTime[1], hhmm)
      : `${formatFrenchDate(matchWithTime[1])} à ${matchWithTime[2].trim()}`;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return formatFrenchDate(clean);
  }

  return clean;
}
