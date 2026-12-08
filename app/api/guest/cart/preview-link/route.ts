import { manageDesignCode } from "../../../../../server/cart/design-code-actions.ts";

export function POST(request: Request) { return manageDesignCode(request, "guest", "issue", "PREVIEW_LINK"); }
export function DELETE(request: Request) { return manageDesignCode(request, "guest", "revoke", "PREVIEW_LINK"); }
