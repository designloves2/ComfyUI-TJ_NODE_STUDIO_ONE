"""RefMod (ComfyUI-MiniMaxH3Mod) helpers for the Asset tab.

The list itself comes from that pack's own GET /refmods/library. This file only adds what it does not have:
  POST /tj_studio_one/refmods/delete {path}  - moves one RefMod file to user/tj_refmod_trash (never a hard delete)
Only files inside a registered `refmods` model folder can be removed (the pack's bundled example is protected)."""
import json
import os
import re
import shutil
import time

import folder_paths
from aiohttp import web
from server import PromptServer


def _roots():
    try:
        roots = list(folder_paths.get_folder_paths("refmods"))
    except Exception:
        roots = []
    roots.append(os.path.join(folder_paths.models_dir, "refmods"))
    return [os.path.realpath(r) for r in roots if r]


def _inside(path, root):
    try:
        return os.path.commonpath([os.path.realpath(path), root]) == root
    except ValueError:
        return False


def trash_dir():
    return os.path.join(folder_paths.get_user_directory(), "tj_refmod_trash")


def _safe(name):
    return re.sub(r'[\\/:*?"<>|]', "_", str(name or "")).strip(". ")[:120]


def preview_dir(name):
    return os.path.join(folder_paths.get_user_directory(), "tj_refmod_previews", _safe(name))


def _read_meta(name):
    try:
        with open(os.path.join(preview_dir(name), "meta.json"), encoding="utf-8") as f:
            return json.load(f).get("items", [])
    except Exception:
        return []


def delete_refmod(path):
    """Returns (ok, message). The file (and a legacy sidecar .json) goes to the trash folder."""
    path = str(path or "")
    if not path.lower().endswith(".safetensors") or not os.path.isfile(path):
        return False, "file not found"
    if not any(_inside(path, r) for r in _roots()):
        return False, "only RefMods inside the models/refmods folders can be deleted here"
    dest = trash_dir()
    os.makedirs(dest, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    stem = os.path.splitext(os.path.basename(path))[0]
    moved = []
    for src in (path, os.path.splitext(path)[0] + ".json"):
        if os.path.isfile(src):
            target = os.path.join(dest, f"{stamp}_{stem}{os.path.splitext(src)[1]}")
            shutil.move(src, target)
            moved.append(target)
    pdir = preview_dir(stem)
    if os.path.isdir(pdir):
        shutil.move(pdir, os.path.join(dest, f"{stamp}_{stem}_previews"))
    return True, moved[0] if moved else ""


@PromptServer.instance.routes.post("/tj_studio_one/refmods/delete")
async def refmods_delete(request):
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "bad json"}, status=400)
    try:
        ok, msg = delete_refmod(body.get("path"))
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)
    return web.json_response({"ok": ok, "error" if not ok else "trash": msg})


# -- previews: thumbnails (images / videos) and a playable clip (audio) saved when a mod is registered --
@PromptServer.instance.routes.post("/tj_studio_one/refmods/preview_file")
async def refmods_preview_file(request):
    name, fname = _safe(request.query.get("name")), _safe(request.query.get("file"))
    if not name or not fname:
        return web.json_response({"ok": False, "error": "name/file"}, status=400)
    d = preview_dir(name)
    if request.query.get("reset") == "1" and os.path.isdir(d):
        shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d, exist_ok=True)
    data = await request.read()
    if len(data) > 80 * 1024 * 1024:
        return web.json_response({"ok": False, "error": "too large"}, status=413)
    with open(os.path.join(d, fname), "wb") as f:
        f.write(data)
    return web.json_response({"ok": True})


@PromptServer.instance.routes.post("/tj_studio_one/refmods/preview_meta")
async def refmods_preview_meta(request):
    body = await request.json()
    d = preview_dir(body.get("name"))
    os.makedirs(d, exist_ok=True)
    items = [{"kind": str(i.get("kind", "")), "label": str(i.get("label", "")), "file": _safe(i.get("file"))} for i in body.get("items", [])]
    with open(os.path.join(d, "meta.json"), "w", encoding="utf-8") as f:
        json.dump({"items": items}, f, ensure_ascii=False)
    return web.json_response({"ok": True})


@PromptServer.instance.routes.get("/tj_studio_one/refmods/previews")
async def refmods_previews(request):
    root = os.path.join(folder_paths.get_user_directory(), "tj_refmod_previews")
    out = {}
    if os.path.isdir(root):
        for n in os.listdir(root):
            items = _read_meta(n)
            if items:
                out[n] = items
    return web.json_response(out)


@PromptServer.instance.routes.get("/tj_studio_one/refmods/preview_file")
async def refmods_preview_file_get(request):
    name, fname = _safe(request.query.get("name")), _safe(request.query.get("file"))
    path = os.path.join(preview_dir(name), fname)
    if not name or not fname or not os.path.isfile(path):
        return web.Response(status=404)
    return web.FileResponse(path, headers={"Cache-Control": "no-cache"})


# -- import: a RefMod file made elsewhere (downloaded / shared) goes into models/refmods --
@PromptServer.instance.routes.post("/tj_studio_one/refmods/import")
async def refmods_import(request):
    import struct
    name = _safe(os.path.splitext(request.query.get("name", ""))[0])
    if not name:
        return web.json_response({"ok": False, "error": "name"}, status=400)
    try:
        roots = list(folder_paths.get_folder_paths("refmods"))
    except Exception:
        roots = []
    root = roots[0] if roots else os.path.join(folder_paths.models_dir, "refmods")
    os.makedirs(root, exist_ok=True)
    dest = os.path.join(root, name + ".safetensors")
    if os.path.exists(dest) and request.query.get("overwrite") != "1":
        return web.json_response({"ok": False, "error": "exists", "exists": True})
    tmp = dest + ".part"
    head = b""
    try:
        with open(tmp, "wb") as f:
            async for chunk in request.content.iter_chunked(1 << 20):
                if len(head) < 8:
                    head += chunk[: 8 - len(head)]
                f.write(chunk)
        with open(tmp, "rb") as f:
            hl = struct.unpack("<Q", f.read(8))[0]
            if hl <= 0 or hl > 100 * 1024 * 1024:
                raise ValueError("not a safetensors file")
            json.loads(f.read(hl).decode("utf-8"))
        os.replace(tmp, dest)
    except Exception as e:
        try:
            os.remove(tmp)
        except OSError:
            pass
        return web.json_response({"ok": False, "error": "not a valid .safetensors file: %s" % e}, status=400)
    return web.json_response({"ok": True, "path": dest})
