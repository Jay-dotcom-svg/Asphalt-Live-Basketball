import { Link, useParams } from "react-router-dom";
import dayjs from "dayjs";
import { Scale } from "lucide-react";
import { useApi, useLeague } from "@/lib/api";
import { Query, Headshot, TeamLogo, SectionTitle } from "@/components/bits";

const StatTable = ({ labels, rows, first, testid }) => (
    <div className="surface overflow-x-auto" data-testid={testid}>
        <table className="w-full text-sm">
            <thead>
                <tr className="mono border-b border-border text-[11px] uppercase tracking-widest text-muted-foreground">
                    <th className="px-4 py-3 text-left">{first}</th>
                    {labels.map((l) => <th key={l} className="px-3 py-3 text-right">{l}</th>)}
                </tr>
            </thead>
            <tbody>
                {rows.map((r, i) => (
                    <tr key={i} className="border-b border-border/60 last:border-0 hover:bg-secondary/60">
                        <td className="whitespace-nowrap px-4 py-2.5 font-semibold text-foreground">{r.head}</td>
                        {r.stats.map((s, j) => <td key={j} className="mono px-3 py-2.5 text-right text-foreground/80">{s}</td>)}
                    </tr>
                ))}
            </tbody>
        </table>
    </div>
);

export default function PlayerDetail() {
    const league = useLeague();
    const { playerId } = useParams();
    const q = useApi(`/${league}/players/${playerId}`);
    return (
        <Query q={q}>
            {({ player: p, splits, gamelog }) => {
                const bio = [["Height", p.height], ["Weight", p.weight], ["Age", p.age], ["Born", p.dob], ["Birthplace", p.birthplace],
                ["Experience", p.experience], ["College", p.college], ["Draft", p.draft], ["Status", p.status]].filter(([, v]) => v);
                return (
                    <div className="space-y-12" data-testid="player-detail-page">
                        <div className="court-lines grid overflow-hidden rounded-xl border border-border md:grid-cols-[320px_1fr]"
                            style={{ background: `linear-gradient(120deg, #${p.team?.color || "C4703F"}45 0%, hsl(var(--card)) 68%)` }}>
                            <div className="relative h-64 md:h-auto">
                                <span className="display absolute left-5 top-2 text-9xl leading-none text-foreground/15">{p.jersey}</span>
                                <Headshot src={p.headshot} name={p.name} className="absolute bottom-0 left-1/2 h-60 w-72 -translate-x-1/2 !bg-transparent" />
                            </div>
                            <div className="p-6 sm:p-8">
                                <p className="eyebrow mb-2">{[p.position_name, p.jersey && `#${p.jersey}`].filter(Boolean).join(" · ")}</p>
                                <h1 className="display text-4xl leading-[0.95] text-foreground sm:text-5xl lg:text-6xl" data-testid="player-name">{p.name}</h1>
                                {p.team && (
                                    <Link to={`/${league}/teams/${p.team.id}`} data-testid="player-team-link" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-foreground/90 hover:text-orange-500">
                                        <TeamLogo src={p.team.logo} size={22} />{p.team.name}
                                    </Link>
                                )}
                                <Link to={`/${league}/compare?a=${p.id}`} data-testid="player-compare-link"
                                    className="mono ml-4 inline-flex items-center gap-2 rounded-full border border-border bg-background/70 px-4 py-2 text-xs font-bold uppercase tracking-widest text-foreground transition-colors hover:border-orange-500/50">
                                    <Scale className="h-4 w-4" />Compare
                                </Link>
                                {p.summary?.stats?.length > 0 && (
                                    <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="player-season-stats">
                                        {p.summary.stats.map((s) => (
                                            <div key={s.label} className="rounded-lg border border-border bg-background/70 p-4">
                                                <p className="mono text-[11px] uppercase tracking-widest text-muted-foreground">{s.label}</p>
                                                <p className="digits text-3xl">{s.value}</p>
                                                {s.rank && <p className="text-[11px] text-muted-foreground">{s.rank}</p>}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        <section>
                            <SectionTitle eyebrow="Back of the card" title="Bio" />
                            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5" data-testid="player-bio">
                                {bio.map(([k, v]) => (
                                    <div key={k} className="surface p-4"><p className="mono text-[11px] uppercase tracking-widest text-muted-foreground">{k}</p><p className="mt-1 text-sm font-semibold text-foreground">{v}</p></div>
                                ))}
                            </div>
                        </section>

                        {splits && (
                            <section>
                                <SectionTitle eyebrow="Per game" title="Season & career" />
                                <StatTable labels={splits.labels} first="Split" testid="player-splits-table" rows={splits.rows.map((r) => ({ head: r.name, stats: r.stats }))} />
                            </section>
                        )}
                        {gamelog?.rows?.length > 0 && (
                            <section>
                                <SectionTitle eyebrow="Game log" title="Recent games" />
                                <StatTable labels={gamelog.labels} first="Game" testid="player-gamelog-table" rows={gamelog.rows.map((r) => ({
                                    head: <Link to={`/${league}/games/${r.game_id}`} className="hover:text-orange-400">
                                        {[r.date && dayjs(r.date).format("MMM D"), r.at_vs, r.opponent, r.result, r.score].filter(Boolean).join(" ") || "Box score"}
                                    </Link>,
                                    stats: r.stats,
                                }))} />
                            </section>
                        )}
                    </div>
                );
            }}
        </Query>
    );
}
