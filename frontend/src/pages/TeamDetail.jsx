import { Link, useParams } from "react-router-dom";
import dayjs from "dayjs";
import { useApi, useLeague, useFavorites } from "@/lib/api";
import { Query, TeamLogo, SectionTitle, Empty, FollowButton } from "@/components/bits";
import PlayerCard from "@/components/PlayerCard";
import AlertsToggle from "@/components/AlertsToggle";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

function ScheduleRow({ g, teamId, league }) {
    const isHome = g.home?.id === teamId;
    const us = isHome ? g.home : g.away;
    const them = isHome ? g.away : g.home;
    const done = g.state === "post";
    return (
        <Link to={`/${league}/games/${g.id}`} data-testid={`team-schedule-game-${g.id}`}
            className="flex items-center gap-4 border-b border-border/60 px-5 py-3 text-sm transition-colors last:border-0 hover:bg-secondary/60">
            <span className="mono w-20 shrink-0 text-xs text-muted-foreground">{dayjs(g.date).format("MMM D")}</span>
            <span className="mono w-6 text-xs text-muted-foreground">{isHome ? "vs" : "@"}</span>
            <TeamLogo src={them?.logo} size={24} />
            <span className="flex-1 truncate font-semibold text-foreground">{them?.name}</span>
            {done ? (
                <span className="mono flex items-center gap-2">
                    <b className={us?.winner ? "text-green-600 dark:text-green-500" : "text-red-500 dark:text-red-400"}>{us?.winner ? "W" : "L"}</b>
                    <span className="text-foreground/80">{us?.score}-{them?.score}</span>
                </span>
            ) : <span className="mono text-xs text-orange-600 dark:text-orange-400">{g.state === "in" ? g.detail : dayjs(g.date).format("h:mm A")}</span>}
        </Link>
    );
}

export default function TeamDetail() {
    const league = useLeague();
    const { teamId } = useParams();
    const q = useApi(`/${league}/teams/${teamId}`);
    const { isFav, toggle, busy } = useFavorites();
    return (
        <Query q={q}>
            {({ team, coach, roster, schedule }) => {
                const past = schedule.filter((g) => g.state === "post").reverse();
                const next = schedule.filter((g) => g.state !== "post");
                return (
                    <div data-testid="team-detail-page">
                        <div className="court-lines mb-10 flex flex-wrap items-center gap-6 rounded-xl border border-border p-6 sm:p-8"
                            style={{ background: `linear-gradient(120deg, #${team.color || "C4703F"}40 0%, hsl(var(--card)) 65%)` }}>
                            <TeamLogo src={team.logo} size={96} alt={team.name} />
                            <div className="flex-1">
                                <p className="eyebrow mb-2">{team.standing || team.location}</p>
                                <h1 className="display text-4xl leading-[0.95] text-foreground sm:text-5xl lg:text-6xl" data-testid="team-name">{team.name}</h1>
                                <p className="mt-3 text-sm text-muted-foreground">{[coach && `Head coach ${coach}`, team.venue].filter(Boolean).join(" · ")}</p>
                                <div className="mt-4 flex flex-wrap items-center gap-3"><FollowButton on={isFav(league, team.id)} onClick={() => toggle(league, team)} testid="team-follow-button" disabled={busy} />{isFav(league, team.id) && <AlertsToggle />}</div>
                            </div>
                            {team.record && <div className="text-right"><p className="mono text-[11px] uppercase tracking-widest text-muted-foreground">Record</p><p className="digits text-5xl" data-testid="team-record">{team.record}</p></div>}
                        </div>

                        <Tabs defaultValue="roster">
                            <TabsList className="mb-6">
                                <TabsTrigger value="roster" data-testid="team-tab-roster">Roster ({roster.length})</TabsTrigger>
                                <TabsTrigger value="results" data-testid="team-tab-results">Results ({past.length})</TabsTrigger>
                                <TabsTrigger value="upcoming" data-testid="team-tab-upcoming">Upcoming ({next.length})</TabsTrigger>
                            </TabsList>
                            <TabsContent value="roster">
                                <SectionTitle eyebrow="Trading cards" title="Roster" />
                                {roster.length ? (
                                    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
                                        {roster.map((p) => <PlayerCard key={p.id} player={p} league={league} color={team.color} />)}
                                    </div>
                                ) : <Empty>Roster is not available for this team.</Empty>}
                            </TabsContent>
                            <TabsContent value="results">
                                {past.length ? <div className="surface">{past.map((g) => <ScheduleRow key={g.id} g={g} teamId={team.id} league={league} />)}</div> : <Empty>No completed games yet this season.</Empty>}
                            </TabsContent>
                            <TabsContent value="upcoming">
                                {next.length ? <div className="surface">{next.map((g) => <ScheduleRow key={g.id} g={g} teamId={team.id} league={league} />)}</div> : <Empty>No upcoming games scheduled.</Empty>}
                            </TabsContent>
                        </Tabs>
                    </div>
                );
            }}
        </Query>
    );
}
