// Builds export files on the phone from the symptom log, so nothing new is sent to a server.
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Symptom, symptomSeverity, symptomTitle } from './api';

export type FormatKey = 'csv' | 'fhir' | 'ips' | 'form';

export type ExportFormat = {
  name: string;
  ext: string;
  plain: string;
  fileName: string;
  mimeType: string;
  build: (symptoms: Symptom[]) => string;
};

function csvCell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function buildCsv(symptoms: Symptom[]): string {
  const header = ['date', 'symptom', 'body_area', 'duration', 'severity', 'source', 'what_you_said'];
  const rows = symptoms.map((s) => [
    s.at, symptomTitle(s), s.structured?.bodyArea, s.structured?.duration, symptomSeverity(s), s.source, s.text,
  ].map(csvCell).join(','));
  return [header.join(','), ...rows].join('\n');
}

function observation(symptom: Symptom) {
  const severity = symptomSeverity(symptom);
  return {
    resourceType: 'Observation',
    id: symptom.id,
    status: 'final',
    category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'survey' }] }],
    code: { text: symptomTitle(symptom) },
    subject: { reference: 'Patient/self' },
    effectiveDateTime: symptom.at,
    valueString: symptom.structured?.summary ?? symptom.text,
    ...(symptom.structured?.bodyArea ? { bodySite: { text: symptom.structured.bodyArea } } : {}),
    ...(severity !== null ? { component: [{ code: { text: 'Severity (0-10)' }, valueInteger: severity }] } : {}),
    note: [{ text: `Patient-reported via ${symptom.source}: "${symptom.text}"` }],
  };
}

function buildFhir(symptoms: Symptom[]): string {
  const bundle = {
    resourceType: 'Bundle',
    type: 'collection',
    timestamp: new Date().toISOString(),
    entry: symptoms.map((s) => ({ fullUrl: `urn:uuid:${s.id}`, resource: observation(s) })),
  };
  return JSON.stringify(bundle, null, 2);
}

// International Patient Summary: a Composition first, then the entries it cites.
function buildIps(symptoms: Symptom[]): string {
  const recent = symptoms.slice(0, 20);
  const document = {
    resourceType: 'Bundle',
    type: 'document',
    timestamp: new Date().toISOString(),
    entry: [
      {
        fullUrl: 'urn:uuid:composition',
        resource: {
          resourceType: 'Composition',
          status: 'final',
          type: { coding: [{ system: 'http://loinc.org', code: '60591-5', display: 'Patient summary Document' }] },
          subject: { reference: 'Patient/self' },
          date: new Date().toISOString(),
          title: 'Patient Summary (Heally)',
          section: [{
            title: 'Problems: patient-reported symptoms',
            code: { coding: [{ system: 'http://loinc.org', code: '11450-4', display: 'Problem list' }] },
            entry: recent.map((s) => ({ reference: `urn:uuid:${s.id}` })),
          }],
        },
      },
      ...recent.map((s) => ({ fullUrl: `urn:uuid:${s.id}`, resource: observation(s) })),
    ],
  };
  return JSON.stringify(document, null, 2);
}

function buildIntakeForm(symptoms: Symptom[]): string {
  const [latest] = symptoms;
  const form = {
    generatedAt: new Date().toISOString(),
    chiefComplaint: latest ? symptomTitle(latest) : null,
    historyOfPresentIllness: symptoms.slice(0, 10).map((s) => ({
      when: s.at,
      symptom: symptomTitle(s),
      bodyArea: s.structured?.bodyArea ?? null,
      duration: s.structured?.duration ?? null,
      severity: symptomSeverity(s),
      patientWords: s.text,
    })),
    note: 'Patient-reported draft for the clinician to review before the visit.',
  };
  return JSON.stringify(form, null, 2);
}

export const EXPORT_FORMATS: Record<FormatKey, ExportFormat> = {
  csv: {
    name: 'Spreadsheet', ext: 'CSV', fileName: 'heally-symptoms.csv', mimeType: 'text/csv', build: buildCsv,
    plain: 'One row per entry (date, body part, severity, what you said) for a spreadsheet or a quick look yourself.',
  },
  fhir: {
    name: 'Clinical record', ext: 'FHIR Bundle', fileName: 'heally-fhir-bundle.json', mimeType: 'application/fhir+json', build: buildFhir,
    plain: 'The full clinical record a clinician or a hospital system can import.',
  },
  ips: {
    name: 'Patient summary', ext: 'IPS document', fileName: 'heally-patient-summary.json', mimeType: 'application/fhir+json', build: buildIps,
    plain: 'A short summary of the most important findings, for a doctor who needs the essentials fast.',
  },
  form: {
    name: 'Intake form', ext: 'JSON', fileName: 'heally-intake-form.json', mimeType: 'application/json', build: buildIntakeForm,
    plain: 'The chief complaint and history draft the doctor you are about to see reviews before the visit.',
  },
};

export async function shareExport(key: FormatKey, symptoms: Symptom[]): Promise<string | null> {
  const format = EXPORT_FORMATS[key];
  const file = new File(Paths.cache, format.fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(format.build(symptoms));

  if (!(await Sharing.isAvailableAsync())) return 'Sharing is not available on this device.';
  await Sharing.shareAsync(file.uri, { mimeType: format.mimeType, dialogTitle: `Export ${format.name}` });
  return null;
}
