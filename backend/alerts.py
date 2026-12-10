"""Game alerts: tip-off reminders and final scores for followed teams, sent by the scheduled job."""
import asyncio
import logging
from datetime import datetime, timedelta, timezone
from html import escape
from zoneinfo import ZoneInfo

from pymongo.errors import DuplicateKeyError

try:
    from backend import espn, mailer
except ModuleNotFoundError:
    import espn
    import mailer

logger = logging.getLogger(__name__)
REMINDER_WINDOW = timedelta(minutes=60)
FINAL_WINDOW = timedelta(hours=12)
MAX_ATTEMPTS = 3
ET = ZoneInfo("America/New_York")


def _start(game: dict) -> datetime | None:
    try:
        return datetime.fromisoformat((game.get("date") or "").replace("Z", "+00:00"))
    except ValueError:
        return None


def classify(game: dict, now: datetime, alerts_since: str | None) -> str | None:
    start = _start(game)
    if start is None:
        return None
    if game.get("state") == "pre" and timedelta(0) < start - now <= REMINDER_WINDOW:
        return "reminder"
    if game.get("state") == "post" and now - start <= FINAL_WINDOW:
        # no final scores for games that tipped off before the fan switched alerts on
        if alerts_since and start.isoformat() < alerts_since:
            return None
        return "final"
    return None


def _wrap(title: str, lines: list[str], link: str | None) -> str:
    brand = escape(mailer.EMAIL_FROM_NAME)
    button = (f'<p style="margin:24px 0 0"><a href="{escape(link, quote=True)}" style="background:#FF5E1E;color:#ffffff;'
              f'text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:8px;display:inline-block">'
              f'Open game page</a></p>') if link else ""
    body = "".join(f'<p style="margin:0 0 10px;font-size:15px;line-height:1.5;color:#d4d4d8">{l}</p>' for l in lines)
    return (f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#08090C">'
            f'<tr><td align="center" style="padding:24px"><table role="presentation" width="560" cellpadding="0" '
            f'cellspacing="0" style="max-width:560px;background:#13161F;border:1px solid #222736;border-radius:12px">'
            f'<tr><td style="padding:28px;font-family:Arial,Helvetica,sans-serif">'
            f'<p style="margin:0 0 6px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#FF5E1E">{brand}</p>'
            f'<h1 style="margin:0 0 18px;font-size:24px;line-height:1.2;color:#ffffff">{title}</h1>{body}{button}'
            f'<p style="margin:28px 0 0;font-size:12px;line-height:1.5;color:#71717a">Sent by {brand} because game alerts '
            f'are switched on for teams you follow. You can switch them off any time from the Game alerts toggle on the '
            f'site. We never ask for your password or payment details by email.</p>'
            f'</td></tr></table></td></tr></table>')


def render(kind: str, league: str, game: dict, base_url: str | None) -> tuple[str, str]:
    home, away = game.get("home") or {}, game.get("away") or {}
    hn, an = home.get("name") or "Home", away.get("name") or "Away"
    link = f"{base_url}/{league}/games/{game['id']}" if base_url else None
    where = ", ".join(x for x in [game.get("venue"), game.get("city")] if x)
    if kind == "reminder":
        start = _start(game)
        when = start.astimezone(ET).strftime("%I:%M %p ET").lstrip("0") if start else "soon"
        lines = [f"<strong>{escape(an)}</strong> at <strong>{escape(hn)}</strong> tips off at {escape(when)}."]
        records = " · ".join(f"{escape(t.get('short') or t.get('name') or '')} {escape(t['record'])}"
                             for t in (away, home) if t.get("record"))
        if records:
            lines.append(records)
        if where:
            lines.append(escape(where))
        if game.get("broadcast"):
            lines.append(f"Watch on {escape(game['broadcast'])}")
        return f"Tip-off soon: {an} at {hn}, {when}", _wrap("Tip-off in under an hour", lines, link)
    win, lose = (home, away) if home.get("winner") else (away, home)
    wn, ln = win.get("name") or "", lose.get("name") or ""
    lines = [f"<strong>{escape(wn)} {escape(str(win.get('score') or ''))}</strong>, "
             f"{escape(ln)} {escape(str(lose.get('score') or ''))}"]
    for t in (win, lose):
        lead = t.get("leader") or {}
        if lead.get("name"):
            lines.append(f"{escape(t.get('abbr') or '')}: {escape(lead['name'])} {escape(str(lead.get('value') or ''))} "
                         f"{escape(lead.get('label') or 'PTS')}")
    if where:
        lines.append(escape(where))
    subject = f"Final: {win.get('short') or wn} {win.get('score')}, {lose.get('short') or ln} {lose.get('score')}"
    return subject, _wrap("Final score", lines, link)


async def _claim(db, key: dict) -> bool:
    try:
        await db.alert_log.insert_one({**key, "status": "sending", "attempts": 1, "at": datetime.now(timezone.utc)})
        return True
    except DuplicateKeyError:
        res = await db.alert_log.update_one({**key, "status": "failed", "attempts": {"$lt": MAX_ATTEMPTS}},
                                            {"$set": {"status": "sending"}, "$inc": {"attempts": 1}})
        return res.modified_count == 1


async def run(db, base_url: str | None) -> dict:
    now = datetime.now(timezone.utc)
    users = await db.users.find(
        {"alerts": True, "email": {"$nin": [None, ""]}, "favorites.0": {"$exists": True}},
        {"_id": 0, "user_id": 1, "email": 1, "favorites": 1, "alerts_since": 1}).to_list(5000)
    stats = {"users": len(users), "sent": 0, "skipped_test": 0, "failed": 0}
    games: dict[str, list[dict]] = {}
    for league in {f["league"] for u in users for f in u["favorites"]}:
        slug = (espn.LEAGUES.get(league) or {}).get("slug")
        if not slug:
            continue
        days = [(espn.today_et() + timedelta(days=o)).strftime("%Y%m%d") for o in (-1, 0, 1)]
        res = await asyncio.gather(*[espn.scoreboard(slug, d) for d in days], return_exceptions=True)
        games[league] = list({g["id"]: g for r in res if isinstance(r, list) for g in r}.values())
    for u in users:
        for league, league_games in games.items():
            ids = {f["team_id"] for f in u["favorites"] if f["league"] == league}
            for g in league_games:
                if not ({(g.get("home") or {}).get("id"), (g.get("away") or {}).get("id")} & ids):
                    continue
                kind = classify(g, now, u.get("alerts_since"))
                if not kind:
                    continue
                key = {"user_id": u["user_id"], "game_id": g["id"], "kind": kind}
                team_ids = [t for t in ((g.get("home") or {}).get("id"), (g.get("away") or {}).get("id")) if t in ids]
                still_on = await db.users.count_documents({
                    "user_id": u["user_id"], "alerts": True,
                    "favorites": {"$elemMatch": {"league": league, "team_id": {"$in": team_ids}}}}, limit=1)
                if not still_on or not await _claim(db, key):
                    continue
                if u["email"].endswith("@example.com"):
                    await db.alert_log.update_one(key, {"$set": {"status": "skipped_test"}})
                    stats["skipped_test"] += 1
                    continue
                subject, html = render(kind, league, g, base_url)
                try:
                    await mailer.send_email(to=u["email"], subject=subject, html=html)
                    await db.alert_log.update_one(key, {"$set": {"status": "sent"}})
                    stats["sent"] += 1
                except Exception as exc:
                    logger.warning("alert send failed for %s: %s", u["user_id"], exc)
                    await db.alert_log.update_one(key, {"$set": {"status": "failed"}})
                    stats["failed"] += 1
    logger.info("game alerts run: %s", stats)
    return stats
