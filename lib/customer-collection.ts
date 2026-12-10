import { z } from "zod";
import { customerIdentityRequired } from "./account-orders.ts";
import { guestOrderSyncRequired } from "./guest-order-sync.ts";

export const collectionFailure = {
  network: "COLLECTION_CONNECTION_FAILED",
  upstream: "COLLECTION_UPSTREAM_FAILED",
  invalid: "COLLECTION_INVALID_RESPONSE",
} as const;

export type CollectionIssue = "signed-out" | "forbidden" | "identity" | "guest-sync" | keyof typeof collectionFailure;

const errorBody = z.object({ code: z.string().optional() });

export function readCollectionIssue(status: number, body: unknown): CollectionIssue {
  const code = errorBody.safeParse(body).data?.code;
  if (status === 401) return "signed-out";
  if (status === 403) return code === customerIdentityRequired ? "identity" : "forbidden";
  if (status === 404) return "forbidden";
  if (status === 409 && code === guestOrderSyncRequired) return "guest-sync";
  if (code === collectionFailure.invalid) return "invalid";
  if (code === collectionFailure.network) return "network";
  return "upstream";
}

export function isCollectionAccessIssue(issue: CollectionIssue) {
  return issue === "signed-out" || issue === "forbidden" || issue === "identity" || issue === "guest-sync";
}
