import { useState } from "react";
import { Loader2, CircleOff, TriangleAlert, User, RotateCw, Star } from "lucide-react";
import { errMsg } from "@/lib/api";

export const TeamLogo = ({ src, size = 32, alt = "" }) => {
    const [bad, setBad] = useState(false);
    if (!src || bad) return <span className="inline-block shrink-0 rounded-full bg-secondary" style={{ width: size, height: size }} />;
    return <img src={src} alt={alt} loading="lazy" onError={() => setBad(true)} className="shrink-0 object-contain" style={{ width: size, height: size }} />;
};

export const Headshot = ({ src, name, className = "" }) => {
    const [bad, setBad] = useState(false);
    if (!src || bad) return <div className={`flex items-center justify-center bg-secondary text-muted-foreground ${className}`}><User className="h-1/2 w-1/2" /></div>;
    return <img src={src} alt={name} loading="lazy" onError={() => setBad(true)} className={`object-cover object-top ${className}`} />;
};

export const PageHeader = ({ eyebrow, title, children }) => (
    <div className="court-lines mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
            <p className="eyebrow mb-2">{eyebrow}</p>
            <h1 className="display text-4xl leading-[0.95] text-foreground sm:text-5xl" data-testid="page-title">{title}</h1>
        </div>
        {children}
    </div>
);

export const SectionTitle = ({ eyebrow, title, action }) => (
    <div className="mb-5 flex items-end justify-between gap-4">
        <div>
            {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
            <h2 className="display text-2xl text-foreground sm:text-3xl">{title}</h2>
        </div>
        {action}
    </div>
);

export const Loading = ({ label = "Loading live data" }) => (
    <div className="flex items-center justify-center gap-3 py-16 text-muted-foreground" data-testid="loading-state">
        <Loader2 className="h-5 w-5 animate-spin text-[#FF5E1E]" /><span className="mono text-xs uppercase tracking-widest">{label}</span>
    </div>
);

export const Empty = ({ children }) => (
    <div className="surface flex flex-col items-center gap-3 p-10 text-center text-muted-foreground" data-testid="empty-state">
        <CircleOff className="h-6 w-6 text-muted-foreground/60" /><p className="text-sm">{children}</p>
    </div>
);

export const ErrorBox = ({ error, onRetry }) => (
    <div className="surface flex flex-wrap items-center gap-3 border-red-500/40 p-6 text-sm text-red-600 dark:text-red-300" data-testid="error-state">
        <TriangleAlert className="h-5 w-5 shrink-0" /><span className="flex-1">{errMsg(error)}</span>
        {onRetry && (
            <button onClick={() => onRetry()} data-testid="error-retry-button"
                className="mono flex items-center gap-2 rounded-lg border border-red-500/40 px-3 py-1.5 text-xs font-bold uppercase tracking-widest text-red-600 transition-colors hover:bg-red-500/10 dark:text-red-200">
                <RotateCw className="h-3.5 w-3.5" />Retry
            </button>
        )}
    </div>
);

export const FollowButton = ({ on, onClick, testid, compact = false, disabled = false }) => (
    <button onClick={onClick} disabled={disabled} data-testid={testid} aria-pressed={on} title={on ? "Unfollow team" : "Follow team"}
        className={`mono flex items-center gap-2 rounded-full border text-xs font-bold uppercase tracking-widest transition-colors disabled:opacity-60 ${compact ? "p-2" : "px-4 py-2"} ${on ? "border-amber-500/60 bg-amber-500/15 text-amber-600 dark:border-amber-400/60 dark:bg-amber-400/10 dark:text-amber-400" : "border-border bg-background/70 text-muted-foreground hover:border-orange-500/50 hover:text-foreground"}`}>
        <Star className={`h-4 w-4 ${on ? "fill-amber-500 dark:fill-amber-400" : ""}`} />{!compact && (on ? "Following" : "Follow")}
    </button>
);

export const Query = ({ q, empty, children }) => {
    if (q.isLoading) return <Loading />;
    if (q.isError) return <ErrorBox error={q.error} onRetry={q.refetch} />;
    const d = q.data;
    if (empty && (!d || (Array.isArray(d) && !d.length))) return <Empty>{empty}</Empty>;
    return children(d);
};
