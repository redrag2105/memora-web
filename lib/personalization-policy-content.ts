export type PolicyText = { title: string; paragraphs: readonly [string, ...string[]] };
export type ConsentType = "FINGERPRINT_PROCESSING" | "SOUNDWAVE_PROCESSING";
type ConsentText = Readonly<Record<ConsentType, PolicyText>>;

// Add released text under its BE version after business approval. Keep drafts in docs.
const notices: ReadonlyMap<string, PolicyText> = new Map();
const consents: ReadonlyMap<string, ConsentText> = new Map();

export function findPrivacyNotice(version: string) {
  return notices.get(version);
}

export function findConsentText(version: string, type: ConsentType) {
  return consents.get(version)?.[type];
}
