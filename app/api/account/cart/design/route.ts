import { editCartDesign } from "@/server/cart/edit-design";

export function GET(request: Request) { return editCartDesign(request, "account"); }
export function PATCH(request: Request) { return editCartDesign(request, "account", true); }
