"""Prompt history: the prompts a USER typed (never the LLM's results), one file per node under history/.

history/<node>.json = {"items": [{"id", "text", "ko", "mode", "t"}, ...]}  newest first.
The folder and the files are created on demand, so deleting them by hand is safe (the list is just empty again).
Routes: GET  /tj_shared/prompt_history?node=krea2
        POST /tj_shared/prompt_history  {node, action: add|delete|clear, ...}"""
import json
import os
import re
import threading
import time
import uuid

from aiohttp import web
from server import PromptServer

HISTORY_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "history")
_LOCK = threading.Lock()
_NODE_RE = re.compile(r"^[a-z0-9_]{1,40}$")
MAX_LIMIT = 1000
MAX_TEXT = 60000


def _path(node):
    return os.path.join(HISTORY_DIR, f"{node}.json")


def _read(node):
    try:
        with open(_path(node), "r", encoding="utf-8") as f:
            items = json.load(f).get("items", [])
        return [i for i in items if isinstance(i, dict) and isinstance(i.get("text"), str)]
    except Exception:
        return []          # missing, deleted or broken file: start again with an empty list


def _write(node, items):
    os.makedirs(HISTORY_DIR, exist_ok=True)
    path = _path(node)
    tmp = f"{path}.{os.getpid()}.{threading.get_ident()}.tmp"
    try:
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump({"items": items}, f, ensure_ascii=False, indent=1)
        for attempt in range(8):
            try:
                os.replace(tmp, path)
                break
            except PermissionError:
                if attempt == 7:
                    raise
                time.sleep(0.03 * (attempt + 1))
    finally:
        if os.path.exists(tmp):
            try:
                os.remove(tmp)
            except OSError:
                pass


def apply_action(node, body):
    """Pure list logic (also used by the tests). Returns the new list for the node."""
    with _LOCK:
        items = _read(node)
        action = body.get("action")
        if action == "add":
            text = str(body.get("text") or "").strip()[:MAX_TEXT]
            if text:
                items = [i for i in items if i["text"].strip() != text]       # the same prompt moves to the top
                items.insert(0, {"id": uuid.uuid4().hex[:12], "text": text, "ko": str(body.get("ko") or "")[:MAX_TEXT],
                                 "mode": str(body.get("mode") or "")[:40], "t": int(time.time())})
        elif action == "delete":
            ids = set(str(x) for x in (body.get("ids") or []))
            items = [i for i in items if str(i.get("id")) not in ids]
        elif action == "clear":
            items = []
        try:
            limit = max(1, min(MAX_LIMIT, int(body.get("max") or 50)))
        except (TypeError, ValueError):
            limit = 50
        items = items[:limit]
        if action in ("add", "delete", "clear", "trim"):
            _write(node, items)
        return items


def _node_of(value):
    node = str(value or "").strip().lower()
    return node if _NODE_RE.match(node) else None


@PromptServer.instance.routes.get("/tj_shared/prompt_history")
async def prompt_history_get(request):
    node = _node_of(request.query.get("node"))
    if not node:
        return web.json_response({"ok": False, "error": "bad node"}, status=400)
    with _LOCK:
        return web.json_response({"ok": True, "items": _read(node)})


@PromptServer.instance.routes.post("/tj_shared/prompt_history")
async def prompt_history_post(request):
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "bad json"}, status=400)
    node = _node_of(body.get("node"))
    if not node:
        return web.json_response({"ok": False, "error": "bad node"}, status=400)
    try:
        return web.json_response({"ok": True, "items": apply_action(node, body)})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)
