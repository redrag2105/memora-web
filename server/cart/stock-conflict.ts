export const outOfStockMessage = "This material or gemstone is out of stock. Choose another option.";

export async function readCartConflictMessage(response: Response) {
  const payload: unknown = await response.json().catch(() => null);
  return payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string"
    ? payload.message : "";
}
