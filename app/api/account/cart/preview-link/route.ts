import { manageDesignCode } from "../../../../../server/cart/design-code-actions.ts";

export function POST(request: Request) { return manageDesignCode(request, "account", "issue", "PREVIEW_LINK"); }
export function DELETE(request: Request) { return manageDesignCode(request, "account", "revoke", "PREVIEW_LINK"); }
