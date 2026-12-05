// Minimal WAV handling for doctor-visit recordings: 16 kHz mono 16-bit PCM only. Reads the PCM out
// of an uploaded file, splits it into request-sized pieces, and wraps each piece in a 44-byte header.

export const SAMPLE_RATE = 16_000;
const CHANNELS = 1;
const BITS_PER_SAMPLE = 16;
export const BYTES_PER_SECOND = SAMPLE_RATE * CHANNELS * (BITS_PER_SAMPLE / 8);
const WAV_HEADER_BYTES = 44;
const PCM_FORMAT = 1;
const FMT_MIN_BYTES = 16;
const UNKNOWN_DATA_SIZE = 0xffffffff;
const RIFF_HEADER_BYTES = 12;
const CHUNK_HEADER_BYTES = 8;

export type PcmResult = { ok: true; pcm: Uint8Array } | { ok: false; error: string };

function fourCC(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(bytes[offset]!, bytes[offset + 1]!, bytes[offset + 2]!, bytes[offset + 3]!);
}

/** Null when the fmt chunk at `body` describes 16 kHz mono 16-bit PCM, else what is wrong. */
function formatProblem(view: DataView, body: number, declaredSize: number): string | null {
  if (declaredSize < FMT_MIN_BYTES || body + FMT_MIN_BYTES > view.byteLength) return "WAV fmt chunk is truncated";
  const format = view.getUint16(body, true);
  const channels = view.getUint16(body + 2, true);
  const sampleRate = view.getUint32(body + 4, true);
  const bits = view.getUint16(body + 14, true);
  if (format !== PCM_FORMAT) return "WAV must be uncompressed PCM";
  if (channels !== CHANNELS || sampleRate !== SAMPLE_RATE || bits !== BITS_PER_SAMPLE) {
    return `WAV must be 16 kHz mono 16-bit (got ${sampleRate} Hz, ${channels} channel(s), ${bits}-bit)`;
  }
  return null;
}

/** The PCM payload of a WAV file. A data size of 0xFFFFFFFF or past the end (streamed files) means "to the end". */
export function extractPcm(wav: Uint8Array): PcmResult {
  if (wav.length < RIFF_HEADER_BYTES || fourCC(wav, 0) !== "RIFF" || fourCC(wav, 8) !== "WAVE") {
    return { ok: false, error: "`file` is not a WAV file" };
  }
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  let formatChecked = false;
  let offset = RIFF_HEADER_BYTES;
  while (offset + CHUNK_HEADER_BYTES <= wav.length) {
    const id = fourCC(wav, offset);
    const declaredSize = view.getUint32(offset + 4, true);
    const body = offset + CHUNK_HEADER_BYTES;
    if (id === "fmt ") {
      const problem = formatProblem(view, body, declaredSize);
      if (problem) return { ok: false, error: problem };
      formatChecked = true;
    }
    if (id === "data") {
      if (!formatChecked) return { ok: false, error: "WAV has no fmt chunk before its data" };
      const remaining = wav.length - body;
      const size = declaredSize === UNKNOWN_DATA_SIZE || declaredSize > remaining ? remaining : declaredSize;
      return { ok: true, pcm: wav.subarray(body, body + size - (size % 2)) };
    }
    offset = body + declaredSize + (declaredSize % 2);
  }
  return { ok: false, error: "WAV has no data chunk" };
}

/** Whole 16-bit samples only; a short tail is folded into the previous chunk instead of sent alone. */
export function splitPcm(pcm: Uint8Array, chunkBytes: number, minTailBytes: number): Uint8Array[] {
  const chunks: Uint8Array[] = [];
  for (let start = 0; start < pcm.length; start += chunkBytes) chunks.push(pcm.subarray(start, start + chunkBytes));
  const last = chunks.at(-1);
  if (chunks.length > 1 && last && last.length < minTailBytes) {
    chunks.pop();
    const start = (chunks.length - 1) * chunkBytes;
    chunks[chunks.length - 1] = pcm.subarray(start);
  }
  return chunks;
}

/** The canonical 44-byte RIFF/WAVE header for `pcmBytes` of 16 kHz mono 16-bit PCM. */
export function wavHeader(pcmBytes: number): Uint8Array {
  const header = new Uint8Array(WAV_HEADER_BYTES);
  const view = new DataView(header.buffer);
  header.set(new TextEncoder().encode("RIFF"), 0);
  view.setUint32(4, WAV_HEADER_BYTES - CHUNK_HEADER_BYTES + pcmBytes, true);
  header.set(new TextEncoder().encode("WAVEfmt "), 8);
  view.setUint32(16, FMT_MIN_BYTES, true);
  view.setUint16(20, PCM_FORMAT, true);
  view.setUint16(22, CHANNELS, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, BYTES_PER_SECOND, true);
  view.setUint16(32, CHANNELS * (BITS_PER_SAMPLE / 8), true);
  view.setUint16(34, BITS_PER_SAMPLE, true);
  header.set(new TextEncoder().encode("data"), 36);
  view.setUint32(40, pcmBytes, true);
  return header;
}

export function pcmToWavBlob(pcm: Uint8Array): Blob {
  return new Blob([wavHeader(pcm.length) as BlobPart, pcm as BlobPart], { type: "audio/wav" });
}
