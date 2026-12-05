// Local-time rendering for prompts. The app sends an IANA time zone, so the model sees the user's
// own clock: "Dec 4, 6:43 PM" instead of UTC's "Dec 5, 2:43 AM".

export function isValidTimeZone(tz: string | undefined | null): tz is string {
  if (!tz) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function yearIn(zone: string, date: Date): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric" }).format(date));
}

/** "Dec 4, 6:43 PM" in `timeZone` (with the year when it is not the current one), or UTC when missing. */
export function formatLocal(iso: string, timeZone?: string | null): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  if (!isValidTimeZone(timeZone)) return `${iso.slice(0, 16).replace("T", " ")} UTC`;
  const sameYear = yearIn(timeZone, date) === yearIn(timeZone, new Date());
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
