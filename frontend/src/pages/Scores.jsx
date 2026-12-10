import { useState } from "react";
import dayjs from "dayjs";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useApi, useLeague } from "@/lib/api";
import { PageHeader, Query } from "@/components/bits";
import { GameGrid } from "@/components/GameCard";

export default function Scores() {
    const league = useLeague();
    const [day, setDay] = useState(dayjs().startOf("day"));
    const q = useApi(`/${league}/scoreboard`, { date: day.format("YYYYMMDD") }, { refetchInterval: 45000 });
    const days = [-3, -2, -1, 0, 1, 2, 3].map((o) => day.add(o, "day"));
    const today = dayjs().startOf("day");

    return (
        <div data-testid="scores-page">
            <PageHeader eyebrow="Scoreboard" title="Scores & results" />
            <div className="mb-8 flex items-center gap-2">
                <button onClick={() => setDay(day.subtract(1, "day"))} data-testid="scores-prev-day" className="surface p-2.5 text-foreground transition-colors hover:border-orange-500/50"><ChevronLeft className="h-4 w-4" /></button>
                <div className="no-scrollbar flex flex-1 gap-2 overflow-x-auto">
                    {days.map((d) => {
                        const active = d.isSame(day, "day");
                        return (
                            <button key={d.format()} onClick={() => setDay(d)} data-testid={`scores-day-${d.format("YYYYMMDD")}`}
                                className={`min-w-[84px] flex-1 rounded-lg border px-3 py-2 text-center transition-colors ${active ? "border-[#FF5E1E] bg-[#FF5E1E]/10" : "border-border bg-card hover:border-orange-500/50"}`}>
                                <p className="mono text-[10px] uppercase tracking-widest text-muted-foreground">{d.isSame(today, "day") ? "Today" : d.format("ddd")}</p>
                                <p className={`display text-xl ${active ? "text-[#FF5E1E]" : "text-foreground"}`}>{d.format("MMM D")}</p>
                            </button>
                        );
                    })}
                </div>
                <button onClick={() => setDay(day.add(1, "day"))} data-testid="scores-next-day" className="surface p-2.5 text-foreground transition-colors hover:border-orange-500/50"><ChevronRight className="h-4 w-4" /></button>
            </div>
            <Query q={q}>{(d) => d.games.length
                ? <GameGrid games={d.games} league={league} />
                : <div className="surface p-10 text-center text-sm text-muted-foreground" data-testid="scores-empty">No games on {day.format("dddd, MMMM D")}.</div>}
            </Query>
        </div>
    );
}
