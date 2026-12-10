import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Scale, ArrowRight } from "lucide-react";
import { useApi, useLeague, LEAGUES } from "@/lib/api";
import { PageHeader, SectionTitle, Headshot, TeamLogo, Loading, ErrorBox, Empty } from "@/components/bits";

export default function Players() {
  const league = useLeague();
  const leagueName = LEAGUES.find((l) => l.key === league)?.name || league.toUpperCase();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);

  const search = useApi(`/${league}/search`, { q }, { enabled: q.length >= 2 });
  const leaders = useApi(`/${league}/leaders`);

  const featuredPlayers = [];
  const seen = new Set();
  for (const cat of leaders.data?.categories || []) {
    for (const p of cat.leaders || []) {
      if (p.id && !seen.has(p.id)) {
        seen.add(p.id);
        featuredPlayers.push({ ...p, statHint: `${p.value} ${cat.abbr}` });
      }
    }
  }

  return (
    <div className="space-y-10" data-testid="players-page">
      <PageHeader eyebrow={`${leagueName} athletes`} title="Players">
        <div className="flex w-full items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 sm:w-80">
          <Search className="h-4 w-4 text-[#FF5E1E]" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`Search ${leagueName} players`}
            data-testid="players-search-input"
            className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
        </div>
      </PageHeader>

      {q.length >= 2 ? (
        <section data-testid="players-search-results">
          <SectionTitle eyebrow="Search results" title={`Matches for "${q}"`} />
          {search.isLoading ? (
            <Loading label="Searching players" />
          ) : search.isError ? (
            <ErrorBox error={search.error} onRetry={search.refetch} />
          ) : !search.data?.players?.length ? (
            <Empty>No {leagueName} players match &quot;{q}&quot;.</Empty>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {search.data.players.map((p) => (
                <div key={p.id} className="surface surface-hover flex flex-col justify-between p-5" data-testid={`player-search-card-${p.id}`}>
                  <Link to={`/${league}/players/${p.id}`} className="group flex flex-col items-center text-center">
                    <Headshot src={p.headshot} name={p.name} className="h-24 w-24 rounded-full" />
                    <p className="display mt-4 text-2xl text-foreground group-hover:text-orange-500">{p.name}</p>
                  </Link>
                  <div className="mt-4 flex items-center justify-center gap-2 border-t border-border pt-3">
                    <Link
                      to={`/${league}/players/${p.id}`}
                      className="mono text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground"
                    >
                      Profile
                    </Link>
                    <span className="text-border">·</span>
                    <Link
                      to={`/${league}/compare?a=${p.id}`}
                      className="mono inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-widest text-orange-500 hover:text-orange-400"
                    >
                      <Scale className="h-3 w-3" /> Compare
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section data-testid="players-featured-section">
          <SectionTitle
            eyebrow="Top performers"
            title="League stars"
            action={
              <Link to={`/${league}/teams`} className="mono flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-orange-400 hover:text-orange-300">
                Browse team rosters <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {leaders.isLoading ? (
            <Loading label="Loading players" />
          ) : leaders.isError ? (
            <ErrorBox error={leaders.error} onRetry={leaders.refetch} />
          ) : !featuredPlayers.length ? (
            <Empty>Type at least two letters above to search for any {leagueName} player.</Empty>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
              {featuredPlayers.map((p) => (
                <Link
                  key={p.id}
                  to={`/${league}/players/${p.id}`}
                  data-testid={`featured-player-card-${p.id}`}
                  className="surface surface-hover group relative block overflow-hidden"
                >
                  <div
                    className="relative h-40 overflow-hidden"
                    style={{ background: `linear-gradient(160deg, #${p.team?.color || "C4703F"}55 0%, hsl(var(--card)) 88%)` }}
                  >
                    <span className="display absolute left-3 top-1 text-7xl leading-none text-foreground/15">{p.jersey ?? ""}</span>
                    <Headshot src={p.headshot} name={p.name} className="absolute bottom-0 right-0 h-36 w-44 !bg-transparent" />
                  </div>
                  <div className="border-t-2 border-dashed border-border p-4">
                    <p className="display truncate text-xl leading-tight text-foreground group-hover:text-orange-500">{p.name}</p>
                    <p className="mono mt-1 flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-muted-foreground">
                      {p.team?.logo && <TeamLogo src={p.team.logo} size={14} />}
                      {[p.team?.abbr, p.position].filter(Boolean).join(" · ")}
                    </p>
                    <p className="mono mt-2 text-xs font-bold text-amber-600 dark:text-amber-400">{p.statHint}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
