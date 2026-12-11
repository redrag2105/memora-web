export type PolicyText = { title: string; paragraphs: readonly [string, ...string[]] };
export type ConsentType = "FINGERPRINT_PROCESSING" | "SOUNDWAVE_PROCESSING";
type ConsentText = Readonly<Record<ConsentType, PolicyText>>;

// Match the versions published by the Gateway. Keep previous text under its original version.
const notices: ReadonlyMap<string, PolicyText> = new Map([
  ["v1", {
    title: "Biometric personalization and your first deposit",
    paragraphs: [
      "Memora uses a fingerprint or a voice recording to create the engraving for the rings you choose to personalize. After the first deposit is paid, Memora will ask for your consent before collecting a fingerprint in store or processing a recording you provide. Reading this notice does not give that consent.",
      "You can decline consent. Memora will then be unable to complete that personalization. Declining consent after paying the first deposit does not, by itself, entitle you to an automatic refund. Any refund rights required by law still apply.",
      "Use the Privacy requests page to request a copy of your personal data or ask Memora to delete your personalization data.",
    ],
  }],
]);
const consents: ReadonlyMap<string, ConsentText> = new Map([
  ["v1", {
    FINGERPRINT_PROCESSING: {
      title: "Consent to Fingerprint personalization",
      paragraphs: [
        "I agree to let Memora collect my fingerprint at a Memora store and process it to create the engraving for the rings listed here. If these rings share a source, Memora will use the same fingerprint for both.",
      ],
    },
    SOUNDWAVE_PROCESSING: {
      title: "Consent to SoundWave personalization",
      paragraphs: [
        "I agree to let Memora process the recording I provide to create the SoundWave engraving for the rings listed here. I can choose the three-second section used for the engraving. If these rings share a source, Memora will use the same recording for both.",
      ],
    },
  }],
]);

export function findPrivacyNotice(version: string) {
  return notices.get(version);
}

export function findConsentText(version: string, type: ConsentType) {
  return consents.get(version)?.[type];
}
