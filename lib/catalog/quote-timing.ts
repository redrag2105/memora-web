const estimatePath = "/api/catalog/estimate";

export function reportQuoteTiming(event: "debounce" | "request" | "response" | "cache-hit" | "rendered-price", detail: {
  trace?: string; elapsed?: number; expected?: number; status?: number; serverTiming?: string;
} = {}) {
  if (process.env.NODE_ENV === "development") {
    window.dispatchEvent(new CustomEvent("memora:quote-timing", { detail: { event, at: performance.now(), ...detail } }));
  }
}

export { estimatePath };
