import type { Metadata } from "next";
import { CinemaDirectory } from "@/components/cinema-directory";

export const metadata: Metadata = {
  title: "Cinema Directory",
  description: "Find cinema locations across Indian cities. Venue records are separate from live showtimes and booking availability.",
};

export default function CinemasPage() {
  return <CinemaDirectory />;
}
