import asyncio
import hmac
import json
import logging
import uuid
import os
from contextlib import asynccontextmanager, suppress
from datetime import datetime, timezone
from pathlib import Path
from typing import Annotated, Optional

from bson import ObjectId
from bson.errors import InvalidId
import certifi
from dotenv import load_dotenv
from fastapi import APIRouter, BackgroundTasks, Depends, FastAPI, HTTPException, Query, Request
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, BeforeValidator, ConfigDict, Field
from pymongo import ASCENDING, DESCENDING, IndexModel, ReturnDocument
from pymongo.errors import DuplicateKeyError, PyMongoError
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

try:
    from backend.auth import DEV_JWT_SECRET, build_auth_router, require_user
    from backend import alerts, espn
except ModuleNotFoundError:
    from auth import DEV_JWT_SECRET, build_auth_router, require_user
    import alerts
    import espn

MONGO_URL = os.environ.get('MONGO_URL', 'mongodb://localhost:27017').strip()
DB_NAME = os.environ.get('DB_NAME', 'asphalt_arena').strip()
_mongo_kwargs = {"serverSelectionTimeoutMS": 5000}
if MONGO_URL.startswith("mongodb+srv://") or "tls=true" in MONGO_URL.lower() or "ssl=true" in MONGO_URL.lower():
    _mongo_kwargs["tlsCAFile"] = certifi.where()
client = AsyncIOMotorClient(MONGO_URL, **_mongo_kwargs)
db = client[DB_NAME]

INDEXES: dict[str, list[IndexModel]] = {
    "users": [IndexModel([("user_id", ASCENDING)], name="user_id", unique=True),
              IndexModel([("email", ASCENDING)], name="email_unique", unique=True, sparse=True),
              IndexModel([("role", ASCENDING)], name="role")],
    "cron_runs": [IndexModel([("run_id", ASCENDING)], name="run_id", unique=True),
                  IndexModel([("at", ASCENDING)], name="at_ttl", expireAfterSeconds=7 * 86400)],
    "alert_log": [IndexModel([("user_id", ASCENDING), ("game_id", ASCENDING), ("kind", ASCENDING)],
                             name="user_game_kind", unique=True),
                  IndexModel([("at", ASCENDING)], name="at_ttl", expireAfterSeconds=30 * 86400)],
    "articles": [IndexModel([("league", ASCENDING), ("created_at", DESCENDING)], name="league_created")],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logging.getLogger(__name__).error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    jwt_secret = os.environ.get("JWT_SECRET", "").strip()
    if os.environ.get("APP_ENV", "").lower() == "production" and (
        not jwt_secret or jwt_secret == DEV_JWT_SECRET or jwt_secret.startswith("local-dev-") or len(jwt_secret) < 32
    ):
        raise RuntimeError("Production requires a strong JWT_SECRET (at least 32 characters).")
    if not jwt_secret:
        logger.warning("JWT_SECRET is not set; using insecure development fallback.")
    _app.state.index_task = asyncio.create_task(ensure_indexes())
    for old, new in RETIRED_ROLES.items():
        await db.users.update_many({"role": old}, {"$set": {"role": new}})
    try:
        yield
    finally:
        _app.state.index_task.cancel()
        with suppress(asyncio.CancelledError):
            await _app.state.index_task
        await espn.close_client()
        client.close()


app = FastAPI(title="Asphalt & Arena API", lifespan=lifespan)
api_router = APIRouter(prefix="/api")

# ---------- Models ----------
PyObjectId = Annotated[str, BeforeValidator(str)]


class BaseDocument(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    id: Optional[PyObjectId] = Field(default=None, alias="_id")

    def to_mongo(self) -> dict:
        return self.model_dump(exclude={"id"})

    @classmethod
    def from_mongo(cls, doc: dict):
        return cls(**doc)


class ArticleIn(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    summary: str = Field(default="", max_length=500)
    body: str = Field(min_length=1)
    image_url: str = ""
    league: str = "all"
    category: str = "News"
    author: str = "A&A Staff"
    featured: bool = False


class Article(BaseDocument, ArticleIn):
    created_at: str
    updated_at: str


class RoleIn(BaseModel):
    role: str


class AlertsIn(BaseModel):
    enabled: bool


# ---------- Roles ----------
ROLES = ["admin", "member"]
DEFAULT_ROLE = "member"
RETIRED_ROLES = {}
RANK = {r: len(ROLES) - i for i, r in enumerate(ROLES)}


def effective_role(role) -> str:
    role = RETIRED_ROLES.get(role, role)
    return role if role in ROLES else DEFAULT_ROLE


async def current_member(user: dict = Depends(require_user)) -> dict:
    uid = user["user_id"]
    member = await db.users.find_one({"user_id": uid}, {"_id": 0, "password_hash": 0})
    if member is None:
        raise HTTPException(status_code=401, detail="Account not found")
    return {**member, "role": effective_role(member.get("role"))}


def require_role(*roles: str):
    async def check(member: dict = Depends(current_member)) -> dict:
        if member["role"] not in roles:
            raise HTTPException(status_code=403, detail="Not allowed")
        return member
    return check


@api_router.get("/me")
async def me(member: dict = Depends(current_member)):
    return {
        "user_id": member["user_id"],
        "role": member["role"],
        "email": member.get("email"),
        "name": member.get("name"),
    }


@api_router.get("/users")
async def list_users(admin: dict = Depends(require_role("admin"))):
    people = await db.users.find({}, {"_id": 0, "password_hash": 0, "favorites": 0, "alerts": 0, "alerts_since": 0}).to_list(1000)
    return {"roles": [r for r in ROLES if RANK[r] <= RANK[admin["role"]]],
            "users": [{**p, "role": effective_role(p.get("role"))} for p in people]}


@api_router.patch("/users/{user_id}/role")
async def set_role(user_id: str, body: RoleIn, admin: dict = Depends(require_role("admin"))):
    if body.role not in ROLES or RANK[body.role] > RANK[admin["role"]]:
        raise HTTPException(status_code=403, detail="Not allowed")
    target = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password_hash": 0})
    if target is None:
        raise HTTPException(status_code=404, detail="Not found")
    if (effective_role(target.get("role")) == "admin" and body.role != "admin"
            and await db.users.count_documents({"role": "admin"}) <= 1):
        raise HTTPException(status_code=409, detail="Keep at least one admin")
    await db.users.update_one({"user_id": user_id}, {"$set": {"role": body.role}})
    return {"user_id": user_id, "role": body.role}


# ---------- Articles (admin-written news) ----------
LIVE = {"deleted_at": None}


def _oid(article_id: str) -> ObjectId:
    try:
        return ObjectId(article_id)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=404, detail="Article not found")


def _check_league(league: str):
    if league != "all" and league not in espn.LEAGUES:
        raise HTTPException(status_code=422, detail="Unknown league")


async def _single_featured(body: ArticleIn, keep_id) -> None:
    if body.featured:
        await db.articles.update_many({"league": body.league, "featured": True, "_id": {"$ne": keep_id}},
                                      {"$set": {"featured": False}})


@api_router.get("/articles")
async def list_articles(league: Optional[str] = None, limit: int = Query(50, ge=1, le=100)):
    q = {**LIVE, "league": {"$in": [league, "all"]}} if league else LIVE
    try:
        docs = await db.articles.find(q).sort("created_at", -1).limit(limit).to_list(limit)
        return [Article.from_mongo(d).model_dump() for d in docs]
    except PyMongoError as exc:
        logger.warning("list_articles fallback (MongoDB unavailable): %s", exc)
        return []


@api_router.get("/articles/{article_id}")
async def get_article(article_id: str):
    try:
        doc = await db.articles.find_one({"_id": _oid(article_id), **LIVE})
    except PyMongoError as exc:
        raise HTTPException(status_code=503, detail="Database is unavailable right now") from exc
    if not doc:
        raise HTTPException(status_code=404, detail="Article not found")
    return Article.from_mongo(doc).model_dump()


@api_router.post("/articles", status_code=201)
async def create_article(body: ArticleIn, admin: dict = Depends(require_role("admin"))):
    _check_league(body.league)
    now = datetime.now(timezone.utc).isoformat()
    article = Article(**body.model_dump(), created_at=now, updated_at=now)
    res = await db.articles.insert_one(article.to_mongo())
    article.id = str(res.inserted_id)
    await _single_featured(body, res.inserted_id)
    return article.model_dump()


@api_router.put("/articles/{article_id}")
async def update_article(article_id: str, body: ArticleIn, admin: dict = Depends(require_role("admin"))):
    _check_league(body.league)
    doc = await db.articles.find_one_and_update(
        {"_id": _oid(article_id), **LIVE},
        {"$set": {**body.model_dump(), "updated_at": datetime.now(timezone.utc).isoformat()}},
        return_document=ReturnDocument.AFTER)
    if not doc:
        raise HTTPException(status_code=404, detail="Article not found")
    await _single_featured(body, doc["_id"])
    return Article.from_mongo(doc).model_dump()


@api_router.delete("/articles/{article_id}", status_code=204)
async def delete_article(article_id: str, admin: dict = Depends(require_role("admin"))):
    res = await db.articles.update_one({"_id": _oid(article_id), **LIVE},
                                       {"$set": {"deleted_at": datetime.now(timezone.utc).isoformat()}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Article not found")


# ---------- Live league data ----------
def league_slug(league: str) -> str:
    if league not in espn.LEAGUES:
        raise HTTPException(status_code=404, detail="Unknown league")
    return espn.LEAGUES[league]["slug"]


# ---------- Game alerts ----------
@api_router.get("/alerts")
async def get_alerts(member: dict = Depends(current_member)):
    return {"enabled": bool(member.get("alerts")), "email": member.get("email")}


@api_router.put("/alerts")
async def set_alerts(body: AlertsIn, member: dict = Depends(current_member)):
    if body.enabled and not member.get("email"):
        raise HTTPException(status_code=409, detail="There is no email address on your account")
    change = {"alerts": body.enabled}
    if body.enabled and not member.get("alerts"):
        change["alerts_since"] = datetime.now(timezone.utc).isoformat()
    await db.users.update_one({"user_id": member["user_id"]}, {"$set": change})
    return {"enabled": body.enabled, "email": member.get("email")}


@api_router.post("/cron/game-alerts", status_code=202)
async def cron_game_alerts(request: Request, background: BackgroundTasks):
    secret = os.environ.get("WEBHOOK_CRON_SECRET", "")
    auth = request.headers.get("authorization", "")
    token = auth[7:] if auth.lower().startswith("bearer ") else ""
    if not secret or not token or not hmac.compare_digest(token.encode(), secret.encode()):
        raise HTTPException(status_code=401, detail="Unauthorized")
    raw = await request.body()
    try:
        envelope = json.loads(raw) if raw.strip() else {}
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid body")
    if not isinstance(envelope, dict):
        raise HTTPException(status_code=400, detail="Invalid body")
    run_id = request.headers.get("x-webhook-id") or envelope.get("run_id") or str(uuid.uuid4())
    try:
        await db.cron_runs.insert_one({"run_id": str(run_id), "job": "game-alerts", "at": datetime.now(timezone.utc)})
    except DuplicateKeyError:
        return {"status": "duplicate"}
    host = (request.headers.get("x-forwarded-host") or request.headers.get("host") or "").split(",")[0].strip()
    base_url = None if not host or host.startswith(("localhost", "127.", "0.0.0.0")) else f"https://{host}"
    background.add_task(alerts.run, db, base_url)
    return {"status": "accepted"}


# ---------- Favourite teams ----------
MAX_FAVORITES = 40


async def _favorites(user_id: str) -> list[dict]:
    doc = await db.users.find_one({"user_id": user_id}, {"_id": 0, "favorites": 1})
    return (doc or {}).get("favorites") or []


@api_router.get("/favorites")
async def list_favorites(member: dict = Depends(current_member)):
    return member.get("favorites") or []


@api_router.put("/favorites/{league}/{team_id}")
async def follow_team(league: str, team_id: str, member: dict = Depends(current_member)):
    team = next((t for t in await espn.teams(league_slug(league)) if t["id"] == team_id), None)
    if team is None:
        raise HTTPException(status_code=404, detail="Team not found")
    uid = member["user_id"]
    fav = {"league": league, "team_id": team_id, **{k: team[k] for k in ("name", "short", "abbr", "logo", "color")}}
    res = await db.users.update_one(
        {"user_id": uid, "favorites": {"$not": {"$elemMatch": {"league": league, "team_id": team_id}}},
         f"favorites.{MAX_FAVORITES - 1}": {"$exists": False}},
        {"$push": {"favorites": fav}})
    favs = await _favorites(uid)
    if res.modified_count == 0 and not any(f["league"] == league and f["team_id"] == team_id for f in favs):
        raise HTTPException(status_code=409, detail=f"You can follow up to {MAX_FAVORITES} teams")
    return favs


@api_router.delete("/favorites/{league}/{team_id}")
async def unfollow_team(league: str, team_id: str, member: dict = Depends(current_member)):
    await db.users.update_one({"user_id": member["user_id"]},
                              {"$pull": {"favorites": {"league": league, "team_id": team_id}}})
    return await _favorites(member["user_id"])


@api_router.get("/health")
async def health():
    try:
        await db.command("ping")
        return {"status": "ok", "database": "connected", "db_name": DB_NAME}
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"MongoDB unreachable: {exc}")


@api_router.get("/leagues")
async def leagues():
    return [{"key": k, "name": v["name"]} for k, v in espn.LEAGUES.items()]


@api_router.get("/{league}/scoreboard")
async def scoreboard(date: Optional[str] = Query(None, pattern=r"^\d{8}$"), slug: str = Depends(league_slug)):
    return {"date": date, "games": await espn.scoreboard(slug, date)}


@api_router.get("/{league}/games")
async def games(kind: str = Query("recent", pattern="^(recent|upcoming)$"), slug: str = Depends(league_slug)):
    return await espn.games_window(slug, kind)


@api_router.get("/{league}/games/{game_id}")
async def game(game_id: str, slug: str = Depends(league_slug)):
    return await espn.game_summary(slug, game_id)


@api_router.get("/{league}/standings")
async def standings(slug: str = Depends(league_slug)):
    return await espn.standings(slug)


@api_router.get("/{league}/news")
async def news(teams: Optional[str] = Query(None, pattern=r"^[0-9,]{1,600}$"), slug: str = Depends(league_slug)):
    return await espn.news(slug, [t for t in (teams or "").split(",") if t])


@api_router.get("/{league}/leaders")
async def leaders(slug: str = Depends(league_slug)):
    return await espn.leaders(slug)


@api_router.get("/{league}/teams")
async def teams(slug: str = Depends(league_slug)):
    return await espn.teams(slug)


@api_router.get("/{league}/teams/{team_id}")
async def team(team_id: str, slug: str = Depends(league_slug)):
    return await espn.team_detail(slug, team_id)


@api_router.get("/{league}/players/{player_id}")
async def player(player_id: str, slug: str = Depends(league_slug)):
    return await espn.player_detail(slug, player_id)


@api_router.get("/{league}/search")
async def search(q: str = Query(min_length=2, max_length=60), slug: str = Depends(league_slug)):
    return await espn.search(slug, q)


app.include_router(api_router)
app.include_router(build_auth_router(db))

_cors_origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",") if o.strip()] or ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_credentials="*" not in _cors_origins,
    allow_origins=_cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Feed-Stale-Since"],
)


@app.middleware("http")
async def feed_status(request, call_next):
    holder: dict = {}
    token = espn.feed_state.set(holder)
    try:
        response = await call_next(request)
    finally:
        espn.feed_state.reset(token)
    if holder.get("stale_since"):
        response.headers["X-Feed-Stale-Since"] = str(int(holder["stale_since"]))
    return response
