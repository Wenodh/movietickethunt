import { runBookingProviderRequest } from "@/lib/booking/http";
export const dynamic = "force-dynamic";
export function GET() { return runBookingProviderRequest((provider) => provider.getRegions()); }
