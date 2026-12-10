import { useState } from "react";
import { Link } from "react-router-dom";
import { useApi, useLeague, useFavorites, } from "@/lib/api";
import { PageHeader, Query, TeamLogo, Empty, FollowButton } from "@/components/bits";
import { Input } from "@/components/ui/input";

export default function Teams() {
    const league = useLeague();
    const q = useApi(`/${league}/teams`);
    const [filter, setFilter] = useState("");
    const { isFav, toggle, busy } = useFavorites();
    return (
        <div data-testid="teams-page">
            <PageHeader eyebrow="Franchises & programs" title="Teams">
                <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter teams" data-testid="teams-filter-input" className="w-full sm:w-64" />
            </PageHeader>
            <Query q={q} empty="No teams found.">
                {(teams) => {
                    const match = teams.filter((t) => (t.name || "").toLowerCase().includes(filter.toLowerCase()));
                    const list = [...match.filter((t) => isFav(league, t.id)), ...match.filter((t) => !isFav(league, t.id))];
                    if (!list.length) return <Empty>No teams match "{filter}".</Empty>;
                    return (
                        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5" data-testid="teams-grid">
                            {list.map((t) => (
                                <div key={t.id} className="relative">
                                    <Link to={`/${league}/teams/${t.id}`} data-testid={`team-card-${t.id}`}
                                        className="surface surface-hover relative block h-full overflow-hidden p-5">
                                        <span className="absolute inset-x-0 top-0 h-1" style={{ background: `#${t.color || "FF5E1E"}` }} />
                                        <TeamLogo src={t.logo} size={56} alt={t.name} />
                                        <p className="mono mt-4 text-[11px] uppercase tracking-widest text-muted-foreground">{t.location}</p>
                                        <p className="display text-2xl leading-tight text-foreground">{t.short}</p>
                                    </Link>
                                    <div className="absolute right-3 top-4">
                                        <FollowButton compact on={isFav(league, t.id)} onClick={() => toggle(league, t)} testid={`team-follow-${t.id}`} disabled={busy} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    );
                }}
            </Query>
        </div>
    );
}
