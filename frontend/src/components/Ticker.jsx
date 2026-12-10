import { Link } from "react-router-dom";
import dayjs from "dayjs";
import { useApi, useFavorites, favFirst } from "@/lib/api";
import { TeamLogo } from "@/components/bits";

const Row = ({ t, dim }) => (
    <div className={`flex items-center justify-between gap-3 ${dim ? "text-muted-foreground" : "text-foreground"}`}>
        <span className="flex items-center gap-1.5 text-xs font-semibold"><TeamLogo src={t?.logo} size={16} />{t?.abbr}</span>
        <span className="mono text-sm font-bold">{t?.score ?? ""}</span>
    </div>
);

export default function Ticker({ league }) {
    const { data } = useApi(`/${league}/scoreboard`, undefined, { refetchInterval: 45000 });
    const { ids } = useFavorites();
    const games = favFirst(data?.games || [], ids(league));
    if (!games.length) return null;
    return (
        <div className="border-b border-border bg-secondary/40" data-testid="scores-ticker">
            <div className="no-scrollbar mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 py-2 sm:px-6 lg:px-8">
                {games.map((g) => (
                    <Link key={g.id} to={`/${league}/games/${g.id}`} data-testid={`ticker-game-${g.id}`}
                        className="w-36 shrink-0 rounded-lg border border-border bg-card px-3 py-2 transition-colors hover:border-orange-500/50">
                        <div className="mono mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            {g.state === "in" && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />}
                            <span className={g.state === "in" ? "text-red-500 dark:text-red-400" : ""}>{g.state === "pre" ? dayjs(g.date).format("ddd h:mm A") : g.detail}</span>
                        </div>
                        <Row t={g.away} dim={g.state === "post" && !g.away?.winner} />
                        <Row t={g.home} dim={g.state === "post" && !g.home?.winner} />
                    </Link>
                ))}
            </div>
        </div>
    );
}
