import os
from datetime import datetime
from flask import Flask, jsonify, request
from flask_cors import CORS
from dotenv import load_dotenv
from fetcher import run_fetch, load_posts, load_subreddits, save_subreddits, fetch_subreddit, load_starred, STARRED_FILE
import json

load_dotenv()

app = Flask(__name__)
CORS(app)

PORT = int(os.getenv("PORT", 8080))
last_fetched_at = None


@app.route("/api/posts", methods=["GET"])
def get_posts():
    posts = load_posts()
    subreddit = request.args.get("subreddit", "")
    if subreddit:
        posts = [p for p in posts if p["subreddit"].lower() == subreddit.lower()]
    page = int(request.args.get("page", 1))
    per_page = int(request.args.get("per_page", 20))
    total = len(posts)
    start = (page - 1) * per_page
    return jsonify({
        "posts": posts[start:start + per_page],
        "total": total,
        "page": page,
        "per_page": per_page,
        "total_pages": (total + per_page - 1) // per_page,
    })


@app.route("/api/posts/search", methods=["GET"])
def search_posts():
    q = request.args.get("q", "").strip().lower()
    subreddit = request.args.get("subreddit", "")
    posts = load_posts()
    if subreddit:
        posts = [p for p in posts if p["subreddit"].lower() == subreddit.lower()]
    if q:
        keywords = [k.strip() for k in q.split('+') if k.strip()]
        def match(p):
            text = ' '.join([
                (p.get("title_ko") or "").lower(),
                p["title"].lower(),
                (p.get("body_ko") or "").lower(),
                (p.get("body") or "").lower(),
            ])
            return all(k in text for k in keywords)
        posts = [p for p in posts if match(p)]
    return jsonify({"posts": posts, "total": len(posts), "query": q})


@app.route("/api/status", methods=["GET"])
def status():
    posts = load_posts()
    return jsonify({
        "last_fetched_at": last_fetched_at,
        "total_posts": len(posts),
        "subreddits": load_subreddits(),
    })


@app.route("/api/fetch", methods=["POST"])
def manual_fetch():
    global last_fetched_at
    run_fetch()
    last_fetched_at = datetime.utcnow().isoformat()
    return jsonify({"message": "Fetch complete", "fetched_at": last_fetched_at})


@app.route("/api/subreddits", methods=["GET"])
def get_subreddits():
    return jsonify({"subreddits": load_subreddits()})


@app.route("/api/subreddits", methods=["POST"])
def add_subreddit():
    data = request.get_json()
    name = (data.get("name") or "").strip().lower()
    if not name:
        return jsonify({"error": "name is required"}), 400
    subreddits = load_subreddits()
    if name in [s.lower() for s in subreddits]:
        return jsonify({"error": "이미 추가된 서브레딧입니다."}), 409
    subreddits.append(name)
    save_subreddits(subreddits)
    run_fetch(target_subreddits=[name])
    return jsonify({"subreddits": subreddits, "added": name})


@app.route("/api/subreddits/<name>", methods=["DELETE"])
def delete_subreddit(name):
    subreddits = load_subreddits()
    updated = [s for s in subreddits if s.lower() != name.lower()]
    if len(updated) == len(subreddits):
        return jsonify({"error": "서브레딧을 찾을 수 없습니다."}), 404
    save_subreddits(updated)
    return jsonify({"subreddits": updated, "deleted": name})


@app.route("/api/starred", methods=["POST"])
def sync_starred():
    data = request.get_json()
    ids = data.get("ids", [])
    os.makedirs(os.path.dirname(STARRED_FILE), exist_ok=True)
    with open(STARRED_FILE, "w", encoding="utf-8") as f:
        json.dump(ids, f)
    return jsonify({"ok": True, "count": len(ids)})


if __name__ == "__main__":
    print(f"[server] Starting on port {PORT}")
    app.run(host="0.0.0.0", port=PORT, debug=False)
