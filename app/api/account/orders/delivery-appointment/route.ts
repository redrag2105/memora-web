import { deliveryAppointmentRoute } from "../../../../../server/account/delivery-appointment.ts";

export function GET(request: Request) { return deliveryAppointmentRoute(request, "account"); }
export const POST = GET;
export const PATCH = GET;
