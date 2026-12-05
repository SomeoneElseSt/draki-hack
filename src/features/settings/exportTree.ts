// The export decision tree: nobody outside health IT knows what a "FHIR Bundle" is,
// so we ask who it's for and where they are, then offer the format that fits.
import { FormatKey } from '../../lib/exportFormats';

export type Recipient = 'me' | 'other';
export type Intent = 'keep' | 'look' | 'tool';
export type Region = 'us' | 'eu' | 'other' | 'unsure';

export type Answers = { recipient: Recipient; intent: Intent; region: Region };

export const DEFAULT_ANSWERS: Answers = { recipient: 'me', intent: 'keep', region: 'us' };

export const RECIPIENT_OPTIONS: { value: Recipient; label: string }[] = [
  { value: 'me', label: 'Myself' },
  { value: 'other', label: 'A doctor or clinic' },
];

export const INTENT_OPTIONS: { value: Intent; label: string }[] = [
  { value: 'keep', label: 'Keep a copy' },
  { value: 'look', label: 'Make a chart' },
  { value: 'tool', label: 'Use in another tool' },
];

export const REGION_OPTIONS: { value: Region; label: string }[] = [
  { value: 'us', label: 'United States' },
  { value: 'eu', label: 'Europe' },
  { value: 'other', label: 'Elsewhere' },
  { value: 'unsure', label: "I don't know" },
];

const INTENT_PICK: Record<Intent, FormatKey> = { keep: 'csv', look: 'csv', tool: 'form' };

// US systems import FHIR directly; elsewhere the IPS summary is the common ground.
const REGION_ORDER: Record<Region, [FormatKey, FormatKey]> = {
  us: ['fhir', 'ips'],
  eu: ['ips', 'fhir'],
  other: ['ips', 'fhir'],
  unsure: ['ips', 'fhir'],
};

export type Recommendation = { primary: FormatKey[]; alternatives: FormatKey[] };

export function recommend(answers: Answers): Recommendation {
  if (answers.recipient === 'me') return { primary: [INTENT_PICK[answers.intent]], alternatives: [] };
  const [first, second] = REGION_ORDER[answers.region];
  return { primary: [first, 'form'], alternatives: [second, 'csv'] };
}
