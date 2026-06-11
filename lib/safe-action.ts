import { createSafeActionClient } from "next-safe-action";

export const actionClient = createSafeActionClient({
  handleServerError(e) {
    console.error("Action Error:", e.message);
    return e.message || "Something went wrong on the server.";
  },
});
