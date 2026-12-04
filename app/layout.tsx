import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "MovieTickHunt | Never miss ticket bookings",
    template: "%s | MovieTickHunt",
  },
  description:
    "Track movie ticket booking openings across Indian cities and get notified when your preferred shows become available.",
  applicationName: "MovieTickHunt",
};

export const viewport = {
  themeColor: "#080b14",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
