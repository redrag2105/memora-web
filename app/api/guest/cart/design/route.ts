import { editCartDesign } from "@/server/cart/edit-design";

export function GET(request: Request) { return editCartDesign(request, "guest"); }
export function PATCH(request: Request) { return editCartDesign(request, "guest", true); }
