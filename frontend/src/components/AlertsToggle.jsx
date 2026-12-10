import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/components/auth/AuthProvider";
import { toast } from "sonner";
import { BellRing, BellOff } from "lucide-react";
import { useAuthed, errMsg } from "@/lib/api";
import { Switch } from "@/components/ui/switch";

export default function AlertsToggle() {
    const { isSignedIn, userId } = useAuth();
    const call = useAuthed();
    const qc = useQueryClient();
    const key = ["alerts", userId];
    const q = useQuery({ queryKey: key, queryFn: () => call("get", "/alerts"), enabled: !!isSignedIn, gcTime: 0 });
    if (!isSignedIn || !q.data) return null;
    const { enabled, email } = q.data;
    const change = async (on) => {
        try {
            qc.setQueryData(key, await call("put", "/alerts", { enabled: on }));
            toast.success(on ? `Game alerts on. Emails go to ${email}` : "Game alerts off");
        } catch (e) { toast.error(errMsg(e)); }
    };
    const Icon = enabled ? BellRing : BellOff;
    return (
        <label className="flex cursor-pointer items-center gap-3 rounded-full border border-border bg-card py-1.5 pl-3 pr-2 text-sm text-foreground"
            title={email ? `Tip-off reminder and final score emails to ${email}` : "Game alert emails"} data-testid="game-alerts-toggle">
            <Icon className={`h-4 w-4 ${enabled ? "text-amber-500 dark:text-amber-400" : "text-muted-foreground"}`} />
            <span className="font-semibold">Game alerts</span>
            <span className="hidden text-xs text-muted-foreground sm:inline" data-testid="game-alerts-status">{enabled ? `to ${email}` : "email reminders off"}</span>
            <Switch checked={enabled} onCheckedChange={change} data-testid="game-alerts-switch" />
        </label>
    );
}
