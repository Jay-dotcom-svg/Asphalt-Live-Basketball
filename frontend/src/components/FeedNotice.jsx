import { useSyncExternalStore } from "react";
import { useQueryClient, useIsFetching } from "@tanstack/react-query";
import dayjs from "dayjs";
import { TriangleAlert, RotateCw } from "lucide-react";
import { feedStore } from "@/lib/api";

export default function FeedNotice() {
    const feed = useSyncExternalStore(feedStore.subscribe, feedStore.get);
    const qc = useQueryClient();
    const busy = useIsFetching() > 0;
    if (!feed.since && !feed.down) return null;
    const when = feed.since && dayjs(feed.since);
    return (
        <div className="border-b border-amber-500/30 bg-amber-500/10" role="status" data-testid="feed-status-notice">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 text-sm text-amber-800 dark:text-amber-200 sm:px-6 lg:px-8">
                <TriangleAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <p className="flex-1" data-testid="feed-status-text">
                    {when
                        ? <>The live feed is unavailable right now, so <b>scores may be out of date</b>. Last updated {when.isSame(dayjs(), "day") ? when.format("h:mm A") : when.format("MMM D, h:mm A")}.</>
                        : <>Live data is unavailable right now. Some sections may be empty until the feed comes back.</>}
                </p>
                <button onClick={async () => { const t = Date.now(); await qc.invalidateQueries(); feedStore.prune(t); }} disabled={busy} data-testid="feed-retry-button"
                    className="mono flex items-center gap-2 rounded-lg border border-amber-500/50 px-3 py-1.5 text-xs font-bold uppercase tracking-widest text-amber-900 transition-colors hover:bg-amber-500/15 disabled:opacity-60 dark:text-amber-100">
                    <RotateCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />{busy ? "Checking" : "Retry"}
                </button>
            </div>
        </div>
    );
}
