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
  status: "upcoming" | "released";
};

export type UserAlert = {
  id: string;
  movieTitle: string;
  city: string;
  theatre: string;
  dateLabel: string;
  timeLabel: string;
  status: "monitoring" | "booking-open" | "paused";
};
