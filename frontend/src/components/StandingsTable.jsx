import { Link } from "react-router-dom";
import { TeamLogo } from "@/components/bits";

const COLS = [
    ["W", "wins"], ["L", "losses"], ["PCT", "winpercent"], ["GB", "gamesbehind"], ["HOME", "home"],
    ["AWAY", "road"], ["L10", "lasttengames"], ["STRK", "streak"], ["DIFF", "pointdifferential"],
];

export default function StandingsTable({ group, league, compact = false, limit }) {
    const cols = compact ? COLS.slice(0, 3) : COLS;
    const rows = limit ? group.entries.slice(0, limit) : group.entries;
    const pro = league === "nba" || league === "wnba";
    return (
        <div className="surface overflow-x-auto" data-testid={`standings-table-${group.name}`}>
            <table className="w-full text-sm">
                <thead>
                    <tr className="mono border-b border-border text-[11px] uppercase tracking-widest text-muted-foreground">
                        <th className="px-4 py-3 text-left">#</th>
                        <th className="px-2 py-3 text-left">{group.name}</th>
                        {cols.map(([l]) => <th key={l} className="px-3 py-3 text-right">{l}</th>)}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((e, i) => {
                        const pip = !pro ? "bg-muted-foreground/40" : league === "nba" ? (i < 6 ? "bg-[#FF5E1E]" : i < 10 ? "bg-amber-500 dark:bg-amber-400" : "bg-muted-foreground/40") : "bg-muted-foreground/40";
                        return (
                            <tr key={e.team.id} className="border-b border-border/60 transition-colors last:border-0 hover:bg-secondary/60" data-testid={`standings-row-${e.team.id}`}>
                                <td className="px-4 py-2.5"><span className="mono flex items-center gap-2 text-muted-foreground"><span className={`h-2 w-2 rounded-full ${pip}`} />{i + 1}</span></td>
                                <td className="px-2 py-2.5">
                                    <Link to={`/${league}/teams/${e.team.id}`} className="flex items-center gap-2.5 font-semibold text-foreground hover:text-orange-500">
                                        <TeamLogo src={e.team.logo} size={22} /><span className="whitespace-nowrap">{compact ? e.team.short : e.team.name}</span>
                                    </Link>
                                </td>
                                {cols.map(([l, k]) => <td key={l} className="mono px-3 py-2.5 text-right text-foreground/80">{e.stats[k] ?? "-"}</td>)}
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
