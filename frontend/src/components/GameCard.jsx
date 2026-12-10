import { Link } from "react-router-dom";
import dayjs from "dayjs";
import { MapPin, Tv, Star, ExternalLink } from "lucide-react";
import { TeamLogo } from "@/components/bits";

const Side = ({ t, state }) => {
    const dim = state === "post" && !t?.winner;
    return (
        <div className="flex items-center gap-3">
            <TeamLogo src={t?.logo} size={36} alt={t?.name} />
            <div className="min-w-0 flex-1">
                <p className={`display truncate text-xl leading-tight ${dim ? "text-muted-foreground" : "text-foreground"}`}>{t?.short || t?.name}</p>
                <p className="mono text-[11px] text-muted-foreground">{t?.record || "\u00A0"}</p>
            </div>
            {state !== "pre" && <span className={`digits text-3xl ${dim ? "!text-muted-foreground [text-shadow:none]" : ""}`}>{t?.score}</span>}
        </div>
    );
};

export default function GameCard({ game: g, league, fav = false }) {
    const leader = g.home?.leader || g.away?.leader;
    return (
        <div data-testid={`game-card-${g.id}`} className="surface surface-hover flex flex-col justify-between p-5">
            <Link to={`/${league}/games/${g.id}`} className="block flex-1">
                <div className="mb-4 flex items-center justify-between">
                    <span className={`mono flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest ${g.state === "in" ? "text-red-500 dark:text-red-400" : g.state === "post" ? "text-muted-foreground" : "text-orange-600 dark:text-orange-400"}`}>
                        {g.state === "in" && <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />}
                        {g.state === "pre" ? dayjs(g.date).format("ddd, MMM D · h:mm A") : g.detail}
                    </span>
                    <span className="flex items-center gap-2">
                        {fav && <span className="mono flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-amber-600 dark:bg-amber-400/10 dark:text-amber-400" data-testid={`game-following-badge-${g.id}`}><Star className="h-3 w-3 fill-amber-500 dark:fill-amber-400" />Following</span>}
                        {g.state !== "pre" && <span className="mono text-[11px] text-muted-foreground">{dayjs(g.date).format("MMM D")}</span>}
                    </span>
                </div>
                <div className="space-y-3">
                    <Side t={g.away} state={g.state} />
                    <Side t={g.home} state={g.state} />
                </div>
            </Link>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-3 text-xs text-muted-foreground">
                {g.venue && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{g.venue}</span>}
                {g.broadcast && <span className="flex items-center gap-1"><Tv className="h-3 w-3" />{g.broadcast}</span>}
                {g.state !== "post" && g.watch_url && (
                    <a
                        href={g.watch_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid={`game-watch-link-${g.id}`}
                        className="mono ml-auto inline-flex items-center gap-1 rounded-full border border-[#FF5E1E]/40 bg-[#FF5E1E]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#FF5E1E] transition-colors hover:bg-[#FF5E1E] hover:text-white"
                    >
                        {g.state === "in" ? "Watch live" : "Watch"} <ExternalLink className="h-3 w-3" />
                    </a>
                )}
                {g.state !== "pre" && leader?.name && (
                    <span className={`${g.state !== "post" && g.watch_url ? "" : "ml-auto"} text-foreground/80`}>
                        {leader.name} · <b className="text-amber-600 dark:text-amber-400">{leader.value}</b> {leader.label}
                    </span>
                )}
            </div>
        </div>
    );
}

export const GameGrid = ({ games, league, favIds = [] }) => (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-testid="games-grid">
        {games.map((g, i) => <div key={g.id} className="rise" style={{ animationDelay: `${Math.min(i, 9) * 40}ms` }}><GameCard game={g} league={league} fav={favIds.includes(g.home?.id) || favIds.includes(g.away?.id)} /></div>)}
    </div>
);
