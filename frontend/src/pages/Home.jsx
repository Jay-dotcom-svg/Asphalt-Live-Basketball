import { Link } from "react-router-dom";
import { ArrowRight, Calendar, Scale, Trophy, Star } from "lucide-react";
import { useApi, useLeague, useFavorites, favFirst, newsTeams, LEAGUES } from "@/lib/api";
import { SectionTitle, Query, TeamLogo, Headshot, Empty } from "@/components/bits";
import { GameGrid } from "@/components/GameCard";
import StandingsTable from "@/components/StandingsTable";
import NewsCard, { toCard } from "@/components/NewsCard";
import AlertsToggle from "@/components/AlertsToggle";
import { HOME } from "@/constants/testIds/home";

export default function Home() {
  const league = useLeague();
  const leagueName = LEAGUES.find((l) => l.key === league)?.name || league.toUpperCase();
  const { favs, ids } = useFavorites();
  const favIds = ids(league);
  const leagueFavs = favs.filter((f) => f.league === league);

  const scoreboard = useApi(`/${league}/scoreboard`, undefined, { refetchInterval: 45000 });
  const standings = useApi(`/${league}/standings`);
  const leaders = useApi(`/${league}/leaders`);
  const articles = useApi("/articles", { league, limit: 6 });
  const wire = useApi(`/${league}/news`, newsTeams(favIds));

  const ownArticles = articles.data || [];
  const featured = ownArticles.find((a) => a.featured) || ownArticles[0];
  const restOwn = ownArticles.filter((a) => a.id !== featured?.id);
  const wireList = wire.data || [];
  const combinedNews = [
    ...restOwn.map((a) => toCard(a, true)),
    ...wireList.map((n) => toCard(n, false)),
  ].slice(0, 6);

  return (
    <div className="space-y-14" data-testid="home-page">
      {/* Hero */}
      <section
        data-testid={HOME.heroSection}
        className="court-lines relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-sm dark:shadow-none sm:p-10"
      >
        <div className="grid items-center gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <p className="eyebrow mb-3">{leagueName} · Live Hub</p>
            <h1 className="display text-5xl leading-[0.92] text-foreground sm:text-6xl lg:text-7xl">
              {featured ? featured.title : `${leagueName} Court Report`}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
              {featured?.summary ||
                `Live ${leagueName} scores, standings, stat leaders, player comparisons, and headlines updated automatically.`}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {featured ? (
                <Link
                  to={`/article/${featured.id}`}
                  data-testid="home-featured-link"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#FF5E1E] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-orange-500"
                >
                  Read top story <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link
                  to={`/${league}/scores`}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#FF5E1E] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-orange-500"
                >
                  Today&apos;s scoreboard <ArrowRight className="h-4 w-4" />
                </Link>
              )}
              <Link
                to={`/${league}/schedule`}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-secondary px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-orange-500/50"
              >
                <Calendar className="h-4 w-4 text-[#FF5E1E]" /> Schedule
              </Link>
              <Link
                to={`/${league}/compare`}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-secondary px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-orange-500/50"
              >
                <Scale className="h-4 w-4 text-[#FF5E1E]" /> Compare
              </Link>
            </div>
          </div>

          {featured?.image_url ? (
            <Link to={`/article/${featured.id}`} className="group block overflow-hidden rounded-xl border border-border">
              <img
                src={featured.image_url}
                alt={featured.title}
                className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </Link>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "Scores", sub: "Live & recent", to: `/${league}/scores` },
                { label: "Standings", sub: "Playoff race", to: `/${league}/standings` },
                { label: "Leaders", sub: "PPG · RPG · APG", to: `/${league}/leaders` },
                { label: "Teams", sub: "Rosters & schedules", to: `/${league}/teams` },
              ].map((tile) => (
                <Link
                  key={tile.label}
                  to={tile.to}
                  className="surface surface-hover flex flex-col justify-between p-4"
                >
                  <p className="mono text-[10px] uppercase tracking-widest text-orange-600 dark:text-orange-500">{tile.sub}</p>
                  <p className="display mt-3 flex items-center justify-between text-2xl text-foreground">
                    {tile.label} <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Followed Teams Strip */}
      {leagueFavs.length > 0 && (
        <section data-testid="home-favorites-strip">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <span className="eyebrow">Your {leagueName} teams</span>
            </div>
            <AlertsToggle />
          </div>
          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {leagueFavs.map((f) => (
              <Link
                key={f.team_id}
                to={`/${league}/teams/${f.team_id}`}
                className="surface surface-hover flex shrink-0 items-center gap-3 px-4 py-3"
              >
                <TeamLogo src={f.logo} size={28} alt={f.name} />
                <div>
                  <p className="display text-lg leading-none text-foreground">{f.short || f.name}</p>
                  <p className="mono text-[10px] uppercase tracking-widest text-muted-foreground">{f.abbr}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Scoreboard */}
      <section data-testid="home-scoreboard-section">
        <SectionTitle
          eyebrow="Scoreboard"
          title="Today's slate"
          action={
            <Link to={`/${league}/scores`} className="mono flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-orange-400 hover:text-orange-300">
              All scores <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        <Query q={scoreboard}>
          {(d) => {
            const ordered = favFirst(d.games || [], favIds).slice(0, 6);
            return ordered.length ? (
              <GameGrid games={ordered} league={league} favIds={favIds} />
            ) : (
              <Empty>No {leagueName} games on today&apos;s slate. Check the upcoming schedule for next tip-offs.</Empty>
            );
          }}
        </Query>
      </section>

      {/* Standings + Leaders */}
      <div className="grid gap-10 lg:grid-cols-[1.35fr_0.65fr]">
        <section data-testid="home-standings-section">
          <SectionTitle
            eyebrow="Table"
            title="Standings"
            action={
              <Link to={`/${league}/standings`} className="mono flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-orange-400 hover:text-orange-300">
                Full table <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <Query q={standings} empty="Standings are not available right now.">
            {(groups) => (
              <div className="space-y-6">
                {groups.slice(0, 2).map((g) => (
                  <StandingsTable key={g.name} group={g} league={league} compact limit={6} />
                ))}
              </div>
            )}
          </Query>
        </section>

        <section data-testid="home-leaders-section">
          <SectionTitle
            eyebrow="Pace setters"
            title="Stat leaders"
            action={
              <Link to={`/${league}/leaders`} className="mono flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-orange-400 hover:text-orange-300">
                All leaders <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <Query q={leaders}>
            {(d) => {
              const cats = (d?.categories || []).filter((c) => c.leaders?.length);
              if (!cats.length) return <Empty>Season leaders are not available yet.</Empty>;
              return (
                <div className="space-y-3">
                  {cats.map((c) => {
                    const top = c.leaders[0];
                    return (
                      <Link
                        key={c.key}
                        to={`/${league}/players/${top.id}`}
                        className="surface surface-hover flex items-center gap-4 p-4"
                      >
                        <Headshot src={top.headshot} name={top.name} className="h-14 w-14 shrink-0 rounded-full" />
                        <div className="min-w-0 flex-1">
                          <p className="mono flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-orange-600 dark:text-orange-500">
                            <Trophy className="h-3 w-3" /> {c.title}
                          </p>
                          <p className="display truncate text-xl text-foreground">{top.name}</p>
                          <p className="mono text-[11px] text-muted-foreground">
                            {[top.team?.abbr, top.position].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="digits text-3xl">{top.value}</p>
                          <p className="mono text-[10px] uppercase tracking-widest text-muted-foreground">{c.abbr}</p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              );
            }}
          </Query>
        </section>
      </div>

      {/* Headlines */}
      <section data-testid="home-news-section">
        <SectionTitle
          eyebrow="Headlines"
          title="Latest news"
          action={
            <Link to={`/${league}/news`} className="mono flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-orange-400 hover:text-orange-300">
              More stories <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        {wire.isLoading && articles.isLoading ? (
          <Query q={wire}>{() => null}</Query>
        ) : combinedNews.length ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {combinedNews.map((item) => (
              <NewsCard key={item.key} item={item} />
            ))}
          </div>
        ) : (
          <Empty>No headlines available right now.</Empty>
        )}
      </section>
    </div>
  );
}
