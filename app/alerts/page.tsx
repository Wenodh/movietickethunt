import { AlertsManager } from "@/components/alerts-manager";

type AlertsPageProps = {
  searchParams: Promise<{ movie?: string | string[] }>;
};

export default async function AlertsPage({ searchParams }: AlertsPageProps) {
  const params = await searchParams;
  const initialMovie = typeof params.movie === "string" ? params.movie.slice(0, 120) : "";
  return <AlertsManager initialMovie={initialMovie} />;
}
