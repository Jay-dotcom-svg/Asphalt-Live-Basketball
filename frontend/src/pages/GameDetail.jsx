import { Link, useParams } from "react-router-dom";
import dayjs from "dayjs";
import { MapPin, Tv, Users, ExternalLink } from "lucide-react";
import { useApi, useLeague } from "@/lib/api";
import { Query, TeamLogo, SectionTitle, Empty } from "@/components/bits";

function ScoreTeam({ team, league, isWinner, dim }) {
  if (!team) return null;
  return (
    <Link to={`/${league}/teams/${team.id}`} className="group flex items-center gap-4">
      <TeamLogo src={team.logo} size={56} alt={team.name} />
      <div className="min-w-0">
        <p className={`display truncate text-3xl leading-none group-hover:text-orange-500 sm:text-4xl ${dim ? "text-muted-foreground" : "text-foreground"}`}>
          {team.name}
        </p>
        <p className="mono mt-1.5 text-xs text-muted-foreground">
          {[team.abbr, team.record].filter(Boolean).join(" · ")}
          {isWinner && <span className="ml-2 font-bold text-amber-600 dark:text-amber-400">WIN</span>}
        </p>
      </div>
    </Link>
  );
}

export default function GameDetail() {
  const league = useLeague();
  const { gameId } = useParams();
  const q = useApi(`/${league}/games/${gameId}`, undefined, {
    refetchInterval: (query) => (query.state.data?.game?.state === "in" ? 30000 : false),
  });

  return (
    <Query q={q}>
      {({ game: g, team_stats: teamStats, boxscore }) => {
        const away = g.away;
        const home = g.home;
        const periods = Math.max(away?.linescores?.length || 0, home?.linescores?.length || 0);
        const periodLabel = (i) => (i < 4 ? `Q${i + 1}` : `OT${i - 3}`);

        return (
          <div className="space-y-12" data-testid="game-detail-page">
            {/* Matchup Header */}
            <section className="court-lines surface p-6 sm:p-8" data-testid="game-header">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <span className={`mono flex items-center gap-2 text-xs font-bold uppercase tracking-widest ${
                  g.state === "in" ? "text-red-500 dark:text-red-400" : g.state === "post" ? "text-muted-foreground" : "text-orange-600 dark:text-orange-400"
                }`}>
                  {g.state === "in" && <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />}
                  {g.state === "pre" ? dayjs(g.date).format("dddd, MMM D · h:mm A") : g.detail}
                </span>
                <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                  {(g.venue || g.city) && (
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#FF5E1E]" />
                      {[g.venue, g.city].filter(Boolean).join(" · ")}
                    </span>
                  )}
                  {g.broadcast && (
                    <span className="flex items-center gap-1.5">
                      <Tv className="h-3.5 w-3.5 text-[#FF5E1E]" /> {g.broadcast}
                    </span>
                  )}
                  {g.attendance > 0 && (
                    <span className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-[#FF5E1E]" /> {Number(g.attendance).toLocaleString()}
                    </span>
                  )}
                  {g.watch_url && g.state !== "post" && (
                    <a
                      href={g.watch_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="game-watch-button"
                      className="mono inline-flex items-center gap-1.5 rounded-full bg-[#FF5E1E] px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-white transition-colors hover:bg-orange-500"
                    >
                      {g.broadcast ? `Watch on ${g.broadcast}` : "Watch official stream"} <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {g.gamecast_url && (
                    <a
                      href={g.gamecast_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="game-espn-link"
                      className="mono inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-foreground transition-colors hover:border-orange-500/50"
                    >
                      ESPN Gamecast <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>

              <div className="grid items-center gap-6 md:grid-cols-[1fr_auto_1fr]">
                <ScoreTeam team={away} league={league} isWinner={g.state === "post" && away?.winner} dim={g.state === "post" && !away?.winner} />

                <div className="flex items-center justify-center gap-6 px-4">
                  {g.state !== "pre" ? (
                    <>
                      <span className={`digits text-5xl sm:text-6xl ${g.state === "post" && !away?.winner ? "!text-muted-foreground [text-shadow:none]" : ""}`}>
                        {away?.score ?? "-"}
                      </span>
                      <span className="mono text-sm uppercase tracking-widest text-muted-foreground">-</span>
                      <span className={`digits text-5xl sm:text-6xl ${g.state === "post" && !home?.winner ? "!text-muted-foreground [text-shadow:none]" : ""}`}>
                        {home?.score ?? "-"}
                      </span>
                    </>
                  ) : (
                    <span className="display text-3xl text-muted-foreground">AT</span>
                  )}
                </div>

                <div className="md:flex md:justify-end">
                  <ScoreTeam team={home} league={league} isWinner={g.state === "post" && home?.winner} dim={g.state === "post" && !home?.winner} />
                </div>
              </div>

              {periods > 0 && (
                <div className="mt-8 overflow-x-auto border-t border-border pt-5" data-testid="game-linescores">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="mono text-[11px] uppercase tracking-widest text-muted-foreground">
                        <th className="py-2 text-left">Team</th>
                        {Array.from({ length: periods }).map((_, i) => (
                          <th key={i} className="px-3 py-2 text-right">{periodLabel(i)}</th>
                        ))}
                        <th className="px-3 py-2 text-right text-foreground">T</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[away, home].filter(Boolean).map((side) => (
                        <tr key={side.id} className="border-t border-border/60">
                          <td className="py-2.5 font-semibold text-foreground">{side.abbr || side.short}</td>
                          {Array.from({ length: periods }).map((_, i) => (
                            <td key={i} className="mono px-3 py-2.5 text-right text-foreground/80">
                              {side.linescores?.[i] ?? "-"}
                            </td>
                          ))}
                          <td className="mono px-3 py-2.5 text-right font-bold text-amber-600 dark:text-amber-400">{side.score ?? "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Team Stats */}
            {teamStats?.length === 2 && (
              <section data-testid="game-team-stats">
                <SectionTitle eyebrow="Matchup numbers" title="Team stats" />
                <div className="surface divide-y divide-border/60">
                  <div className="grid grid-cols-3 px-5 py-3">
                    <span className="mono text-xs font-bold uppercase tracking-widest text-foreground">{teamStats[0].team?.abbr}</span>
                    <span className="mono text-center text-[11px] uppercase tracking-widest text-muted-foreground">Stat</span>
                    <span className="mono text-right text-xs font-bold uppercase tracking-widest text-foreground">{teamStats[1].team?.abbr}</span>
                  </div>
                  {(teamStats[0].stats || []).map((st, idx) => {
                    const other = teamStats[1].stats?.[idx];
                    return (
                      <div key={st.label || idx} className="grid grid-cols-3 items-center px-5 py-2.5 text-sm">
                        <span className="mono text-foreground/90">{st.value ?? "-"}</span>
                        <span className="mono text-center text-[11px] uppercase tracking-widest text-muted-foreground">{st.label}</span>
                        <span className="mono text-right text-foreground/90">{other?.value ?? "-"}</span>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Player Box Score */}
            <section className="space-y-8" data-testid="game-boxscore">
              <SectionTitle eyebrow="Player lines" title="Box score" />
              {!boxscore?.length ? (
                <Empty>Box score will appear once the game tips off.</Empty>
              ) : (
                boxscore.map((side) => (
                  <div key={side.team?.id || side.team?.abbr} className="surface overflow-x-auto">
                    <div className="flex items-center gap-3 border-b border-border px-5 py-4">
                      <TeamLogo src={side.team?.logo} size={24} alt={side.team?.name} />
                      <h3 className="display text-2xl text-foreground">{side.team?.name}</h3>
                    </div>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="mono border-b border-border text-[11px] uppercase tracking-widest text-muted-foreground">
                          <th className="px-4 py-3 text-left">Player</th>
                          {(side.labels || []).map((lbl) => (
                            <th key={lbl} className="px-3 py-3 text-right">{lbl}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(side.players || []).map((p) => (
                          <tr key={p.id || p.name} className="border-b border-border/60 last:border-0 hover:bg-secondary/60">
                            <td className="whitespace-nowrap px-4 py-2.5">
                              <Link to={`/${league}/players/${p.id}`} className="font-semibold text-foreground hover:text-orange-500">
                                {p.short || p.name}
                              </Link>
                              <span className="mono ml-2 text-[10px] uppercase text-muted-foreground">
                                {[p.position, p.starter ? "GS" : null].filter(Boolean).join(" · ")}
                              </span>
                            </td>
                            {p.dnp ? (
                              <td colSpan={side.labels?.length || 1} className="mono px-3 py-2.5 text-right text-xs text-muted-foreground">
                                {p.reason || "DNP"}
                              </td>
                            ) : (
                              (p.stats || []).map((val, i) => (
                                <td key={i} className="mono px-3 py-2.5 text-right text-foreground/80">{val}</td>
                              ))
                            )}
                          </tr>
                        ))}
                        {side.totals?.length > 0 && (
                          <tr className="border-t border-border bg-secondary/40 font-bold">
                            <td className="mono px-4 py-2.5 text-xs uppercase tracking-widest text-orange-600 dark:text-orange-400">Totals</td>
                            {side.totals.map((val, i) => (
                              <td key={i} className="mono px-3 py-2.5 text-right text-foreground">{val}</td>
                            ))}
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                ))
              )}
            </section>
          </div>
        );
      }}
    </Query>
  );
}
