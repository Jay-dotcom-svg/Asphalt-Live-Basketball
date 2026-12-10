"""Seeds local test users (admin + member) in MongoDB and prints JWT tokens."""
import os
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from pymongo import MongoClient

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
load_dotenv(ROOT / "backend" / ".env")

from backend.auth import create_access_token, hash_password  # noqa: E402

USERS = {
    "admin": ("admin@example.com", "Admin User"),
    "member": ("member@example.com", "Member User"),
}
PASSWORD = "Test-pass-12345!"

client = MongoClient(os.environ.get("MONGO_URL", "mongodb://localhost:27017"))
db = client[os.environ.get("DB_NAME", "asphalt_arena")]

out = {}
for role, (email, name) in USERS.items():
    existing = db.users.find_one({"email": email})
    user_id = existing["user_id"] if existing else f"usr_{uuid.uuid4().hex[:16]}"
    db.users.update_one(
        {"email": email},
        {
            "$set": {
                "user_id": user_id,
                "email": email,
                "name": name,
                "role": role,
                "password_hash": hash_password(PASSWORD),
            },
            "$setOnInsert": {
                "favorites": [],
                "alerts": False,
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
        },
        upsert=True,
    )
    out[role] = {
        "user_id": user_id,
        "email": email,
        "jwt": create_access_token(user_id, email, role),
    }

print({k: {"user_id": v["user_id"], "email": v["email"]} for k, v in out.items()}, datetime.now(timezone.utc).isoformat())
