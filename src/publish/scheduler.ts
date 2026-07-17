/**
 * Publish-slot logic — Module 5.
 * Slots: 08:00 / 12:30 / 20:00 in TZ (default Asia/Hong_Kong).
 */

export const SLOTS: Array<{ hour: number; minute: number }> = [
  { hour: 8, minute: 0 },
  { hour: 12, minute: 30 },
  { hour: 20, minute: 0 },
];

/** Get the wall-clock parts of `date` in the pipeline timezone. */
function tzParts(date: Date, timeZone: string) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(date).map((p) => [p.type, p.value]),
  );
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour === "24" ? "0" : parts.hour),
    minute: Number(parts.minute),
  };
}

/** Build a UTC Date for the given wall-clock time in `timeZone`. */
function zonedDate(
  y: number,
  m: number,
  d: number,
  hour: number,
  minute: number,
  timeZone: string,
): Date {
  // Iterate: guess UTC, measure the tz offset at that instant, correct.
  let guess = new Date(Date.UTC(y, m - 1, d, hour, minute));
  for (let i = 0; i < 3; i++) {
    const p = tzParts(guess, timeZone);
    const diffMin =
      (Date.UTC(y, m - 1, d, hour, minute) -
        Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute)) /
      60000;
    if (diffMin === 0) break;
    guess = new Date(guess.getTime() + diffMin * 60000);
  }
  return guess;
}

/**
 * Next free publish slot strictly after `after`, skipping instants
 * already present in `taken` (so approved drafts queue one per slot).
 */
export function nextFreeSlot(
  after: Date,
  taken: Date[],
  timeZone: string,
): Date {
  const takenMs = new Set(taken.map((t) => t.getTime()));
  const start = tzParts(after, timeZone);

  // Look ahead up to 30 days of slots — plenty for a review queue.
  for (let dayOffset = 0; dayOffset < 30; dayOffset++) {
    for (const slot of SLOTS) {
      const candidate = zonedDate(
        start.year,
        start.month,
        start.day + dayOffset,
        slot.hour,
        slot.minute,
        timeZone,
      );
      if (candidate.getTime() > after.getTime() && !takenMs.has(candidate.getTime())) {
        return candidate;
      }
    }
  }
  throw new Error("No free publish slot found in the next 30 days");
}
