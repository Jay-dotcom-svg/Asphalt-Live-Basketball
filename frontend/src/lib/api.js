import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import axios from "axios";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/components/auth/AuthProvider";

const BACKEND_URL = (process.env.REACT_APP_BACKEND_URL || "http://localhost:8000").replace(/\/+$/, "");
export const API = `${BACKEND_URL}/api`;

export const LEAGUES = [
  { key: "nba", name: "NBA" },
  { key: "wnba", name: "WNBA" },
  { key: "ncaam", name: "NCAA Men" },
  { key: "ncaaw", name: "NCAA Women" },
];

// Live-feed health per league-data request: a request stays flagged until that same request comes back fresh.
const FEED_RE = /\/api\/(nba|wnba|ncaam|ncaaw)\//;
const flagged = new Map();
let feed = { since: null, down: false };
const listeners = new Set();
const publish = () => {
  const all = [...flagged.values()];
  const stale = all.map((f) => f.since).filter(Boolean);
  const next = { since: stale.length ? Math.min(...stale) : null, down: all.some((f) => f.down) };
  if (next.since === feed.since && next.down === feed.down) return;
  feed = next;
  listeners.forEach((l) => l());
};
const reqKey = (cfg) => `${cfg?.url}?${JSON.stringify(cfg?.params || {})}`;
export const feedStore = {
  subscribe: (l) => { listeners.add(l); return () => listeners.delete(l); },
  get: () => feed,
  // drop flags that a finished retry did not touch (requests no longer on screen)
  prune: (before) => { flagged.forEach((f, k) => f.at < before && flagged.delete(k)); publish(); },
};
axios.interceptors.response.use(
  (res) => {
    if (FEED_RE.test(res.config.url || "")) {
      const s = Number(res.headers["x-feed-stale-since"]);
      if (s) flagged.set(reqKey(res.config), { since: s * 1000, down: false, at: Date.now() });
      else flagged.delete(reqKey(res.config));
      publish();
    }
    return res;
  },
  (err) => {
    const status = err.response?.status;
    if (FEED_RE.test(err.config?.url || "") && (!status || status >= 502)) {
      flagged.set(reqKey(err.config), { since: null, down: true, at: Date.now() });
      publish();
    }
    return Promise.reject(err);
  },
);

export const get = (path, params) => axios.get(`${API}${path}`, { params }).then((r) => r.data);

export const useApi = (path, params, opts = {}) =>
  useQuery({ queryKey: [path, params], queryFn: () => get(path, params), retry: 1, ...opts });

export function useLeague() {
  const seg = useLocation().pathname.split("/")[1];
  return LEAGUES.some((l) => l.key === seg) ? seg : "nba";
}

export function useAuthed() {
  const { getToken } = useAuth();
  return useCallback(
    async (method, path, data) =>
      (await axios({ method, url: `${API}${path}`, data, headers: { Authorization: `Bearer ${await getToken()}` } })).data,
    [getToken],
  );
}

export function useMe() {
  const { isSignedIn, userId } = useAuth();
  const call = useAuthed();
  return useQuery({ queryKey: ["me", userId], gcTime: 0, queryFn: () => call("get", "/me"), enabled: !!isSignedIn, retry: 1 });
}

export function useFavorites() {
  const { isSignedIn, userId } = useAuth();
  const call = useAuthed();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const key = ["favorites", userId];
  const { data } = useQuery({ queryKey: key, queryFn: () => call("get", "/favorites"), enabled: !!isSignedIn, gcTime: 0 });
  const favs = isSignedIn ? data || [] : [];
  const isFav = (league, id) => favs.some((f) => f.league === league && f.team_id === id);
  const [busy, setBusy] = useState(false);
  const toggle = async (league, team) => {
    if (!isSignedIn) {
      toast("Sign in to follow teams");
      return navigate("/sign-in");
    }
    if (busy) return;
    const on = isFav(league, team.id);
    setBusy(true);
    try {
      qc.setQueryData(key, await call(on ? "delete" : "put", `/favorites/${league}/${team.id}`));
      toast.success(on ? `Unfollowed ${team.name}` : `Following ${team.name}`);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return { favs, isFav, toggle, busy, ids: (league) => favs.filter((f) => f.league === league).map((f) => f.team_id) };
}

// Games involving followed teams first, original order otherwise.
// Personalised news covers every followed team.
export const newsTeams = (ids) => (ids.length ? { teams: ids.join(",") } : undefined);

export const favFirst = (games, ids) => {
  if (!ids.length) return games;
  const has = (g) => ids.includes(g.home?.id) || ids.includes(g.away?.id);
  return [...games.filter(has), ...games.filter((g) => !has(g))];
};

export const errMsg = (e) => {
  const d = e?.response?.data?.detail;
  return typeof d === "string" ? d : Array.isArray(d) ? d.map((x) => x.msg).join(", ") : e?.message || "Something went wrong";
};
