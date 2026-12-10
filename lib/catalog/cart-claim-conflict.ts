const claimConflicts = {
  CART_CLAIM_IN_PROGRESS: "Your guest rings are being moved. Check your account cart when the move finishes.",
  CART_ALREADY_CLAIMED: "This guest cart has already been moved. Check your account cart.",
} as const;

export function guestCartClaimConflict(message: string) {
  const code = message.split(":", 1)[0];
  if (code !== "CART_CLAIM_IN_PROGRESS" && code !== "CART_ALREADY_CLAIMED") return;
  return { code, error: claimConflicts[code] };
}
