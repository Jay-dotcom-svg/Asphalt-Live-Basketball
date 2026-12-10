import { useState, useEffect } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Search, ShieldCheck, CircleDot, LogOut } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { LOGOUT } from "@/constants/testIds/auth";
import { LEAGUES, useLeague, useMe } from "@/lib/api";
import Ticker from "@/components/Ticker";
import FeedNotice from "@/components/FeedNotice";
import SearchDialog from "@/components/SearchDialog";
import ThemeSwitcher from "@/components/ThemeSwitcher";

const NAV = ["scores", "schedule", "standings", "leaders", "news", "teams", "players", "compare"];

export default function Layout() {
    const league = useLeague();
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const [searchOpen, setSearchOpen] = useState(false);
    const { isSignedIn, user, signOut } = useAuth();
    const { data: me } = useMe();
    const section = pathname.split("/")[2];
    const known = LEAGUES.some((l) => l.key === pathname.split("/")[1]);

    useEffect(() => {
        const onKey = (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearchOpen(true); }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    const switchLeague = (key) => navigate(`/${key}${known && NAV.includes(section) ? `/${section}` : ""}`);

    return (
        <div className="min-h-screen">
            <header className="sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur-2xl" data-testid="site-header">
                <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
                    <Link to={`/${league}`} className="flex shrink-0 items-center gap-2" data-testid="brand-logo-link">
                        <CircleDot className="h-6 w-6 text-[#FF5E1E]" />
                        <span className="display text-2xl leading-none text-foreground">Asphalt <span className="text-[#FF5E1E]">&amp;</span> Arena</span>
                    </Link>
                    <nav className="no-scrollbar ml-4 hidden flex-1 items-center gap-1 overflow-x-auto md:flex">
                        {NAV.map((n) => (
                            <NavLink key={n} to={`/${league}/${n}`} data-testid={`nav-${n}-link`}
                                className={({ isActive }) => `display rounded-lg px-3 py-1.5 text-lg tracking-wide transition-colors ${isActive ? "text-[#FF5E1E]" : "text-muted-foreground hover:text-foreground"}`}>
                                {n}
                            </NavLink>
                        ))}
                    </nav>
                    <div className="ml-auto flex items-center gap-2">
                        <ThemeSwitcher />
                        <button onClick={() => setSearchOpen(true)} data-testid="search-open-button"
                            className="flex items-center gap-2 rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-muted-foreground transition-colors hover:border-orange-500/50 hover:text-foreground">
                            <Search className="h-4 w-4" /><span className="hidden sm:inline">Search</span>
                            <kbd className="mono hidden rounded bg-background/60 px-1.5 text-[10px] lg:inline">⌘K</kbd>
                        </button>
                        {me?.role === "admin" && (
                            <Link to="/admin" data-testid="admin-portal-link"
                                className="flex items-center gap-1.5 rounded-lg border border-orange-500/40 px-3 py-2 text-sm font-semibold text-orange-500 transition-colors hover:bg-orange-500/10">
                                <ShieldCheck className="h-4 w-4" /><span className="hidden sm:inline">Admin</span>
                            </Link>
                        )}
                        {!isSignedIn ? (
                            <Link to="/sign-in" data-testid="sign-in-link"
                                className="rounded-lg bg-[#FF5E1E] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-orange-500">Sign in</Link>
                        ) : (
                            <div className="flex items-center gap-2" data-testid="user-menu">
                                <span className="hidden max-w-[140px] truncate rounded-lg border border-border bg-secondary px-3 py-2 text-xs font-semibold text-foreground sm:inline">
                                    {me?.name || user?.name || me?.email || user?.email || "Account"}
                                </span>
                                <button
                                    onClick={() => { signOut(); navigate(`/${league}`); }}
                                    data-testid={LOGOUT.button}
                                    title="Sign out"
                                    className="flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-muted-foreground transition-colors hover:border-orange-500/50 hover:text-foreground"
                                >
                                    <LogOut className="h-4 w-4" />
                                    <span className="hidden sm:inline">Sign out</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
                <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 pb-3 sm:px-6 lg:px-8">
                    <div className="no-scrollbar flex gap-2 overflow-x-auto" data-testid="league-switcher">
                        {LEAGUES.map((l) => (
                            <button key={l.key} onClick={() => switchLeague(l.key)} data-testid={`league-switch-${l.key}`}
                                className={`mono shrink-0 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-widest transition-colors ${league === l.key ? "bg-[#FF5E1E] text-white shadow-lg shadow-orange-500/20" : "bg-secondary text-muted-foreground hover:bg-accent hover:text-foreground"}`}>
                                {l.name}
                            </button>
                        ))}
                    </div>
                </div>
                <nav className="no-scrollbar flex gap-1 overflow-x-auto border-t border-border px-3 py-1.5 md:hidden">
                    {NAV.map((n) => (
                        <NavLink key={n} to={`/${league}/${n}`} data-testid={`mobile-nav-${n}-link`}
                            className={({ isActive }) => `display shrink-0 px-3 py-1 text-base ${isActive ? "text-[#FF5E1E]" : "text-muted-foreground"}`}>{n}</NavLink>
                    ))}
                </nav>
            </header>
            <Ticker league={league} />
            <FeedNotice />
            <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8"><Outlet /></main>
            <footer className="border-t border-border py-8">
                <p className="mx-auto max-w-7xl px-4 text-xs text-muted-foreground sm:px-6 lg:px-8" data-testid="footer-note">
                    Asphalt &amp; Arena — live scores, standings, rosters and headlines are provided by ESPN's public feed and refresh automatically.
                </p>
            </footer>
            <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} league={league} />
        </div>
    );
}
