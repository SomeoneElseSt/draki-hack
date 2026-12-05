// Apple Health daily vitals: request validation (the iOS Shortcut sends numbers as strings) and
// the compact text the chat model reads.
import { z } from "zod";
import type { Vitals } from "./types.ts";

const MAX_SLEEP_SECONDS = 24 * 60 * 60;

/** Shortcuts posts "8234" or "" as often as 8234 or null: blank means no value, other strings are parsed. */
function coerceNumber(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (trimmed === "") return null;
  return Number(trimmed);
}

const optionalNumber = (max: number) =>
  z.preprocess(coerceNumber, z.number().finite().min(0).max(max).nullable()).default(null);

export const vitalsBodySchema = z.object({
  date: z.iso.date(),
  steps: optionalNumber(1_000_000),
  restingHeartRate: optionalNumber(300),
  sleepSeconds: optionalNumber(MAX_SLEEP_SECONDS),
  source: z.literal("shortcut").default("shortcut"),
});

export const vitalsDaysSchema = z.coerce.number().int().min(1).max(3650).catch(30);

function sleepText(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")}m`;
}

function vitalsLine(v: Vitals): string {
  const parts = [
    v.steps != null ? `${Math.round(v.steps)} steps` : null,
    v.restingHeartRate != null ? `resting HR ${Math.round(v.restingHeartRate)}` : null,
    v.sleepSeconds != null ? `sleep ${sleepText(v.sleepSeconds)}` : null,
  ].filter(Boolean);
  return `- ${v.date}: ${parts.length ? parts.join(", ") : "no data"}`;
}

/** Last days of Apple Health numbers for the chat prompt; null when nothing has synced. */
export function vitalsContext(vitals: Vitals[]): string | null {
  if (vitals.length === 0) return null;
  return [`Apple Health vitals, last ${vitals.length} synced days, newest first (sleep is time asleep that night):`, ...vitals.map(vitalsLine)].join("\n");
}
