import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "MovieTickHunt | Never miss ticket bookings",
    template: "%s | MovieTickHunt",
  },
  description:
    "Search movie metadata and save watch preferences for Indian cities. Verified ticket-booking alerts will activate after an authorized provider is connected.",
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
