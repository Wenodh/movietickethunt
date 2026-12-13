export type MovieSection = "upcoming" | "now_playing" | "popular";

export type Movie = {
  id: number;
  title: string;
  originalTitle: string;
  language: string;
  languageCode: string;
  releaseLabel: string;
  releaseDate: string;
  genres: string[];
  posterPath: string | null;
  backdropPath: string | null;
  voteAverage: number;
  overview: string;
  status: "upcoming" | "released" | "unknown";
  sourceName: "TMDB";
  sourceUrl: string;
};

export type AlertDateMode = "premiere" | "opening_day" | "weekend" | "any" | "custom";
export type AlertTimePreference = "any" | "morning" | "afternoon" | "evening" | "night";

export type UserAlert = {
  id: string;
  movieTitle: string;
  city: string;
  theatre: string;
  scope?: "city_wide" | "cinema_specific";
  dateMode: AlertDateMode;
  customDate?: string;
  timePreference: AlertTimePreference;
  status: "saved" | "paused";
  createdAt: string;
  cityId?: string;
  theatreIds?: string[];
  cloudSynced?: boolean;
};
