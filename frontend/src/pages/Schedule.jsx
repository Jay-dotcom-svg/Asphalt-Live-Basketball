import dayjs from "dayjs";
import { useApi, useLeague } from "@/lib/api";
import { PageHeader, Query } from "@/components/bits";
import { GameGrid } from "@/components/GameCard";

export default function Schedule() {
    const league = useLeague();
    const q = useApi(`/${league}/games`, { kind: "upcoming" });
    return (
        <div data-testid="schedule-page">
            <PageHeader eyebrow="Next seven days" title="Upcoming fixtures" />
            <Query q={q} empty="No fixtures scheduled in the next seven days. This league may be out of season.">
                {(games) => {
                    const byDay = {};
                    games.forEach((g) => { const k = dayjs(g.date).format("YYYY-MM-DD"); (byDay[k] = byDay[k] || []).push(g); });
                    return (
                        <div className="space-y-12">
                            {Object.entries(byDay).map(([k, list]) => (
                                <section key={k} data-testid={`schedule-day-${k}`}>
                                    <h2 className="display mb-4 flex items-baseline gap-3 text-2xl text-foreground">
                                        {dayjs(k).format("dddd")}<span className="mono text-xs tracking-widest text-orange-600 dark:text-orange-500">{dayjs(k).format("MMM D")} · {list.length} games</span>
                                    </h2>
                                    <GameGrid games={list} league={league} />
                                </section>
                            ))}
                        </div>
                    );
                }}
            </Query>
        </div>
    );
}
