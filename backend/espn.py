"""Single adapter for the live basketball feed (ESPN public JSON)."""
import asyncio
import contextvars
import json
import time
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import httpx
from fastapi import HTTPException

SITE = "https://site.api.espn.com/apis/site/v2/sports/basketball"
STAND = "https://site.api.espn.com/apis/v2/sports/basketball"
WEB = "https://site.web.api.espn.com/apis/common/v3"

LEAGUES = {
    "nba": {"slug": "nba", "name": "NBA"},
    "wnba": {"slug": "wnba", "name": "WNBA"},
    "ncaam": {"slug": "mens-college-basketball", "name": "NCAA Men"},
    "ncaaw": {"slug": "womens-college-basketball", "name": "NCAA Women"},
}

STAND_KEYS = {"wins", "losses", "winpercent", "gamesbehind", "home", "road", "lasttengames", "streak",
              "pointdifferential", "playoffseed"}

_client = httpx.AsyncClient(timeout=15, headers={"User-Agent": "Mozilla/5.0"})
_cache: dict = {}
_inflight: dict[str, asyncio.Task] = {}
# Per-request holder; fetch() records when it had to serve an expired snapshot.
feed_state: contextvars.ContextVar = contextvars.ContextVar("feed_state", default=None)


async def close_client() -> None:
    await _client.aclose()


async def _fetch_once(url: str, params: dict | None, transform):
    r = await _client.get(url, params=params)
    r.raise_for_status()
    data = r.json()
    return transform(data) if transform else data


async def fetch(url: str, params: dict | None = None, ttl: int = 60, transform=None):
    key = url + json.dumps(params or {}, sort_keys=True)
    hit = _cache.get(key)
    now = time.time()
    if hit and hit[0] > now:
        return hit[1]
    task = _inflight.get(key)
    owner = task is None
    if owner:
        task = asyncio.create_task(_fetch_once(url, params, transform))
        _inflight[key] = task
    try:
        data = await asyncio.shield(task)
    except Exception:
        if hit:
            holder = feed_state.get()
            if holder is not None:
                holder["stale_since"] = min(holder.get("stale_since", hit[2]), hit[2])
            return hit[1]
        raise HTTPException(status_code=502, detail="Live data provider is unavailable right now")
    finally:
        if owner and _inflight.get(key) is task:
            _inflight.pop(key, None)
    if owner:
        if len(_cache) > 400:
            for k in [k for k, v in _cache.items() if v[0] < now]:
                _cache.pop(k, None)
            if len(_cache) > 400:
                _cache.clear()
        _cache[key] = (now + ttl, data, now)
    return data


def _logo(t: dict):
    return t.get("logo") or ((t.get("logos") or [{}])[0].get("href"))


def norm_team(t: dict) -> dict:
    return {
        "id": t.get("id"),
        "name": t.get("displayName") or t.get("name"),
        "short": t.get("shortDisplayName") or t.get("name"),
        "abbr": t.get("abbreviation"),
        "location": t.get("location"),
        "color": t.get("color"),
        "logo": _logo(t),
    }


def _side(c: dict) -> dict:
    score = c.get("score")
    if isinstance(score, dict):
        score = score.get("displayValue")
    recs = c.get("records") or c.get("record") or []
    record = next((r.get("summary") or r.get("displayValue") for r in recs if isinstance(r, dict)), None)
    leader = None
    for cat in c.get("leaders") or []:
        if cat.get("name") in ("points", "pointsPerGame") and cat.get("leaders"):
            top = cat["leaders"][0]
            leader = {"name": (top.get("athlete") or {}).get("shortName"), "value": top.get("displayValue"),
                      "label": cat.get("abbreviation") or "PTS"}
            break
    return {
        **norm_team(c.get("team") or {}),
        "score": score,
        "winner": c.get("winner"),
        "record": record,
        "leader": leader,
        "linescores": [ls.get("displayValue") or str(ls.get("value", "")) for ls in c.get("linescores") or []],
    }


BROADCAST_WATCH_URLS = [
    ("espn", "https://www.espn.com/watch/"),
    ("abc", "https://www.espn.com/watch/"),
    ("sec network", "https://www.espn.com/watch/"),
    ("acc network", "https://www.espn.com/watch/"),
    ("longhorn", "https://www.espn.com/watch/"),
    ("nba tv", "https://www.nba.com/watch/league-pass-stream"),
    ("league pass", "https://www.nba.com/watch/league-pass-stream"),
    ("wnba", "https://leaguepass.wnba.com/"),
    ("prime", "https://www.amazon.com/gp/video/storefront/"),
    ("amazon", "https://www.amazon.com/gp/video/storefront/"),
    ("peacock", "https://www.peacocktv.com/sports/nba"),
    ("nbc", "https://www.peacocktv.com/sports/nba"),
    ("tnt", "https://www.max.com/sports"),
    ("trutv", "https://www.max.com/sports"),
    ("tbs", "https://www.max.com/sports"),
    ("max", "https://www.max.com/sports"),
    ("cbs", "https://www.paramountplus.com/live-tv/"),
    ("paramount", "https://www.paramountplus.com/live-tv/"),
    ("fox", "https://www.foxsports.com/live"),
    ("fs1", "https://www.foxsports.com/live"),
    ("fs2", "https://www.foxsports.com/live"),
    ("btn", "https://www.foxsports.com/live"),
]

LEAGUE_WATCH_URLS = {
    "nba": "https://www.nba.com/watch",
    "wnba": "https://leaguepass.wnba.com/",
    "mens-college-basketball": "https://www.espn.com/watch/",
    "womens-college-basketball": "https://www.espn.com/watch/",
}


def _game_links(e: dict, bcast: str | None, slug: str | None, state: str | None) -> tuple[str | None, str | None]:
    links = e.get("links") or []
    gamecast = next(
        (l.get("href") for l in links if l.get("href") and ({"summary", "desktop"} & set(l.get("rel") or []))),
        None,
    )
    if not gamecast and e.get("id") and slug:
        gamecast = f"https://www.espn.com/{slug}/game/_/gameId/{e['id']}"

    watch = next(
        (
            l.get("href")
            for l in links
            if l.get("href") and ("watch" in (l.get("rel") or []) or "watch" in (l.get("text") or "").lower())
        ),
        None,
    )
    if not watch and bcast:
        low = bcast.lower()
        watch = next((url for key, url in BROADCAST_WATCH_URLS if key in low), None)
    if not watch and state != "post" and slug:
        watch = LEAGUE_WATCH_URLS.get(slug)
    return gamecast, watch


def norm_game(e: dict, slug: str | None = None) -> dict:
    comp = (e.get("competitions") or [{}])[0]
    sides = {c.get("homeAway"): _side(c) for c in comp.get("competitors") or []}
    st = ((comp.get("status") or e.get("status") or {}).get("type")) or {}
    state = st.get("state")
    venue = comp.get("venue") or {}
    addr = venue.get("address") or {}
    bcast = next((n for b in comp.get("broadcasts") or [] for n in (b.get("names") or [])), None)
    gamecast_url, watch_url = _game_links(e, bcast, slug, state)
    return {
        "id": e.get("id"),
        "date": e.get("date") or comp.get("date"),
        "name": e.get("name"),
        "short_name": e.get("shortName"),
        "state": state,
        "detail": st.get("shortDetail") or st.get("description"),
        "venue": venue.get("fullName"),
        "city": ", ".join(x for x in [addr.get("city"), addr.get("state")] if x) or None,
        "broadcast": bcast,
        "gamecast_url": gamecast_url,
        "watch_url": watch_url,
        "home": sides.get("home"),
        "away": sides.get("away"),
    }


def _sb_params(slug: str, date: str | None) -> dict:
    p = {"limit": 300}
    if "college" in slug:
        p["groups"] = 50
    if date:
        p["dates"] = date
    return p


def today_et() -> datetime:
    return datetime.now(ZoneInfo("America/New_York"))


async def scoreboard(slug: str, date: str | None = None) -> list[dict]:
    today = today_et().strftime("%Y%m%d")
    yesterday = (today_et() - timedelta(days=1)).strftime("%Y%m%d")  # late games can still be live
    ttl = 45 if (date is None or date >= yesterday and date <= today) else (3600 if date < today else 600)
    data = await fetch(f"{SITE}/{slug}/scoreboard", _sb_params(slug, date), ttl)
    return [norm_game(e, slug) for e in data.get("events") or []]


async def games_window(slug: str, kind: str) -> list[dict]:
    base = today_et()
    offsets = range(0, -4, -1) if kind == "recent" else range(0, 7)
    days = [(base + timedelta(days=o)).strftime("%Y%m%d") for o in offsets]
    results = await asyncio.gather(*[scoreboard(slug, d) for d in days], return_exceptions=True)
    games = [g for r in results if isinstance(r, list) for g in r]
    if kind == "recent":
        games = [g for g in games if g["state"] == "post"]
        if not games:
            games = [g for g in await scoreboard(slug) if g["state"] == "post"]
        return sorted(games, key=lambda g: g["date"] or "", reverse=True)[:30]
    games = [g for g in games if g["state"] == "pre"]
    return sorted(games, key=lambda g: g["date"] or "")[:60]


async def game_summary(slug: str, event_id: str) -> dict:
    d = await fetch(f"{SITE}/{slug}/summary", {"event": event_id}, 45)
    header = d.get("header") or {}
    game = norm_game(
        {"id": header.get("id"), "competitions": header.get("competitions"), "links": header.get("links")},
        slug,
    )
    info = d.get("gameInfo") or {}
    venue = info.get("venue") or {}
    game["venue"] = game["venue"] or venue.get("fullName")
    addr = venue.get("address") or {}
    game["city"] = game["city"] or ", ".join(x for x in [addr.get("city"), addr.get("state")] if x) or None
    game["attendance"] = info.get("attendance")
    box = d.get("boxscore") or {}
    team_stats = [{
        "team": norm_team(t.get("team") or {}),
        "home_away": t.get("homeAway"),
        "stats": [{"label": s.get("label") or s.get("abbreviation"), "value": s.get("displayValue")}
                  for s in t.get("statistics") or []],
    } for t in box.get("teams") or []]
    players = []
    for p in box.get("players") or []:
        block = (p.get("statistics") or [{}])[0]
        rows = []
        for a in block.get("athletes") or []:
            ath = a.get("athlete") or {}
            rows.append({
                "id": ath.get("id"), "name": ath.get("displayName"), "short": ath.get("shortName"),
                "jersey": ath.get("jersey"), "position": (ath.get("position") or {}).get("abbreviation"),
                "starter": a.get("starter"), "dnp": a.get("didNotPlay"), "reason": a.get("reason"),
                "stats": a.get("stats") or [],
            })
        players.append({"team": norm_team(p.get("team") or {}), "labels": block.get("labels") or [],
                        "players": rows, "totals": block.get("totals") or []})
    return {"game": game, "team_stats": team_stats, "boxscore": players}


async def standings(slug: str) -> list[dict]:
    d = await fetch(f"{STAND}/{slug}/standings", None, 900)
    groups = d.get("children") or ([d] if d.get("standings") else [])
    out = []
    for g in groups:
        entries = []
        for e in (g.get("standings") or {}).get("entries") or []:
            stats = {s.get("type"): s.get("displayValue") for s in e.get("stats") or [] if s.get("type") in STAND_KEYS}
            entries.append({"team": norm_team(e.get("team") or {}), "stats": stats})

        def key(x):
            s = x["stats"]
            try:
                seed = int(s.get("playoffseed") or 0)
            except ValueError:
                seed = 0
            try:
                pct = float(s.get("winpercent") or 0)
            except ValueError:
                pct = 0
            return (seed or 999, -pct)
        entries.sort(key=key)
        out.append({"name": g.get("name"), "entries": entries})
    return out


async def news(slug: str, team_ids: list[str] | None = None) -> list[dict]:
    team_ids = list(dict.fromkeys(team_ids or []))[:MAX_NEWS_TEAMS]
    gate = asyncio.Semaphore(8)

    async def one(team_id: str):
        async with gate:
            return await _news(slug, {"limit": 5, "team": team_id}, team_id)
    general, *per_team = await asyncio.gather(
        _news(slug, {"limit": 24}), *[one(t) for t in team_ids], return_exceptions=True)
    if isinstance(general, Exception):
        raise general
    out, seen = [], set()
    lists = [lst for lst in per_team if isinstance(lst, list)]
    mixed = [lst[i] for i in range(5) for lst in lists if i < len(lst)][:80]  # one story per team in turn
    for a in mixed + general:
        if a["id"] not in seen:
            seen.add(a["id"])
            out.append(a)
    return out


MAX_NEWS_TEAMS = 40  # same as the follow limit, so every followed team gets its stories

LEADER_CATS = [("pointsPerGame", "Points", "PPG"), ("reboundsPerGame", "Rebounds", "RPG"),
               ("assistsPerGame", "Assists", "APG")]


def _leaders(slug: str):
    def transform(d: dict) -> list[dict]:
        cats = {c.get("name"): c for c in (d.get("leaders") or {}).get("categories") or []}
        out = []
        for key, title, abbr in LEADER_CATS:
            rows = []
            for l in (cats.get(key) or {}).get("leaders") or []:
                a = l.get("athlete") or {}
                t = l.get("team") or a.get("team") or {}
                rows.append({
                    "id": a.get("id"), "name": a.get("displayName"), "jersey": a.get("jersey"),
                    "position": (a.get("position") or {}).get("abbreviation"),
                    "headshot": (a.get("headshot") or {}).get("href")
                    or f"https://a.espncdn.com/i/headshots/{slug}/players/full/{a.get('id')}.png",
                    "team": norm_team(t) if t else None, "value": l.get("displayValue"),
                })
            out.append({"key": key, "title": title, "abbr": abbr, "leaders": rows})
        season = (d.get("requestedSeason") or d.get("currentSeason") or {})
        return {"season": season.get("displayName"), "categories": out}
    return transform


async def leaders(slug: str) -> dict:
    return await fetch(f"https://site.api.espn.com/apis/site/v3/sports/basketball/{slug}/leaders", None, 1800,
                       transform=_leaders(slug))


async def _news(slug: str, params: dict, team_id: str | None = None) -> list[dict]:
    d = await fetch(f"{SITE}/{slug}/news", params, 300)
    out = []
    for a in d.get("articles") or []:
        out.append({
            "team_id": team_id,
            "id": str(a.get("id")),
            "headline": a.get("headline"),
            "description": a.get("description"),
            "published": a.get("published"),
            "byline": a.get("byline"),
            "image": ((a.get("images") or [{}])[0]).get("url"),
            "url": (((a.get("links") or {}).get("web")) or {}).get("href"),
        })
    return out


async def teams(slug: str) -> list[dict]:
    d = await fetch(f"{SITE}/{slug}/teams", {"limit": 1000}, 6 * 3600)
    try:
        raw = d["sports"][0]["leagues"][0]["teams"]
    except (KeyError, IndexError):
        raw = []
    return sorted([norm_team(t.get("team") or {}) for t in raw], key=lambda t: t["name"] or "")


def norm_player(a: dict) -> dict:
    bp = a.get("birthPlace") or {}
    exp = a.get("experience") or {}
    college = a.get("college") or {}
    return {
        "id": a.get("id"),
        "name": a.get("displayName") or a.get("fullName"),
        "jersey": a.get("jersey"),
        "position": (a.get("position") or {}).get("abbreviation"),
        "position_name": (a.get("position") or {}).get("displayName"),
        "headshot": (a.get("headshot") or {}).get("href"),
        "height": a.get("displayHeight"),
        "weight": a.get("displayWeight"),
        "age": a.get("age"),
        "birthplace": a.get("displayBirthPlace") or bp.get("displayText")
        or ", ".join(x for x in [bp.get("city"), bp.get("state"), bp.get("country")] if x) or None,
        "experience": a.get("displayExperience") or exp.get("displayValue")
        or (f"{exp.get('years')} yrs" if exp.get("years") is not None else None),
        "college": college.get("name") if isinstance(college, dict) else None,
        "status": (a.get("status") or {}).get("name"),
        "injury": ((a.get("injuries") or [{}])[0]).get("status") if a.get("injuries") else None,
    }


async def team_detail(slug: str, team_id: str) -> dict:
    base = f"{SITE}/{slug}/teams/{team_id}"
    info, roster, sched = await asyncio.gather(
        fetch(base, None, 900), fetch(f"{base}/roster", None, 3600), fetch(f"{base}/schedule", None, 600),
        return_exceptions=True)
    if isinstance(info, Exception):
        raise info
    t = info.get("team") or {}
    rec = next((i.get("summary") for i in ((t.get("record") or {}).get("items") or []) if i.get("type") == "total"), None)
    venue = ((t.get("franchise") or {}).get("venue")) or {}
    team = {**norm_team(t), "record": rec, "standing": t.get("standingSummary"), "venue": venue.get("fullName"),
            "alt_color": t.get("alternateColor")}
    players, coach = [], None
    if isinstance(roster, dict):
        raw = roster.get("athletes") or []
        if raw and isinstance(raw[0], dict) and "items" in raw[0]:
            raw = [a for grp in raw for a in grp.get("items") or []]
        players = [norm_player(a) for a in raw]
        c = (roster.get("coach") or [{}])[0] if roster.get("coach") else {}
        coach = " ".join(x for x in [c.get("firstName"), c.get("lastName")] if x) or None
    schedule = [norm_game(e) for e in sched.get("events") or []] if isinstance(sched, dict) else []
    return {"team": team, "coach": coach, "roster": players, "schedule": schedule}


async def player_detail(slug: str, player_id: str) -> dict:
    base = f"{WEB}/sports/basketball/{slug}/athletes/{player_id}"
    info, over = await asyncio.gather(fetch(base, None, 1800), fetch(f"{base}/overview", None, 900),
                                      return_exceptions=True)
    if isinstance(info, Exception):
        raise info
    a = info.get("athlete") or {}
    if not a:
        raise HTTPException(status_code=404, detail="Player not found")
    player = norm_player(a)
    player["team"] = norm_team(a.get("team") or {}) if a.get("team") else None
    player["draft"] = a.get("displayDraft")
    player["dob"] = a.get("displayDOB")
    summ = a.get("statsSummary") or {}
    player["summary"] = {"title": summ.get("displayName"), "stats": [
        {"label": s.get("abbreviation") or s.get("shortDisplayName"), "value": s.get("displayValue"),
         "rank": s.get("rankDisplayValue")} for s in summ.get("statistics") or []]}
    splits, gamelog = None, None
    if isinstance(over, dict):
        st = over.get("statistics") or {}
        if st.get("labels"):
            splits = {"labels": st["labels"], "rows": [{"name": s.get("displayName"), "stats": s.get("stats") or []}
                                                        for s in st.get("splits") or []]}
        gl = over.get("gameLog") or {}
        block = (gl.get("statistics") or [{}])[0]
        events = gl.get("events") or {}
        if block.get("labels"):
            rows = []
            for ev in block.get("events") or []:
                meta = events.get(ev.get("eventId")) or {}
                rows.append({
                    "game_id": ev.get("eventId"), "date": meta.get("gameDate"),
                    "opponent": (meta.get("opponent") or {}).get("abbreviation"), "at_vs": meta.get("atVs"),
                    "result": meta.get("gameResult"), "score": meta.get("score"), "stats": ev.get("stats") or [],
                })
            gamelog = {"labels": block["labels"], "rows": rows}
    return {"player": player, "splits": splits, "gamelog": gamelog}


async def search(slug: str, q: str) -> dict:
    ql = q.lower().strip()
    all_teams = await teams(slug)
    t_hits = [t for t in all_teams if ql in (t["name"] or "").lower() or ql == (t["abbr"] or "").lower()][:6]
    players = []
    try:
        d = await fetch(f"{WEB}/search", {"query": q, "limit": 25, "type": "player", "sport": "basketball"}, 300)
        for it in d.get("items") or []:
            if it.get("league") == slug:
                players.append({"id": it.get("id"), "name": it.get("displayName"),
                                "headshot": f"https://a.espncdn.com/i/headshots/{slug}/players/full/{it.get('id')}.png"})
    except HTTPException:
        pass
    return {"teams": t_hits, "players": players[:8]}
