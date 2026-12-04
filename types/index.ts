export type Movie = {
  id: string;
  title: string;
  language: string;
  industry: string;
  releaseLabel: string;
  releaseDate: string;
  certification: string;
  genres: string[];
  posterClass: string;
  status: "upcoming" | "released" | "unknown";
  description?: string;
  sourceName?: string;
  sourceUrl?: string;
  countryVerified?: boolean;
};

export type AlertDateMode = "premiere" | "opening_day" | "weekend" | "any" | "custom";
export type AlertTimePreference = "any" | "morning" | "afternoon" | "evening" | "night";

export type UserAlert = {
  id: string;
  movieTitle: string;
  city: string;
  theatre: string;
  dateMode: AlertDateMode;
  customDate?: string;
  timePreference: AlertTimePreference;
  status: "saved" | "paused";
  createdAt: string;
};