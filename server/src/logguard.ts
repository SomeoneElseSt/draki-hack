// Cheap deterministic check that runs before chat saves a symptom the model proposed: a question,
// history/trend question or summary/export request is never a new symptom report.
const QUESTION_OR_REQUEST_START =
  /^\s*(?:what|how|when|why|which|who|can|could|should|is|are|do|does|did|summari[sz]e|list|show|tell|give|export)\b/i;

// First-person present symptom phrasing, e.g. "I have a headache", "I'm feeling dizzy", "my knee
// hurts". Not counted right after an auxiliary or "if" ("do I have...", "if my knee hurts").
const PRESENT_SYMPTOM_PHRASING = new RegExp(
  [
    String.raw`(?<!\b(?:do|does|did|can|could|should|would|will|am|is|are|if|whether)\s)\bi\s+(?:have|feel|got)\b`,
    String.raw`\bi(?:'m|\s+am)\s+(?:feeling|having|getting|in pain)\b`,
    String.raw`(?<!\b(?:do|does|did|can|could|should|would|will|if|whether)\s)\bmy\s+[\w ]{1,25}?\s(?:hurts|aches|feels|started)\b`,
  ].join("|"),
  "i",
);

export function isQuestionOrRequest(message: string): boolean {
  const text = message.trim();
  return text.endsWith("?") || QUESTION_OR_REQUEST_START.test(text);
}

/** True when the latest user message must not create a symptom log. */
export function shouldSkipLogging(latestUserMessage: string): boolean {
  if (!isQuestionOrRequest(latestUserMessage)) return false;
  return !PRESENT_SYMPTOM_PHRASING.test(latestUserMessage);
}
