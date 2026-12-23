import { toast, type ExternalToast } from "sonner";

const durations = { success: 3600, info: 4600, warning: 5600, error: 7000, loading: Infinity } as const;
type Tone = keyof typeof durations;

function notify(tone: Tone, message: string, options?: ExternalToast) {
  return toast[tone](message, {
    id: `customer:${tone}:${message}`,
    duration: options?.action ? 8500 : durations[tone],
    ...options,
  });
}

export const customerToast = {
  success: (message: string, options?: ExternalToast) => notify("success", message, options),
  info: (message: string, options?: ExternalToast) => notify("info", message, options),
  warning: (message: string, options?: ExternalToast) => notify("warning", message, options),
  error: (message: string, options?: ExternalToast) => notify("error", message, options),
  loading: (message: string, options?: ExternalToast) => notify("loading", message, options),
  dismiss: toast.dismiss,
};
