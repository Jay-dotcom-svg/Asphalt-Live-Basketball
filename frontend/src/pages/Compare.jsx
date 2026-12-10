import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, X } from "lucide-react";
import { useApi, useLeague } from "@/lib/api";
import { PageHeader, Headshot, TeamLogo, Loading, ErrorBox } from "@/components/bits";

const LOWER_IS_BETTER = ["TO", "PF"];

function Picker({ league, slot, onPick }) {
    const [text, setText] = useState("");
    const [q, setQ] = useState("");
    useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 300); return () => clearTimeout(t); }, [text]);
    const { data, isFetching } = useApi(`/${league}/search`, { q }, { enabled: q.length >= 2 });
    return (
        <div className="surface p-5" data-testid={`compare-picker-${slot}`}>
            <p className="eyebrow mb-3">Player {slot.toUpperCase()}</p>
            <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2">
                <Search className="h-4 w-4 text-muted-foreground" />
                <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search a player by name"
                    data-testid={`compare-search-${slot}`} className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground" />
            </div>
            <div className="mt-2 max-h-56 overflow-y-auto">
                {q.length >= 2 && isFetching && !data && <p className="p-3 text-sm text-muted-foreground">Searching…</p>}
                {data && !data.players.length && <p className="p-3 text-sm text-muted-foreground" data-testid={`compare-no-results-${slot}`}>No players match "{q}".</p>}
                {data?.players.map((p) => (
                    <button key={p.id} onClick={() => onPick(p.id)} data-testid={`compare-result-${slot}-${p.id}`}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-secondary">
                        <Headshot src={p.headshot} name={p.name} className="h-8 w-8 rounded-full" />{p.name}
                    </button>
                ))}
            </div>
        </div>
    );
}

function Card({ league, q, slot, onClear }) {
    if (q.isLoading) return <div className="surface"><Loading label="Loading player" /></div>;
    if (q.isError) return <ErrorBox error={q.error} onRetry={q.refetch} />;
    const p = q.data.player;
    return (
        <div className="surface relative overflow-hidden" data-testid={`compare-card-${slot}`}
            style={{ background: `linear-gradient(160deg, #${p.team?.color || "C4703F"}50 0%, hsl(var(--card)) 72%)` }}>
            <button onClick={onClear} data-testid={`compare-clear-${slot}`} title="Choose another player"
                className="absolute right-3 top-3 z-10 rounded-full border border-border bg-background/70 p-1.5 text-muted-foreground transition-colors hover:text-foreground"><X className="h-4 w-4" /></button>
            <div className="relative h-44">
                <span className="display absolute left-4 top-1 text-8xl leading-none text-foreground/15">{p.jersey}</span>
                <Headshot src={p.headshot} name={p.name} className="absolute bottom-0 left-1/2 h-40 w-52 -translate-x-1/2 !bg-transparent" />
            </div>
            <div className="border-t-2 border-dashed border-border p-5 text-center">
                <Link to={`/${league}/players/${p.id}`} className="display text-3xl leading-none text-foreground hover:text-orange-500" data-testid={`compare-name-${slot}`}>{p.name}</Link>
                <p className="mono mt-2 flex items-center justify-center gap-2 text-[11px] uppercase tracking-widest text-muted-foreground">
                    <TeamLogo src={p.team?.logo} size={16} />{[p.team?.abbr, p.position, p.jersey && `#${p.jersey}`].filter(Boolean).join(" · ")}
                </p>
            </div>
        </div>
    );
}

const season = (d) => {
    const rows = d?.splits?.rows || [];
    const row = rows.find((r) => /regular season/i.test(r.name || "")) || rows[0];
    return row ? Object.fromEntries(d.splits.labels.map((l, i) => [l, row.stats[i]])) : {};
};

function Table({ a, b }) {
    const sa = season(a), sb = season(b);
    const labels = [...new Set([...(a.splits?.labels || []), ...(b.splits?.labels || [])])];
    const bio = [["Height", "height"], ["Weight", "weight"], ["Age", "age"], ["Experience", "experience"], ["Draft", "draft"]];
    const Row = ({ label, va, vb, win }) => (
        <div className="grid grid-cols-3 items-center border-b border-border/60 px-5 py-2.5 text-sm last:border-0" data-testid={`compare-row-${label}`}>
            <span className={`mono ${win === "a" ? "font-bold text-amber-600 dark:text-amber-400" : "text-foreground/90"}`}>{va ?? "-"}</span>
            <span className="mono text-center text-[11px] uppercase tracking-widest text-muted-foreground">{label}</span>
            <span className={`mono text-right ${win === "b" ? "font-bold text-amber-600 dark:text-amber-400" : "text-foreground/90"}`}>{vb ?? "-"}</span>
        </div>
    );
    return (
        <div className="space-y-6">
            <div className="surface" data-testid="compare-stats-table">
                <p className="eyebrow border-b border-border px-5 py-3">Season averages</p>
                {!labels.length && <p className="p-5 text-sm text-muted-foreground">Season stats are not available for these players yet.</p>}
                {labels.map((l) => {
                    const [x, y] = [parseFloat(sa[l]), parseFloat(sb[l])];
                    const low = LOWER_IS_BETTER.includes(l);
                    const win = l === "GP" || isNaN(x) || isNaN(y) || x === y ? null : (x > y) !== low ? "a" : "b";
                    return <Row key={l} label={l} va={sa[l]} vb={sb[l]} win={win} />;
                })}
            </div>
            <div className="surface" data-testid="compare-bio-table">
                <p className="eyebrow border-b border-border px-5 py-3">Tale of the tape</p>
                {bio.map(([label, k]) => <Row key={k} label={label} va={a.player[k]} vb={b.player[k]} />)}
            </div>
        </div>
    );
}

export default function Compare() {
    const league = useLeague();
    const [params, setParams] = useSearchParams();
    const ids = { a: params.get("a"), b: params.get("b") };
    const qa = useApi(`/${league}/players/${ids.a}`, undefined, { enabled: !!ids.a });
    const qb = useApi(`/${league}/players/${ids.b}`, undefined, { enabled: !!ids.b });
    const set = (slot, id) => {
        const next = new URLSearchParams(params);
        if (id) next.set(slot, id); else next.delete(slot);
        setParams(next, { replace: true });
    };
    const slotView = (slot, q) => ids[slot]
        ? <Card league={league} q={q} slot={slot} onClear={() => set(slot, null)} />
        : <Picker league={league} slot={slot} onPick={(id) => set(slot, id)} />;

    return (
        <div data-testid="compare-page">
            <PageHeader eyebrow="Head to head" title="Compare players" />
            <div className="grid gap-6 md:grid-cols-2">
                {slotView("a", qa)}
                {slotView("b", qb)}
            </div>
            <div className="mt-8">
                {qa.data && qb.data && ids.a && ids.b
                    ? <Table a={qa.data} b={qb.data} />
                    : <p className="surface p-6 text-center text-sm text-muted-foreground" data-testid="compare-hint">Pick two players to see their season stats side by side. The better number in each row lights up.</p>}
            </div>
        </div>
    );
}
