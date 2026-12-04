import type { Movie, UserAlert } from "@/types";

export const demoMovies: Movie[] = [
  {
    id: "demo-1", title: "The Last Kingdom", language: "Telugu", industry: "Tollywood",
    releaseLabel: "Release date to be confirmed", releaseDate: "", certification: "U/A",
    genres: ["Action", "Drama"], posterClass: "poster-olive", status: "upcoming",
  },
  {
    id: "demo-2", title: "Midnight Run", language: "Hindi", industry: "Bollywood",
    releaseLabel: "Release date to be confirmed", releaseDate: "", certification: "U/A",
    genres: ["Thriller"], posterClass: "poster-violet", status: "upcoming",
  },
  {
    id: "demo-3", title: "Coastal Stories", language: "Malayalam", industry: "Mollywood",
    releaseLabel: "Release date to be confirmed", releaseDate: "", certification: "U",
    genres: ["Drama"], posterClass: "poster-blue", status: "upcoming",
  },
  {
    id: "demo-4", title: "Metro 2040", language: "Tamil", industry: "Kollywood",
    releaseLabel: "Release date to be confirmed", releaseDate: "", certification: "U/A",
    genres: ["Sci-fi", "Action"], posterClass: "poster-orange", status: "upcoming",
  },
];

export const demoAlerts: UserAlert[] = [
  {
    id: "alert-1", movieTitle: "The Last Kingdom", city: "Hyderabad",
    theatre: "Any theatre", dateLabel: "Opening day", timeLabel: "Evening",
    status: "monitoring",
  },
  {
    id: "alert-2", movieTitle: "Midnight Run", city: "Bengaluru",
    theatre: "PVR Orion Mall", dateLabel: "Any date", timeLabel: "Any time",
    status: "paused",
  },
];

export const demoCities = [
  "Hyderabad", "Bengaluru", "Mumbai", "Delhi NCR", "Chennai",
  "Pune", "Kolkata", "Kochi", "Ahmedabad", "Visakhapatnam",
];
