import { useState } from "react";
import { useApi, useLeague, LEAGUES } from "@/lib/api";
import { PageHeader, Query, Empty } from "@/components/bits";
import StandingsTable from "@/components/StandingsTable";
import { Input } from "@/components/ui/input";

export default function Standings() {
  const league = useLeague();
  const leagueName = LEAGUES.find((l) => l.key === league)?.name || league.toUpperCase();
  const q = useApi(`/${league}/standings`);
  const [filter, setFilter] = useState("");

  return (
    <div data-testid="standings-page">
      <PageHeader eyebrow={`${leagueName} table`} title="Standings">
        {q.data && q.data.length > 2 && (
          <Input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter conference or team"
            data-testid="standings-filter-input"
            className="w-full sm:w-64"
          />
        )}
      </PageHeader>

      {league === "nba" && (
        <div className="mb-6 flex flex-wrap items-center gap-5 text-xs text-muted-foreground">
          <span className="mono flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FF5E1E]" /> Top 6: Playoffs
          </span>
          <span className="mono flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500 dark:bg-amber-400" /> 7-10: Play-In
          </span>
        </div>
      )}

      <Query q={q} empty="Standings are not available for this league right now.">
        {(groups) => {
          const term = filter.trim().toLowerCase();
          const filtered = term
            ? groups.filter(
                (g) =>
                  (g.name || "").toLowerCase().includes(term) ||
                  g.entries.some((e) => (e.team?.name || "").toLowerCase().includes(term)),
              )
            : groups;

          if (!filtered.length) return <Empty>No conferences or teams match &quot;{filter}&quot;.</Empty>;

          return (
            <div className="space-y-8">
              {filtered.map((group) => (
                <StandingsTable key={group.name} group={group} league={league} />
              ))}
            </div>
          );
        }}
      </Query>
    </div>
  );
}
