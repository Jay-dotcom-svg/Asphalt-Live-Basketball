import asyncio
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from pymongo.errors import PyMongoError

from backend import alerts, auth, espn, mailer, server


class TestAuth:
    def test_password_hash_and_verify(self):
        hashed = auth.hash_password("CourtSide-2026!")
        assert hashed != "CourtSide-2026!"
        assert auth.verify_password("CourtSide-2026!", hashed) is True
        assert auth.verify_password("wrong-pass", hashed) is False
        assert auth.verify_password("anything", "") is False

    def test_jwt_roundtrip_and_invalid_token(self, monkeypatch):
        monkeypatch.setenv("JWT_SECRET", "unit-test-secret-key-at-least-32-bytes")
        token = auth.create_access_token("usr_123", "fan@example.com", "member")
        claims = auth.verify_session_token(token)
        assert claims["sub"] == "usr_123"
        assert claims["email"] == "fan@example.com"
        assert claims["role"] == "member"

        with pytest.raises(HTTPException) as exc:
            auth.verify_session_token(token + "tampered")
        assert exc.value.status_code == 401

    def test_production_requires_jwt_secret(self, monkeypatch):
        monkeypatch.setenv("APP_ENV", "production")
        monkeypatch.delenv("JWT_SECRET", raising=False)
        with pytest.raises(RuntimeError):
            auth._jwt_secret()


class TestEspnAdapter:
    def test_norm_game_watch_and_gamecast_links(self):
        event = {
            "id": "4010001",
            "date": "2026-12-10T23:30Z",
            "name": "Celtics at Lakers",
            "shortName": "BOS @ LAL",
            "links": [
                {"rel": ["summary", "desktop"], "href": "https://www.espn.com/nba/game/_/gameId/4010001"},
            ],
            "competitions": [
                {
                    "status": {"type": {"state": "in", "shortDetail": "Q3 4:12"}},
                    "broadcasts": [{"names": ["ESPN"]}],
                    "competitors": [
                        {"homeAway": "away", "score": "78", "team": {"id": "2", "displayName": "Boston Celtics", "abbreviation": "BOS"}},
                        {"homeAway": "home", "score": "80", "team": {"id": "13", "displayName": "Los Angeles Lakers", "abbreviation": "LAL"}},
                    ],
                }
            ],
        }
        norm = espn.norm_game(event, "nba")
        assert norm["gamecast_url"] == "https://www.espn.com/nba/game/_/gameId/4010001"
        assert norm["watch_url"] == "https://www.espn.com/watch/"

        # Fallback to league hub when no broadcast is listed for upcoming game
        event["competitions"][0]["broadcasts"] = []
        event["competitions"][0]["status"]["type"]["state"] = "pre"
        assert espn.norm_game(event, "nba")["watch_url"] == "https://www.nba.com/watch"

        # Completed games with no direct watch link omit watch_url
        event["competitions"][0]["status"]["type"]["state"] = "post"
        assert espn.norm_game(event, "nba")["watch_url"] is None

    def test_fetch_coalesces_concurrent_requests(self):
        espn._cache.clear()
        espn._inflight.clear()
        calls = 0

        async def fake_get(*args, **kwargs):
            nonlocal calls
            calls += 1
            await asyncio.sleep(0.02)
            resp = MagicMock()
            resp.json.return_value = {"ok": True}
            resp.raise_for_status.return_value = None
            return resp

        async def run():
            with patch.object(espn._client, "get", side_effect=fake_get):
                return await asyncio.gather(*[espn.fetch("https://example.test/coalesce") for _ in range(5)])

        results = asyncio.run(run())
        assert calls == 1
        assert all(r == {"ok": True} for r in results)


class TestAlerts:
    def test_classify_reminder_and_final(self):
        now = datetime(2026, 12, 10, 23, 0, tzinfo=timezone.utc)
        pre_game = {"state": "pre", "date": (now + timedelta(minutes=30)).isoformat()}
        assert alerts.classify(pre_game, now, None) == "reminder"

        post_game = {"state": "post", "date": (now - timedelta(hours=2)).isoformat()}
        assert alerts.classify(post_game, now, None) == "final"
        # Skipped if user turned alerts on after tipoff
        assert alerts.classify(post_game, now, (now - timedelta(hours=1)).isoformat()) is None

    def test_render_passes_email_safety_gate(self):
        game = {
            "id": "99",
            "date": "2026-12-11T00:30:00Z",
            "venue": "Madison Square Garden",
            "city": "New York, NY",
            "broadcast": "ESPN",
            "away": {"name": "Boston Celtics", "short": "Celtics", "record": "18-5"},
            "home": {"name": "New York Knicks", "short": "Knicks", "record": "15-8"},
        }
        subject, html = alerts.render("reminder", "nba", game, "https://asphaltarena.example.com")
        assert "Boston Celtics at New York Knicks" in subject
        mailer._assert_safe_email(subject, html)


class TestApiRoutes:
    def test_public_config_and_leagues(self):
        client = TestClient(server.app)
        cfg = client.get("/api/auth/config")
        assert cfg.status_code == 200
        assert cfg.json() == {"enabled": True, "provider": "local"}

        leagues = client.get("/api/leagues")
        assert leagues.status_code == 200
        keys = [item["key"] for item in leagues.json()]
        assert keys == ["nba", "wnba", "ncaam", "ncaaw"]

    def test_protected_routes_require_auth(self):
        client = TestClient(server.app)
        assert client.get("/api/me").status_code == 401
        assert client.post("/api/cron/game-alerts", json={}).status_code == 401

    def test_articles_gracefully_fall_back_when_db_unavailable(self):
        client = TestClient(server.app)
        bad_cursor = MagicMock()
        bad_cursor.sort.return_value = bad_cursor
        bad_cursor.limit.return_value = bad_cursor
        bad_cursor.to_list = AsyncMock(side_effect=PyMongoError("offline"))
        with patch.object(server.db.articles, "find", return_value=bad_cursor):
            res = client.get("/api/articles")
        assert res.status_code == 200
        assert res.json() == []
