import type { Metadata } from "next";
import { BookingTracker } from "@/components/booking-tracker";
export const metadata: Metadata = { title: "Booking Tracker", description: "Movie booking discovery, cinema showtimes and booking alert status." };
export default function BookingTrackerPage() { return <BookingTracker />; }
