import requests
import json
import os
import time
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()

DATA_FILE = os.path.join(os.path.dirname(__file__), "data", "posts.json")
SUBREDDITS_FILE = os.path.join(os.path.dirname(__file__), "data", "subreddits.json")
MAX_POSTS = int(os.getenv("MAX_POSTS", 300))

HEADERS = {"User-Agent": "reddit-cardnews-reader/1.0 (personal project)"}


def load_subreddits():
    if not os.path.exists(SUBREDDITS_FILE):
        defaults = [s.strip() for s in os.getenv("SUBREDDITS", "SaaS").split(",")]
        save_subreddits(defaults)
        return defaults
    with open(SUBREDDITS_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def save_subreddits(subreddits):
    os.makedirs(os.path.dirname(SUBREDDITS_FILE), exist_ok=True)
    with open(SUBREDDITS_FILE, "w", encoding="utf-8") as f:
        json.dump(subreddits, f, ensure_ascii=False, indent=2)


def load_posts():
    if not os.path.exists(DATA_FILE):
        return []
    with open(DATA_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def save_posts(posts):
    os.makedirs(os.path.dirname(DATA_FILE), exist_ok=True)
    with open(DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(posts, f, ensure_ascii=False, indent=2)


def fetch_subreddit(subreddit, limit=25):
    url = f"https://www.reddit.com/r/{subreddit}/hot.json?limit={limit}"
    try:
        resp = requests.get(url, headers=HEADERS, timeout=10)
        resp.raise_for_status()
        data = resp.json()
        posts = []
        for child in data["data"]["children"]:
            p = child["data"]
            posts.append({
                "id": p["id"],
                "subreddit": subreddit,
                "title": p["title"],
                "title_ko": None,
                "body": p.get("selftext", "")[:5000],
                "body_ko": None,
                "url": f"https://www.reddit.com{p['permalink']}",
                "score": p["score"],
                "num_comments": p["num_comments"],
                "created_utc": p["created_utc"],
                "fetched_at": datetime.utcnow().isoformat(),
            })
        return posts
    except Exception as e:
        print(f"[fetcher] Error fetching r/{subreddit}: {e}")
        return []


def translate_text(texts, api_key):
    if not texts:
        return []
    url = f"https://translation.googleapis.com/language/translate/v2?key={api_key}"
    payload = {"q": texts, "source": "en", "target": "ko", "format": "text"}
    try:
        resp = requests.post(url, json=payload, timeout=15)
        resp.raise_for_status()
        return [t["translatedText"] for t in resp.json()["data"]["translations"]]
    except Exception as e:
        print(f"[fetcher] Translation error: {e}")
        return [""] * len(texts)


def translate_posts(posts, api_key):
    untranslated = [p for p in posts if p["title_ko"] is None]
    if not untranslated:
        return posts
    batch_size = 60
    for i in range(0, len(untranslated), batch_size):
        batch = untranslated[i:i + batch_size]
        titles = [p["title"] for p in batch]
        bodies = [p["body"] if p["body"] else " " for p in batch]
        translated = translate_text(titles + bodies, api_key)
        mid = len(batch)
        for j, post in enumerate(batch):
            post["title_ko"] = translated[j] if j < len(translated[:mid]) else post["title"]
            post["body_ko"] = translated[mid + j] if mid + j < len(translated) else post["body"]
        time.sleep(0.3)
    return posts


STARRED_FILE = os.path.join(os.path.dirname(__file__), "data", "starred.json")


def load_starred():
    if not os.path.exists(STARRED_FILE):
        return []
    with open(STARRED_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def run_fetch(target_subreddits=None):
    api_key = os.getenv("GOOGLE_API_KEY", "")
    subreddits = target_subreddits or load_subreddits()
    existing = load_posts()
    existing_ids = {p["id"] for p in existing}
    new_posts = []
    for sub in subreddits:
        for p in fetch_subreddit(sub):
            if p["id"] not in existing_ids:
                new_posts.append(p)
        time.sleep(1)
    if not new_posts:
        print("[fetcher] No new posts.")
        return
    print(f"[fetcher] {len(new_posts)} new posts fetched.")
    if api_key:
        new_posts = translate_posts(new_posts, api_key)
    merged = new_posts + existing

    # 즐겨찾기 보호: starred 항목은 MAX_POSTS 초과해도 삭제 안 함
    starred_ids = set(load_starred())
    if len(merged) > MAX_POSTS:
        kept = []
        normal = []
        for p in merged:
            if p["id"] in starred_ids:
                kept.append(p)
            else:
                normal.append(p)
        allowed = MAX_POSTS - len(kept)
        merged = kept + normal[:allowed]

    save_posts(merged)
    print(f"[fetcher] Saved {len(merged)} posts total.")