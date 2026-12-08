import { payOsResume } from "../../../../../server/account/pay-os-resume.ts";

export function POST(request: Request) { return payOsResume(request, "account"); }
