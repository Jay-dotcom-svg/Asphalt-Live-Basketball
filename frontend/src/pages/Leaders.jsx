import { Link } from "react-router-dom";
import { useApi, useLeague, LEAGUES } from "@/lib/api";
import { PageHeader, Query, Headshot, TeamLogo, Empty } from "@/components/bits";

export default function Leaders() {
  const league = useLeague();
  const leagueName = LEAGUES.find((l) => l.key === league)?.name || league.toUpperCase();
  const q = useApi(`/${league}/leaders`);

  return (
    <div data-testid="leaders-page">
      <PageHeader eyebrow={q.data?.season ? `${leagueName} · ${q.data.season}` : `${leagueName} leaders`} title="Stat leaders" />
      <Query q={q}>
        {(d) => {
          const cats = (d?.categories || []).filter((c) => c.leaders?.length);
          if (!cats.length) return <Empty>Stat leaders are not available for this league right now.</Empty>;

          return (
            <div className="grid gap-6 lg:grid-cols-3" data-testid="leaders-grid">
              {cats.map((cat) => {
                const [first, ...rest] = cat.leaders;
                return (
                  <section key={cat.key} className="surface overflow-hidden" data-testid={`leaders-category-${cat.key}`}>
                    <div className="border-b border-border px-5 py-4">
                      <p className="eyebrow">{cat.abbr}</p>
                      <h2 className="display text-3xl text-foreground">{cat.title}</h2>
                    </div>

                    {first && (
                      <Link
                        to={`/${league}/players/${first.id}`}
                        data-testid={`leader-top-${cat.key}-${first.id}`}
                        className="flex items-center gap-4 border-b border-border bg-gradient-to-r from-[#FF5E1E]/15 to-transparent p-5 transition-colors hover:bg-secondary/60"
                      >
                        <Headshot src={first.headshot} name={first.name} className="h-16 w-16 shrink-0 rounded-full" />
                        <div className="min-w-0 flex-1">
                          <p className="mono text-[10px] font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">#1 Leader</p>
                          <p className="display truncate text-2xl text-foreground">{first.name}</p>
                          <p className="mono mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            {first.team?.logo && <TeamLogo src={first.team.logo} size={14} />}
                            {[first.team?.abbr, first.position, first.jersey && `#${first.jersey}`].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                        <span className="digits text-4xl">{first.value}</span>
                      </Link>
                    )}

                    <div className="divide-y divide-border/60">
                      {rest.map((p, idx) => (
                        <Link
                          key={p.id || idx}
                          to={`/${league}/players/${p.id}`}
                          data-testid={`leader-row-${cat.key}-${p.id}`}
                          className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-secondary/60"
                        >
                          <span className="mono w-5 text-xs font-bold text-muted-foreground">{idx + 2}</span>
                          <Headshot src={p.headshot} name={p.name} className="h-9 w-9 shrink-0 rounded-full" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-foreground">{p.name}</p>
                            <p className="mono text-[11px] text-muted-foreground">
                              {[p.team?.abbr, p.position].filter(Boolean).join(" · ")}
                            </p>
                          </div>
                          <span className="mono text-base font-bold text-amber-600 dark:text-amber-400">{p.value}</span>
                        </Link>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          );
        }}
      </Query>
    </div>
  );
}
