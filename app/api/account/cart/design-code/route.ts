import { previewDesignCode } from "../../../../../server/cart/design-code-preview.ts";

export function POST(request: Request) {
  return previewDesignCode(request, "account");
}
