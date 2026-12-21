import type { AtelierMessage } from "./atelier-creative-state.ts";

/** Explicit development harness. It accepts a device note without producing a remote design. */
export async function checkAtelierQaSubmission(message: AtelierMessage, signal: AbortSignal, allowFailure = true) {
  await new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const cancel = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener("abort", cancel); resolve(); }, 450);
    signal.addEventListener("abort", cancel, { once: true });
  });
  if (allowFailure && message.text === "[QA:fail]") throw new Error("Isolated QA submission failed.");
}

export type AtelierInteraction = (message: AtelierMessage, signal: AbortSignal) => Promise<void>;

export function localAtelierInteraction(simulate: boolean, qa = false): AtelierInteraction {
  return simulate && process.env.NODE_ENV === "development"
    ? (message, signal) => checkAtelierQaSubmission(message, signal, qa)
    : async (_, signal) => { signal.throwIfAborted(); };
}
