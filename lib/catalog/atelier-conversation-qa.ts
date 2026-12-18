import type { AtelierMessage } from "./atelier-creative-state.ts";

/** Explicit development harness. It accepts a device note without producing a remote design. */
export async function checkAtelierQaSubmission(message: AtelierMessage, signal: AbortSignal) {
  await new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const cancel = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener("abort", cancel); resolve(); }, 450);
    signal.addEventListener("abort", cancel, { once: true });
  });
  if (message.text === "[QA:fail]") throw new Error("Isolated QA submission failed.");
}
