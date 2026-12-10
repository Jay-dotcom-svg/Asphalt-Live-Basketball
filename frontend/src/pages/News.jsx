import { useState } from "react";
import { useApi, useLeague, useFavorites, newsTeams, LEAGUES } from "@/lib/api";
import { PageHeader, Loading, ErrorBox, Empty } from "@/components/bits";
import NewsCard, { toCard } from "@/components/NewsCard";

const FILTERS = [
  { key: "all", label: "All stories" },
  { key: "own", label: "A&A Originals" },
  { key: "mine", label: "Your teams" },
  { key: "wire", label: "League wire" },
];

export default function News() {
  const league = useLeague();
  const leagueName = LEAGUES.find((l) => l.key === league)?.name || league.toUpperCase();
  const { ids } = useFavorites();
  const favIds = ids(league);
  const [tab, setTab] = useState("all");

  const articles = useApi("/articles", { league, limit: 50 });
  const wire = useApi(`/${league}/news`, newsTeams(favIds));

  const ownCards = (articles.data || []).map((a) => ({ ...toCard(a, true), featured: a.featured }));
  const wireCards = (wire.data || []).map((n) => toCard(n, false));
  const allCards = [...ownCards, ...wireCards];

  const visible =
    tab === "own"
      ? ownCards
      : tab === "mine"
        ? wireCards.filter((c) => c.mine)
        : tab === "wire"
          ? wireCards
          : allCards;

  const loading = articles.isLoading && wire.isLoading;
  const error = articles.isError && wire.isError ? wire.error : null;

  const lead = visible.find((c) => c.featured) || visible[0];
  const rest = visible.filter((c) => c.key !== lead?.key);

  return (
    <div data-testid="news-page">
      <PageHeader eyebrow={`${leagueName} coverage`} title="News & stories">
        <div className="no-scrollbar flex flex-wrap gap-2">
          {FILTERS.map((f) => {
            if (f.key === "mine" && !favIds.length) return null;
            const active = tab === f.key;
            return (
              <button
                key={f.key}
                onClick={() => setTab(f.key)}
                data-testid={`news-filter-${f.key}`}
                className={`mono rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-widest transition-colors ${
                  active
                    ? "bg-[#FF5E1E] text-white"
                    : "border border-border bg-card text-muted-foreground hover:border-orange-500/50 hover:text-foreground"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </PageHeader>

      {loading ? (
        <Loading label="Loading headlines" />
      ) : error ? (
        <ErrorBox error={error} onRetry={() => { articles.refetch(); wire.refetch(); }} />
      ) : !visible.length ? (
        <Empty>No stories found for this filter.</Empty>
      ) : (
        <div className="space-y-8">
          {lead && (
            <div className="grid gap-6 lg:grid-cols-2">
              <NewsCard item={lead} big />
              <div className="grid gap-4">
                {rest.slice(0, 2).map((item) => (
                  <NewsCard key={item.key} item={item} />
                ))}
              </div>
            </div>
          )}
          {rest.length > 2 && (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {rest.slice(2).map((item) => (
                <NewsCard key={item.key} item={item} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
