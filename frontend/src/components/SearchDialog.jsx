import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useApi, LEAGUES } from "@/lib/api";
import { TeamLogo, Headshot } from "@/components/bits";

export default function SearchDialog({ open, onOpenChange, league }) {
    const [text, setText] = useState("");
    const [q, setQ] = useState("");
    useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 300); return () => clearTimeout(t); }, [text]);
    useEffect(() => { if (!open) setText(""); }, [open]);
    const { data, isFetching } = useApi(`/${league}/search`, { q }, { enabled: q.length >= 2 });
    const close = () => onOpenChange(false);
    const name = LEAGUES.find((l) => l.key === league)?.name;
    const none = data && !data.teams.length && !data.players.length;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="top-[20%] translate-y-0 border-border bg-card p-0 sm:max-w-xl" data-testid="search-dialog">
                <DialogTitle className="sr-only">Search</DialogTitle>
                <DialogDescription className="sr-only">Search teams and players</DialogDescription>
                <div className="flex items-center gap-3 border-b border-border px-5 py-4">
                    <Search className="h-5 w-5 text-[#FF5E1E]" />
                    <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={`Search ${name} teams and players`}
                        data-testid="search-input-field" className="w-full bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground" />
                </div>
                <div className="max-h-[50vh] overflow-y-auto p-3" data-testid="search-results">
                    {q.length < 2 && <p className="p-4 text-sm text-muted-foreground">Type at least two letters.</p>}
                    {q.length >= 2 && isFetching && !data && <p className="p-4 text-sm text-muted-foreground">Searching…</p>}
                    {none && <p className="p-4 text-sm text-muted-foreground" data-testid="search-no-results">No {name} teams or players match "{q}".</p>}
                    {data?.teams.length > 0 && <p className="eyebrow px-3 py-2">Teams</p>}
                    {data?.teams.map((t) => (
                        <Link key={t.id} to={`/${league}/teams/${t.id}`} onClick={close} data-testid={`search-team-${t.id}`}
                            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-foreground transition-colors hover:bg-secondary">
                            <TeamLogo src={t.logo} size={28} />{t.name}
                        </Link>
                    ))}
                    {data?.players.length > 0 && <p className="eyebrow px-3 py-2">Players</p>}
                    {data?.players.map((p) => (
                        <Link key={p.id} to={`/${league}/players/${p.id}`} onClick={close} data-testid={`search-player-${p.id}`}
                            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-foreground transition-colors hover:bg-secondary">
                            <Headshot src={p.headshot} name={p.name} className="h-8 w-8 rounded-full" />{p.name}
                        </Link>
                    ))}
                </div>
            </DialogContent>
        </Dialog>
    );
}
