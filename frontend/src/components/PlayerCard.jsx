import { Link } from "react-router-dom";
import { Headshot } from "@/components/bits";

export default function PlayerCard({ player: p, league, color }) {
    return (
        <Link to={`/${league}/players/${p.id}`} data-testid={`player-profile-card-${p.id}`}
            className="surface surface-hover group relative block overflow-hidden">
            <div className="relative h-44 overflow-hidden" style={{ background: `linear-gradient(160deg, #${color || "C4703F"}55 0%, hsl(var(--card)) 88%)` }}>
                <span className="display absolute left-3 top-1 text-7xl leading-none text-foreground/15">{p.jersey ?? ""}</span>
                <Headshot src={p.headshot} name={p.name} className="absolute bottom-0 right-0 h-40 w-48 !bg-transparent" />
            </div>
            <div className="border-t-2 border-dashed border-border p-4">
                <p className="display truncate text-xl leading-tight text-foreground group-hover:text-orange-500">{p.name}</p>
                <p className="mono mt-1 text-[11px] uppercase tracking-widest text-orange-600 dark:text-orange-500">{[p.position, p.jersey && `#${p.jersey}`].filter(Boolean).join(" · ")}</p>
                <p className="mt-2 text-xs text-muted-foreground">{[p.height, p.weight, p.age && `${p.age} yrs`].filter(Boolean).join(" · ")}</p>
                {p.injury && <p className="mono mt-2 text-[10px] font-bold uppercase tracking-widest text-red-500 dark:text-red-400">{p.injury}</p>}
            </div>
        </Link>
    );
}
