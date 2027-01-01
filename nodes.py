"""
TJ Node ONE — Combined package for flux2 klein One (TJ) + Z-Image ONE (TJ)
"""
import os
import sys
import re
import json
import gc
import glob
import asyncio
import base64
import hashlib
import urllib.error
import urllib.parse
import urllib.request
import threading
import time
from concurrent.futures import ThreadPoolExecutor
import subprocess
import shutil
from pathlib import Path
import numpy as np
import torch
from PIL import Image
import comfy.model_management
import folder_paths
from aiohttp import web
from server import PromptServer

from .request_guard import SameServerRedirect, check_llm_url, fetch_public, server_of

NODE_DIR = os.path.dirname(os.path.abspath(__file__))

# ── Per-node config paths ─────────────────────────────────────────────────────
FK_CONFIG_PATH  = os.path.join(NODE_DIR, 'config_klein.json')
ZIT_CONFIG_PATH = os.path.join(NODE_DIR, 'config_zimage.json')
K2_CONFIG_PATH  = os.path.join(NODE_DIR, 'config_krea2.json')
QE_CONFIG_PATH  = os.path.join(NODE_DIR, 'config_qwen2511.json')
Q21_CONFIG_PATH = os.path.join(NODE_DIR, 'config_qwen21.json')
SDXL_CONFIG_PATH = os.path.join(NODE_DIR, 'config_sdxl_one.json')
MMH3_CONFIG_PATH = os.path.join(NODE_DIR, 'config_minimax_h3.json')
ANIMA_CONFIG_PATH = os.path.join(NODE_DIR, 'config_anima.json')
MOSS_CONFIG_PATH = os.path.join(NODE_DIR, 'config_moss.json')
IG46_CONFIG_PATH = os.path.join(NODE_DIR, 'config_ideogram46.json')

# Custom prompt templates, decoupled from any one tool's own config file — see
# SPEC_ZIMAGE_TEMPLATE_SHARING.md. Two independent pools, split by prompt style:
#   nl  — natural-language prompts: Klein, Krea2, Z-Image, Qwen2511, Anima
#   tag — tag/weight-syntax prompts: SDXL
PROMPT_TEMPLATE_POOLS = {
    "nl":  os.path.join(NODE_DIR, 'templates_prompt_nl.json'),
    "tag": os.path.join(NODE_DIR, 'templates_prompt_tag.json'),
}
# One pool per tool, so each tool's custom templates stay its own. "nl"/"tag" above are
# the old shared pools: still served for older clients, and the source each per-tool
# pool is seeded from the first time it is read.
for _tool in ("klein", "zimage", "krea2", "qwen2511", "qwen21", "anima", "moss", "sdxl", "minimax_h3", "vertex", "ideogram46"):
    PROMPT_TEMPLATE_POOLS[_tool] = os.path.join(NODE_DIR, f'templates_prompt_{_tool}.json')

FK_SUBFOLDER  = "one_flux2-klein"
ZIT_SUBFOLDER = "one_z-image"
K2_SUBFOLDER  = "one_krea2"
QE_SUBFOLDER  = "one_qwen2511"
Q21_SUBFOLDER = "one_qwen21"
SDXL_SUBFOLDER = "one_sdxl"
MMH3_SUBFOLDER = "one_minimax_h3"
ANIMA_SUBFOLDER = "one_anima"
MOSS_SUBFOLDER = "one_moss"
IG46_SUBFOLDER = "one_ideogram46"


# ════════════════════════════════════════════════════════════════════════════════
# Shared utilities
# ════════════════════════════════════════════════════════════════════════════════

def _get_output_dir():
    try:
        return str(Path(folder_paths.get_output_directory()).resolve())
    except Exception:
        return str(Path(os.path.join(os.path.dirname(NODE_DIR), "output")).resolve())


def _safe_resolve_path(base_dir, subfolder="", filename=""):
    base = Path(base_dir).resolve()
    target = base
    if subfolder:
        target = target / subfolder
    if filename:
        target = target / filename
    target = target.resolve()
    if not (target == base or base in target.parents):
        raise ValueError("invalid path")
    return str(target)


def _safe_resolve_output_path(output_dir, subfolder="", filename=""):
    return _safe_resolve_path(output_dir, subfolder, filename)


async def _subprocess_run(*args, **kwargs):
    """subprocess.run off the event loop. A probe that hangs (broken file, slow drive) used to freeze every ComfyUI
    request until its timeout ran out."""
    loop = asyncio.get_running_loop()
    return await loop.run_in_executor(None, lambda: subprocess.run(*args, **kwargs))


def _open_in_file_manager(args):
    """Launch a fixed, allow-listed OS file-manager command with a resolved
    absolute executable path. Never takes shell input or user-controlled
    argv[0]; only the trailing path argument may vary."""
    exe = shutil.which(args[0])
    if not exe:
        raise FileNotFoundError(f"{args[0]} not found on PATH")
    subprocess.Popen([exe, *args[1:]], shell=False)


def _file_key(filename, subfolder=""):
    return f"{subfolder}/{filename}" if subfolder else filename


def _meta_dir(image_path):
    return os.path.join(os.path.dirname(image_path), "metadata")


def _meta_path(image_path):
    fname = os.path.splitext(os.path.basename(image_path))[0] + ".json"
    return os.path.join(_meta_dir(image_path), fname)


_TJ_THUMB_SIZE = 384
_THUMB_POOL = ThreadPoolExecutor(max_workers=3)


def _tj_thumb_path(image_path, root="output"):
    """Where an image's gallery thumbnail is stored. Output images keep it beside their
    metadata (keyed by the full filename, since a.png and a.jpg may coexist; delete/rename
    move it with the sidecar); input/ is
    scanned by ComfyUI's own loaders, so its thumbnails live in the user folder instead.
    """
    if root == "input":
        key = hashlib.sha1(image_path.encode("utf-8")).hexdigest()
        return os.path.join(folder_paths.get_user_directory(), "tj_thumbs", key + ".webp")
    return os.path.join(_meta_dir(image_path), "thumbs", os.path.basename(image_path) + ".webp")


def _remove_thumb(image_path):
    try:
        os.remove(_tj_thumb_path(image_path))
    except OSError:
        pass


def _meta_path_legacy(image_path):
    base, _ = os.path.splitext(image_path)
    return base + ".json"


def _gallery_set_paths(path):
    """Every file that belongs to one gallery item: the media itself, its metadata json
    (current + legacy location), the image thumbnail (metadata/thumbs/<name>.webp) and the
    video thumbnail (_thumbs/<name>.jpg). They are created, renamed and deleted together."""
    d, name = os.path.split(path)
    return [path, _meta_path(path), _meta_path_legacy(path), _tj_thumb_path(path),
            os.path.join(d, "_thumbs", name + ".jpg")]


def _delete_gallery_set(path):
    """Delete a gallery item as one set. Thumbnails and metadata go first so a failure on
    the media file (still open in the browser) cannot leave a stale thumbnail that a later
    file with the same name would reuse. Returns the paths that could not be removed."""
    import time as _t
    failed = []
    for p in reversed(_gallery_set_paths(path)):
        if not os.path.lexists(p):
            continue
        for attempt in range(10):
            try:
                os.remove(p)
                break
            except FileNotFoundError:
                break
            except OSError:
                if attempt == 9:
                    failed.append(p)
                else:
                    _t.sleep(0.2)
    return failed


def _png_embed_meta(png_path, meta_dict):
    import struct, zlib
    try:
        with open(png_path, "rb") as f:
            data = f.read()
        if data[:8] != b'\x89PNG\r\n\x1a\n':
            return False
        meta_json = json.dumps(meta_dict, ensure_ascii=False, separators=(',', ':'))
        keyword = b'Comment'
        text_data = keyword + b'\x00' + meta_json.encode('utf-8')
        crc = zlib.crc32(b'tEXt' + text_data) & 0xFFFFFFFF
        chunk = struct.pack('>I', len(text_data)) + b'tEXt' + text_data + struct.pack('>I', crc)
        new_body = bytearray()
        i = 8
        while i < len(data) - 4:
            try:
                clen = struct.unpack('>I', data[i:i+4])[0]
                ctype = data[i+4:i+8]
                if ctype == b'tEXt':
                    chunk_data = data[i+8:i+8+clen]
                    if chunk_data.startswith(b'Comment\x00'):
                        i += 12 + clen
                        continue
                new_body += data[i:i+12+clen]
                if ctype == b'IEND':
                    break
                i += 12 + clen
            except Exception:
                new_body += data[i:]
                break
        sig = data[:8]
        final = bytearray(sig)
        j = 0
        inserted = False
        while j < len(new_body):
            try:
                clen = struct.unpack('>I', bytes(new_body[j:j+4]))[0]
                ctype = new_body[j+4:j+8]
                final += new_body[j:j+12+clen]
                j += 12 + clen
                if not inserted and ctype == b'IHDR':
                    final += chunk
                    inserted = True
            except Exception:
                final += new_body[j:]
                break
        if not inserted:
            final += chunk
        tmp = png_path + ".tjmeta.tmp"
        try:
            with open(tmp, "wb") as f:
                f.write(final)
            for attempt in range(5):
                try:
                    os.replace(tmp, png_path)
                    break
                except OSError:
                    if attempt == 4:
                        raise
                    time.sleep(0.3)
        except Exception:
            try:
                os.remove(tmp)
            except OSError:
                pass
            raise
        return True
    except Exception as e:
        print(f"[TJ_NODE_ONE] png_embed_meta error: {e}")
        return False


def _png_read_meta(png_path):
    import struct
    try:
        with open(png_path, "rb") as f:
            data = f.read()
        if data[:8] != b'\x89PNG\r\n\x1a\n':
            return None
        i = 8
        while i < len(data) - 4:
            try:
                clen = struct.unpack('>I', data[i:i+4])[0]
                ctype = data[i+4:i+8]
                if ctype == b'tEXt':
                    chunk_data = data[i+8:i+8+clen]
                    if chunk_data.startswith(b'Comment\x00'):
                        raw = chunk_data[8:].decode('utf-8', errors='replace')
                        parsed = json.loads(raw)
                        if isinstance(parsed, dict):
                            return parsed
                if ctype == b'IEND':
                    break
                i += 12 + clen
            except Exception:
                break
        return None
    except Exception:
        return None


def _read_json_meta(image_path):
    _VALID = ("v", "prompt", "w", "h", "mode", "favorite", "favourite",
              "engine", "caption", "lyrics", "seconds")   # music / audio meta signatures
    if image_path.lower().endswith('.png') and os.path.exists(image_path):
        meta = _png_read_meta(image_path)
        if meta and isinstance(meta, dict) and any(k in meta for k in _VALID):
            return meta
    for mp in (_meta_path(image_path), _meta_path_legacy(image_path)):
        if not os.path.exists(mp):
            continue
        try:
            with open(mp, "r", encoding="utf-8") as f:
                data = json.load(f)
            if isinstance(data, dict) and any(k in data for k in _VALID):
                return data
        except Exception as e:
            print(f"[TJ_NODE_ONE] read_json_meta error: {e}")
    return None


def _write_json_meta(image_path, meta_dict):
    ok_png = False
    if image_path.lower().endswith('.png') and os.path.exists(image_path):
        orig_mtime = os.path.getmtime(image_path)
        ok_png = _png_embed_meta(image_path, meta_dict)
        if ok_png:
            try:
                os.utime(image_path, (orig_mtime, orig_mtime))
            except Exception:
                pass
    mp = _meta_path(image_path)
    tmp = mp + ".tmp"
    try:
        os.makedirs(os.path.dirname(mp), exist_ok=True)
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(meta_dict, f, ensure_ascii=False, indent=2)
        os.replace(tmp, mp)
        return True
    except Exception as e:
        print(f"[TJ_NODE_ONE] write_json_meta error: {e}")
        if os.path.exists(tmp):
            try:
                os.remove(tmp)
            except Exception:
                pass
        return ok_png


def _scan(folder_key, extensions=None):
    exts = extensions or [".safetensors", ".ckpt", ".pt", ".pth"]
    try:
        bases = folder_paths.get_folder_paths(folder_key)
    except Exception:
        return ["none"]
    found = []
    for base in bases:
        if not os.path.isdir(base):
            continue
        for root, _, files in os.walk(base):
            for fn in files:
                if any(fn.lower().endswith(e) for e in exts):
                    found.append(os.path.relpath(os.path.join(root, fn), base))
    return sorted(found) if found else ["none"]


def _detector_choices():
    """The exact enum ComfyUI-H3-FaceRefine's H3FaceTrackCrop accepts for BOTH `detector`
    and `fallback_detector` (its own _detector_list() — the pack does not split these two
    inputs by bbox vs segm, both take the same full list, see
    SPEC_MINIMAX_H3_FACE_REFINE.md §16). We used to scan "bbox" and "segm" separately for
    our two dropdowns, which produced bare names (person_yolov8m-seg.pt) that don't match
    what the node actually validates against once Impact Pack registers a generic
    "ultralytics" folder key returning subfolder-prefixed names (segm\\person_yolov8m-
    seg.pt) — a real "Value not in list" failure, not a modelling choice. Mirror the
    pack's own union exactly (folder_paths keys "ultralytics_bbox" then "ultralytics", raw
    names, no path-stripping) so anything we show here is guaranteed valid.
    """
    names = []
    seen = set()
    for key in ("ultralytics_bbox", "ultralytics"):
        try:
            for n in folder_paths.get_filename_list(key):
                if n.lower().endswith(".pt") and n not in seen:
                    seen.add(n)
                    names.append(n)
        except Exception:
            pass
    if names:
        return names
    # Neither folder key registered (Impact Pack not installed) — walk both subfolders
    # directly, same fallback order the pack's own _load_detector() uses.
    out = []
    for sub in ("bbox", "segm"):
        out.extend(n for n in _scan_path(os.path.join(folder_paths.models_dir, "ultralytics", sub), extensions=[".pt"]) if n != "none")
    return out or ["none"]


def _scan_path(path, extensions=None):
    exts = extensions or [".safetensors", ".ckpt", ".pt", ".pth"]
    if not os.path.isdir(path):
        return ["none"]
    found = []
    for root, _, files in os.walk(path):
        for fn in files:
            if any(fn.lower().endswith(e) for e in exts):
                found.append(os.path.relpath(os.path.join(root, fn), path))
    return sorted(found) if found else ["none"]


def _read_safetensors_header(path):
    try:
        with open(path, "rb") as f:
            length_bytes = f.read(8)
            if len(length_bytes) < 8:
                return None
            import struct
            header_len = struct.unpack("<Q", length_bytes)[0]
            if header_len > 100 * 1024 * 1024:
                return None
            header_bytes = f.read(header_len)
        return json.loads(header_bytes.decode("utf-8"))
    except Exception:
        return None


def _extract_trigger_words(header):
    if not header:
        return []
    meta = header.get("__metadata__", {})
    if not isinstance(meta, dict):
        return []
    triggers = []
    v = meta.get("modelspec.trigger_phrase") or meta.get("trigger_phrase") or meta.get("trigger_word")
    if v and isinstance(v, str) and v.strip():
        triggers.extend([t.strip() for t in v.split(",") if t.strip()])
    raw = meta.get("ss_trigger_words")
    if raw:
        if isinstance(raw, str):
            try:
                parsed = json.loads(raw)
                if isinstance(parsed, list):
                    triggers.extend([str(t).strip() for t in parsed if str(t).strip()])
                elif isinstance(parsed, str) and parsed.strip():
                    triggers.extend([t.strip() for t in parsed.split(",") if t.strip()])
            except Exception:
                triggers.extend([t.strip() for t in raw.split(",") if t.strip()])
        elif isinstance(raw, list):
            triggers.extend([str(t).strip() for t in raw if str(t).strip()])
    tag_freq_raw = meta.get("ss_tag_frequency")
    if tag_freq_raw and not triggers:
        try:
            tag_freq = json.loads(tag_freq_raw) if isinstance(tag_freq_raw, str) else tag_freq_raw
            if isinstance(tag_freq, dict):
                all_tags = {}
                for ds_tags in tag_freq.values():
                    if isinstance(ds_tags, dict):
                        for tag, count in ds_tags.items():
                            all_tags[tag] = all_tags.get(tag, 0) + (count if isinstance(count, int) else 0)
                if all_tags:
                    top = sorted(all_tags.items(), key=lambda x: x[1], reverse=True)[:5]
                    triggers.extend([t for t, _ in top])
        except Exception:
            pass
    seen = set()
    result = []
    for t in triggers:
        if t.lower() not in seen:
            seen.add(t.lower())
            result.append(t)
    return result


# ════════════════════════════════════════════════════════════════════════════════
# Per-node config helpers
# ════════════════════════════════════════════════════════════════════════════════

def _atomic_write_json(path, obj, **dump_kw):
    """Write the JSON beside the file first, then swap it in. A crash or kill in the middle of the write used to leave a
    truncated settings file, which the next save then replaced with defaults plus the one changed value."""
    tmp = f"{path}.{os.getpid()}.{threading.get_ident()}.tmp"
    try:
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(obj, f, **dump_kw)
            f.flush()
            os.fsync(f.fileno())
        for attempt in range(8):          # Windows refuses the swap for a moment while another thread has the file open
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


def _keep_unreadable_json(path, err):
    """A settings file that exists but does not parse: keep a copy before anything saves over it."""
    try:
        keep = f"{path}.unreadable-{time.strftime('%Y%m%d-%H%M%S')}"
        shutil.copy2(path, keep)
        print(f"[TJ_STUDIO_ONE] {os.path.basename(path)} could not be read ({err}); a copy was kept as {os.path.basename(keep)}")
    except Exception:
        pass


def _load_config(path):
    last = None
    for attempt in range(5):
        try:
            with open(path, "r", encoding="utf-8") as f:
                return json.load(f)
        except FileNotFoundError:
            return {}
        except ValueError as e:           # the text is not JSON: keep a copy before a save replaces it
            _keep_unreadable_json(path, e)
            return {}
        except OSError as e:              # locked for a moment by a writer swapping it in: try again
            last = e
            time.sleep(0.03 * (attempt + 1))
    print(f"[TJ_STUDIO_ONE] {os.path.basename(path)} could not be opened: {last}")
    return {}


def _save_config(path, cfg):
    _atomic_write_json(path, cfg, ensure_ascii=False, indent=2)


# ── Favorites (per node) ──────────────────────────────────────────────────────

def _fav_path(node_key):
    return os.path.join(NODE_DIR, f"favorites_{node_key}.json")


def _load_favorites(node_key):
    path = _fav_path(node_key)
    if os.path.exists(path):
        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
            return set(data) if isinstance(data, list) else set()
        except Exception:
            return set()
    return set()


def _save_favorites(node_key, favset):
    _atomic_write_json(_fav_path(node_key), sorted(favset), ensure_ascii=False, indent=2)


def _favorites_add(node_key, filename):
    favs = _load_favorites(node_key)
    favs.add(filename)
    _save_favorites(node_key, favs)


def _favorites_remove(node_key, filename):
    favs = _load_favorites(node_key)
    favs.discard(filename)
    _save_favorites(node_key, favs)


# ════════════════════════════════════════════════════════════════════════════════
# Gallery helper (shared, parameterised by prefix/subfolder/node_key)
# ════════════════════════════════════════════════════════════════════════════════

def _make_gallery_handler(subfolder_default, node_key):
    async def handler(request):
        output_dir = _get_output_dir()
        try:
            offset = max(0, int(request.query.get("offset", 0)))
        except Exception:
            offset = 0
        try:
            limit = min(max(1, int(request.query.get("limit", 20))), 200)
        except Exception:
            limit = 20
        subf = request.query.get("subfolder", "")
        favonly = request.query.get("favonly", "0") == "1"
        try:
            search = _safe_resolve_output_path(output_dir, subf) if subf else output_dir
        except ValueError:
            return web.json_response({"images": [], "total": 0, "offset": offset, "limit": limit, "error": "invalid subfolder"}, status=400)
        assets_dir = os.path.normpath(_safe_resolve_output_path(output_dir, os.path.join(subfolder_default, "assets")))
        fav_names = _load_favorites(node_key)
        if favonly:
            subf_dir = os.path.normpath(_safe_resolve_output_path(output_dir, subfolder_default))
            unique = []
            missing = set()
            for name in fav_names:
                p = os.path.join(subf_dir, name)
                if os.path.isfile(p):
                    unique.append(p)
                else:
                    missing.add(name)
            if missing:
                _save_favorites(node_key, fav_names - missing)
            unique.sort(key=os.path.getmtime, reverse=True)
        else:
            search_norm = os.path.normpath(search)
            exclude_assets = not search_norm.startswith(assets_dir + os.sep) and search_norm != assets_dir
            unique = []
            if os.path.isdir(search):
                pngs = glob.glob(os.path.join(search, "**", "*.png"), recursive=True)
                filtered = [p for p in pngs if "pose" not in os.path.relpath(p, search).split(os.sep)[:-1] and (not exclude_assets or not os.path.normpath(p).startswith(assets_dir + os.sep))]
                unique = sorted(set(filtered), key=os.path.getmtime, reverse=True)
        images = []
        for f in unique[offset:offset + limit]:
            rel = os.path.relpath(os.path.dirname(f), output_dir)
            fname = os.path.basename(f)
            images.append({
                "filename": fname,
                "subfolder": "" if rel == "." else rel,
                "mtime": os.path.getmtime(f),
                "key": _file_key(fname, "" if rel == "." else rel),
                "has_meta": os.path.exists(_meta_path(f)) or os.path.exists(_meta_path_legacy(f)),
                "favorite": fname in fav_names,
            })
        return web.json_response({"images": images, "total": len(unique), "offset": offset, "limit": limit})
    return handler


def _make_save_meta_handler(prefix):
    async def handler(request):
        try:
            data = await request.json()
            filename = data.get("filename", "")
            subfolder = data.get("subfolder", "")
            meta = data.get("meta", {})
            if not filename:
                return web.json_response({"ok": False, "error": "no filename"})
            output_dir = _get_output_dir()
            try:
                vpath = _safe_resolve_output_path(output_dir, subfolder, filename)
            except ValueError:
                return web.json_response({"ok": False, "error": "invalid path"}, status=400)
            if not os.path.exists(vpath):
                return web.json_response({"ok": False, "error": f"not found: {vpath}"})
            ok = _write_json_meta(vpath, meta)
            if filename.lower().endswith(_TJ_SHARED_IMG_EXTS):
                asyncio.get_running_loop().run_in_executor(_THUMB_POOL, _tj_ensure_thumb, vpath, _tj_thumb_path(vpath))
            return web.json_response({"ok": ok, "filename": filename})
        except Exception as e:
            print(f"[TJ_NODE_ONE/{prefix}] save_meta error: {e}")
            return web.json_response({"ok": False, "error": str(e)})
    return handler


def _make_update_meta_handler(node_key):
    async def handler(request):
        try:
            data = await request.json()
            filename = data.get("filename", "")
            subfolder = data.get("subfolder", "")
            patch = data.get("patch", {})
            if not filename or not isinstance(patch, dict):
                return web.json_response({"ok": False, "error": "bad request"})
            output_dir = _get_output_dir()
            try:
                vpath = _safe_resolve_output_path(output_dir, subfolder, filename)
            except ValueError:
                return web.json_response({"ok": False, "error": "invalid path"}, status=400)
            if not os.path.exists(vpath):
                return web.json_response({"ok": False, "error": "image not found"})
            existing = _read_json_meta(vpath) or {}
            existing.update(patch)
            ok = _write_json_meta(vpath, existing)
            if "favorite" in patch:
                if patch["favorite"] is True:
                    _favorites_add(node_key, filename)
                else:
                    _favorites_remove(node_key, filename)
            return web.json_response({"ok": ok})
        except Exception as e:
            print(f"[TJ_NODE_ONE] update_meta error: {e}")
            return web.json_response({"ok": False, "error": str(e)})
    return handler


def _make_meta_get_handler():
    async def handler(request):
        filename = request.query.get("filename", "")
        subfolder = request.query.get("subfolder", "")
        if not filename:
            return web.json_response({"ok": False, "error": "no filename"})
        output_dir = _get_output_dir()
        try:
            vpath = _safe_resolve_output_path(output_dir, subfolder, filename)
        except ValueError:
            return web.json_response({"ok": False, "error": "invalid path"}, status=400)
        if not os.path.exists(vpath):
            return web.json_response({"ok": False, "error": "image not found"})
        meta = _read_json_meta(vpath)
        if meta is None:
            return web.json_response({"ok": False, "error": "no metadata"})
        return web.json_response({"ok": True, "meta": meta})
    return handler


def _make_open_folder_handler():
    async def handler(request):
        try:
            data = await request.json()
            filename = data.get("filename", "")
            subfolder = data.get("subfolder", "")
            if not filename:
                return web.json_response({"ok": False, "error": "no filename"})
            output_dir = _get_output_dir()
            try:
                vpath = _safe_resolve_output_path(output_dir, subfolder, filename)
            except ValueError:
                return web.json_response({"ok": False, "error": "invalid path"}, status=400)
            if not os.path.exists(vpath):
                return web.json_response({"ok": False, "error": "file not found"})
            import platform
            system = platform.system()
            if system == "Windows":
                _open_in_file_manager(["explorer", "/select,", vpath.replace("/", "\\")])
            elif system == "Darwin":
                _open_in_file_manager(["open", "-R", vpath])
            else:
                _open_in_file_manager(["xdg-open", os.path.dirname(vpath)])
            return web.json_response({"ok": True})
        except Exception as e:
            return web.json_response({"ok": False, "error": str(e)})
    return handler


def _make_delete_handler(node_key):
    async def handler(request):
        try:
            data = await request.json()
            filename = data.get("filename", "")
            subfolder = data.get("subfolder", "")
            if not filename:
                return web.json_response({"ok": False, "error": "filename required"}, status=400)
            output_dir = _get_output_dir()
            try:
                img_path = _safe_resolve_output_path(output_dir, subfolder, filename)
            except ValueError:
                return web.json_response({"ok": False, "error": "invalid path"}, status=400)
            if not os.path.exists(img_path):
                _delete_gallery_set(img_path)   # media already gone: still clear its leftover meta/thumbnails
                return web.json_response({"ok": False, "error": "file not found"}, status=404)
            failed = _delete_gallery_set(img_path)
            if failed:
                return web.json_response({"ok": False, "error": "could not delete: " + ", ".join(os.path.basename(p) for p in failed)})
            _favorites_remove(node_key, filename)
            return web.json_response({"ok": True})
        except Exception as e:
            return web.json_response({"ok": False, "error": str(e)})
    return handler


def _make_rename_handler(node_key):
    """Rename an output file in place (plus its sidecar json/thumb, if any) - used to
    strip VHS_VideoCombine's own "-audio" suffix off the final saved file so it matches
    the plain filename_prefix every other save path already produces."""
    async def handler(request):
        try:
            data = await request.json()
            filename = data.get("filename", "")
            subfolder = data.get("subfolder", "")
            new_filename = data.get("new_filename", "")
            if not filename or not new_filename:
                return web.json_response({"ok": False, "error": "filename and new_filename required"}, status=400)
            output_dir = _get_output_dir()
            try:
                old_path = _safe_resolve_output_path(output_dir, subfolder, filename)
                new_path = _safe_resolve_output_path(output_dir, subfolder, new_filename)
            except ValueError:
                return web.json_response({"ok": False, "error": "invalid path"}, status=400)
            if not os.path.exists(old_path):
                return web.json_response({"ok": False, "error": "file not found"}, status=404)
            if os.path.exists(new_path):
                return web.json_response({"ok": False, "error": "target already exists"}, status=409)
            os.rename(old_path, new_path)
            old_thumb, new_thumb = _tj_thumb_path(old_path), _tj_thumb_path(new_path)
            if os.path.exists(old_thumb) and not os.path.exists(new_thumb):
                os.rename(old_thumb, new_thumb)
            # video thumbnail (_thumbs/<name>.jpg): drop the old one, it is rebuilt under the new name
            try:
                os.remove(os.path.join(os.path.dirname(old_path), "_thumbs", os.path.basename(old_path) + ".jpg"))
            except OSError:
                pass
            for old_json, new_json in ((_meta_path(old_path), _meta_path(new_path)),
                                        (_meta_path_legacy(old_path), _meta_path_legacy(new_path))):
                if os.path.exists(old_json) and not os.path.exists(new_json):
                    try:
                        os.rename(old_json, new_json)
                    except Exception:
                        pass
            return web.json_response({"ok": True, "filename": new_filename})
        except Exception as e:
            return web.json_response({"ok": False, "error": str(e)})
    return handler


def _make_copy_to_input_handler(prefix):
    async def handler(request):
        import uuid as _uuid
        data = await request.json()
        filename = data.get("filename", "")
        subfolder = data.get("subfolder", "") or ""
        img_type = data.get("type", "output")
        if img_type == "output":
            base = folder_paths.get_output_directory()
        elif img_type == "temp":
            base = folder_paths.get_temp_directory()
        else:
            base = folder_paths.get_input_directory()
        try:
            src = _safe_resolve_path(base, subfolder, filename)
        except ValueError:
            return web.json_response({"ok": False, "error": "invalid path"}, status=400)
        if not os.path.isfile(src):
            return web.json_response({"ok": False, "error": "source not found"}, status=404)
        new_name = f"{prefix}_{_uuid.uuid4().hex[:8]}_{os.path.basename(filename)}"
        dst = os.path.join(folder_paths.get_input_directory(), new_name)
        shutil.copy2(src, dst)
        return web.json_response({"ok": True, "filename": new_name})
    return handler


@PromptServer.instance.routes.get("/minimax_h3_one/vram_stats")
async def mmh3_vram_stats(request):
    """VRAM + system RAM right now, for sampling during a run.

    A render that falls off the VRAM cliff does not error — on Windows the driver spills
    to system RAM, and then to the pagefile, and the only symptom is that steps take
    tens of times longer. That looks identical to a hang, and by the time anyone looks
    the numbers that would explain it are gone. Sampling this during the run and storing
    the extremes with the clip is what makes the next occurrence diagnosable instead of
    a guess.
    """
    out = {"ok": True}
    try:
        import torch
        if torch.cuda.is_available():
            free_b, total_b = torch.cuda.mem_get_info()
            out["vramFreeMiB"]  = round(free_b / 2**20)
            out["vramTotalMiB"] = round(total_b / 2**20)
            out["vramUsedMiB"]  = round((total_b - free_b) / 2**20)
            out["vramReservedMiB"] = round(torch.cuda.memory_reserved() / 2**20)
    except Exception as e:
        out["vramError"] = str(e)
    # GPU temperature is a more honest "is it actually computing" signal than utilisation.
    # Utilisation counts a kernel as resident even while it stalls waiting on weights
    # coming back over PCIe, so a spilling render still reads 100%. Temperature only rises
    # when the SMs are doing arithmetic: on this card idle sits at ~52C, and anything
    # under 60C during sampling means the work is not happening. Power tracks the same
    # thing with less thermal lag.
    try:
        import pynvml
        pynvml.nvmlInit()
        h = pynvml.nvmlDeviceGetHandleByIndex(0)
        out["gpuTempC"] = pynvml.nvmlDeviceGetTemperature(h, pynvml.NVML_TEMPERATURE_GPU)
        out["gpuPowerW"] = round(pynvml.nvmlDeviceGetPowerUsage(h) / 1000.0, 1)
        out["gpuUtilPct"] = pynvml.nvmlDeviceGetUtilizationRates(h).gpu
    except Exception:
        pass  # no NVML — the VRAM numbers above still stand on their own
    try:
        if os.name == "nt":
            import ctypes

            class _MEMSTAT(ctypes.Structure):
                _fields_ = [
                    ("dwLength", ctypes.c_ulong), ("dwMemoryLoad", ctypes.c_ulong),
                    ("ullTotalPhys", ctypes.c_ulonglong), ("ullAvailPhys", ctypes.c_ulonglong),
                    ("ullTotalPageFile", ctypes.c_ulonglong), ("ullAvailPageFile", ctypes.c_ulonglong),
                    ("ullTotalVirtual", ctypes.c_ulonglong), ("ullAvailVirtual", ctypes.c_ulonglong),
                    ("sullAvailExtendedVirtual", ctypes.c_ulonglong),
                ]

            st = _MEMSTAT()
            st.dwLength = ctypes.sizeof(_MEMSTAT)
            ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(st))
            out["ramFreeMiB"]      = round(st.ullAvailPhys / 2**20)
            out["ramTotalMiB"]     = round(st.ullTotalPhys / 2**20)
            out["pagefileFreeMiB"] = round(st.ullAvailPageFile / 2**20)
    except Exception as e:
        out["ramError"] = str(e)
    return web.json_response(out)


def _make_discard_input_handler(prefix):
    """Delete a file that _make_copy_to_input_handler put in input/.

    Every copy_to_input call mints a new `<prefix>_<uuid8>_<name>`, so anything that copies
    a file in to feed a one-off graph has to take it back out again or the input folder
    grows without bound — the same leak the relay's chain frames caused. Only names that
    match that pattern are accepted, so this can never be pointed at a user's own asset.
    """
    async def handler(request):
        data = await request.json()
        filename = os.path.basename(data.get("filename", "") or "")
        if not re.match(rf"^{re.escape(prefix)}_(?:seed_)?[0-9a-f]{{8}}[_.]", filename):   # the names copy_to_input / clip_last_frame mint
            return web.json_response({"ok": False, "error": "not a copied file"}, status=400)
        try:
            path = _safe_resolve_path(folder_paths.get_input_directory(), "", filename)
        except ValueError:
            return web.json_response({"ok": False, "error": "invalid path"}, status=400)
        try:
            if os.path.isfile(path):
                os.remove(path)
        except Exception as e:
            return web.json_response({"ok": False, "error": str(e)}, status=500)
        return web.json_response({"ok": True})
    return handler


def _make_lora_triggers_handler():
    async def handler(request):
        lora_name = request.query.get("name", "")
        if not lora_name:
            return web.json_response({"ok": False, "error": "no name"}, status=400)
        try:
            bases = folder_paths.get_folder_paths("loras")
        except Exception:
            return web.json_response({"ok": False, "error": "cannot resolve loras folder"}, status=500)
        for base in bases:
            candidate = os.path.normpath(os.path.join(base, lora_name))
            try:
                Path(candidate).resolve().relative_to(Path(base).resolve())
            except Exception:
                continue
            if os.path.isfile(candidate) and candidate.lower().endswith(".safetensors"):
                header = _read_safetensors_header(candidate)
                triggers = _extract_trigger_words(header)
                return web.json_response({"ok": True, "triggers": triggers, "name": lora_name})
        return web.json_response({"ok": False, "error": "file not found", "triggers": []})
    return handler


def _make_bgremoval_handler():
    async def handler(request):
        try:
            models_dir = folder_paths.models_dir
        except Exception:
            models_dir = os.path.join(os.path.dirname(os.path.dirname(NODE_DIR)), "models")
        bg_dir = os.path.join(models_dir, "background_removal")
        found = []
        exts = [".safetensors", ".onnx", ".pt", ".pth"]
        if os.path.isdir(bg_dir):
            for fn in os.listdir(bg_dir):
                if any(fn.lower().endswith(e) for e in exts):
                    found.append(fn)
        return web.json_response({"models": sorted(found)})
    return handler


def _serve_workflow(rel_path):
    async def handler(request):
        path = os.path.join(NODE_DIR, rel_path)
        if not os.path.exists(path):
            return web.Response(status=404, text=f"{rel_path} not found")
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        return web.json_response(data)
    return handler


# ════════════════════════════════════════════════════════════════════════════════
# Route registration — flux_klein
# ════════════════════════════════════════════════════════════════════════════════

# Workflows
PromptServer.instance.routes.get("/flux_klein/workflow_t2i")(_serve_workflow("workflows/klein/t2i_workflow.json"))
PromptServer.instance.routes.get("/flux_klein/workflow_i2i")(_serve_workflow("workflows/klein/i2i_workflow.json"))
PromptServer.instance.routes.get("/flux_klein/workflow_edit")(_serve_workflow("workflows/klein/edit_workflow.json"))
PromptServer.instance.routes.get("/flux_klein/workflow_inpaint")(_serve_workflow("workflows/klein/inpaint_workflow.json"))
PromptServer.instance.routes.get("/flux_klein/workflow_outpaint")(_serve_workflow("workflows/klein/outpaint_workflow.json"))
PromptServer.instance.routes.get("/flux_klein/workflow_faceswap")(_serve_workflow("workflows/klein/faceswap_workflow.json"))
PromptServer.instance.routes.get("/flux_klein/workflow_remove_bg")(_serve_workflow("workflows/klein/remove_bg_workflow.json"))

PromptServer.instance.routes.get("/flux_klein/bgremoval_models")(_make_bgremoval_handler())
PromptServer.instance.routes.get("/flux_klein/gallery")(_make_gallery_handler(FK_SUBFOLDER, "klein"))
PromptServer.instance.routes.post("/flux_klein/save_meta")(_make_save_meta_handler("klein"))
PromptServer.instance.routes.post("/flux_klein/update_meta")(_make_update_meta_handler("klein"))
PromptServer.instance.routes.get("/flux_klein/meta")(_make_meta_get_handler())
PromptServer.instance.routes.post("/flux_klein/open_folder")(_make_open_folder_handler())
PromptServer.instance.routes.post("/flux_klein/delete")(_make_delete_handler("klein"))
PromptServer.instance.routes.post("/flux_klein/copy_to_input")(_make_copy_to_input_handler("fk"))
PromptServer.instance.routes.get("/flux_klein/lora_triggers")(_make_lora_triggers_handler())


@PromptServer.instance.routes.get("/flux_klein/config")
async def fk_get_config(request):
    cfg = _load_config(FK_CONFIG_PATH)
    return web.json_response({
        "dummy": cfg.get("dummy", ""),
        "lora_triggers_custom": cfg.get("lora_triggers_custom", {}),
        "t2i_templates": cfg.get("t2i_templates", []),
        "discover_prompts": cfg.get("discover_prompts", {}),
        "autofill_prompts": cfg.get("autofill_prompts", {}),
        "save_subfolder": cfg.get("save_subfolder") or FK_SUBFOLDER,
        "output_mode_visible": cfg.get("output_mode_visible", True),
        "selected_model":        cfg.get("selected_model", ""),
        "selected_text_encoder": cfg.get("selected_text_encoder", ""),
        "selected_vae":          cfg.get("selected_vae", ""),
        "negative_prompt":       cfg.get("negative_prompt", ""),
        "prompt_suffix":         cfg.get("prompt_suffix", ""),
    })


@PromptServer.instance.routes.post("/flux_klein/config")
async def fk_save_config(request):
    try:
        patch = await request.json()
        if not isinstance(patch, dict):
            return web.json_response({"ok": False, "error": "invalid payload"}, status=400)
        cfg = _load_config(FK_CONFIG_PATH)
        cfg.update(patch)
        _save_config(FK_CONFIG_PATH, cfg)
        return web.json_response({"ok": True})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


@PromptServer.instance.routes.get("/flux_klein/seedvr2_models")
async def fk_get_seedvr2_models(request):
    seedvr2_dir = os.path.join(folder_paths.models_dir, "SEEDVR2")
    models = _scan_path(seedvr2_dir)
    return web.json_response({"models": models})


@PromptServer.instance.routes.get("/flux_klein/models")
async def fk_get_models(request):
    try:
        # graph_builder_klein.js already emits UnetLoaderGGUF for a .gguf unet_name —
        # _scan()'s default extensions never included .gguf, so one could never actually
        # be picked here even though the graph builder was ready for it.
        diff = _scan("diffusion_models", [".safetensors", ".gguf", ".ckpt", ".pt", ".pth"])
    except Exception:
        diff = ["none"]
    try:
        te = _scan("text_encoders")
    except Exception:
        te = ["none"]
    try:
        vaes = _scan("vae")
    except Exception:
        vaes = ["none"]
    loras = _scan("loras")
    return web.json_response({"diffusion_models": diff, "text_encoders": te, "vaes": vaes, "loras": loras})


class _StampedDict(dict):
    """A dict that remembers when each key was last set (Image Studio One picks the newest model's result)."""
    def __init__(self, *a, **k):
        super().__init__(*a, **k)
        self.stamps = {}

    def __setitem__(self, key, value):
        super().__setitem__(key, value)
        self.stamps[key] = time.time()


_fk_last_images = _StampedDict()


@PromptServer.instance.routes.post("/flux_klein/set_last_image")
async def fk_set_last_image(request):
    data = await request.json()
    uid = str(data.get("unique_id", ""))
    if uid:
        _fk_last_images[uid] = {**data.get("image", {}), "run": data.get("run") or {}}
    return web.json_response({"ok": True})


# ════════════════════════════════════════════════════════════════════════════════
# Route registration — z_image_turbo
# ════════════════════════════════════════════════════════════════════════════════

# Workflows
PromptServer.instance.routes.get("/z_image_turbo/workflow_t2i")(_serve_workflow("workflows/zimage/t2i_workflow.json"))
PromptServer.instance.routes.get("/z_image_turbo/workflow_i2i")(_serve_workflow("workflows/zimage/i2i_workflow.json"))
PromptServer.instance.routes.get("/z_image_turbo/workflow_inpaint")(_serve_workflow("workflows/zimage/inpaint_workflow.json"))
PromptServer.instance.routes.get("/z_image_turbo/workflow_outpaint")(_serve_workflow("workflows/zimage/outpaint_workflow.json"))
PromptServer.instance.routes.get("/z_image_turbo/workflow_controlnet")(_serve_workflow("workflows/zimage/controlnet_workflow.json"))
PromptServer.instance.routes.get("/z_image_turbo/workflow_face_redraw")(_serve_workflow("workflows/zimage/face_redraw_workflow.json"))
PromptServer.instance.routes.get("/z_image_turbo/workflow_remove_bg")(_serve_workflow("workflows/zimage/remove_bg_workflow.json"))

PromptServer.instance.routes.get("/z_image_turbo/bgremoval_models")(_make_bgremoval_handler())
PromptServer.instance.routes.get("/z_image_turbo/gallery")(_make_gallery_handler(ZIT_SUBFOLDER, "zimage"))
PromptServer.instance.routes.post("/z_image_turbo/save_meta")(_make_save_meta_handler("zimage"))
PromptServer.instance.routes.post("/z_image_turbo/update_meta")(_make_update_meta_handler("zimage"))
PromptServer.instance.routes.get("/z_image_turbo/meta")(_make_meta_get_handler())
PromptServer.instance.routes.post("/z_image_turbo/open_folder")(_make_open_folder_handler())
PromptServer.instance.routes.post("/z_image_turbo/delete")(_make_delete_handler("zimage"))
PromptServer.instance.routes.post("/z_image_turbo/copy_to_input")(_make_copy_to_input_handler("zit"))
PromptServer.instance.routes.get("/z_image_turbo/lora_triggers")(_make_lora_triggers_handler())


@PromptServer.instance.routes.get("/z_image_turbo/config")
async def zit_get_config(request):
    cfg = _load_config(ZIT_CONFIG_PATH)
    return web.json_response({
        "dummy": cfg.get("dummy", ""),
        "lora_triggers_custom": cfg.get("lora_triggers_custom", {}),
        "t2i_templates": cfg.get("t2i_templates", []),
        "discover_prompts": cfg.get("discover_prompts", {}),
        "autofill_prompts": cfg.get("autofill_prompts", {}),
        "save_subfolder": cfg.get("save_subfolder") or ZIT_SUBFOLDER,
        "output_mode_visible": cfg.get("output_mode_visible", True),
        "selected_model":        cfg.get("selected_model", ""),
        "selected_text_encoder": cfg.get("selected_text_encoder", ""),
        "selected_vae":          cfg.get("selected_vae", ""),
        "negative_prompt":       cfg.get("negative_prompt", ""),
        "prompt_suffix":         cfg.get("prompt_suffix", ""),
    })


@PromptServer.instance.routes.post("/z_image_turbo/config")
async def zit_save_config(request):
    try:
        patch = await request.json()
        if not isinstance(patch, dict):
            return web.json_response({"ok": False, "error": "invalid payload"}, status=400)
        cfg = _load_config(ZIT_CONFIG_PATH)
        cfg.update(patch)
        _save_config(ZIT_CONFIG_PATH, cfg)
        return web.json_response({"ok": True})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


@PromptServer.instance.routes.get("/z_image_turbo/seedvr2_models")
async def zit_get_seedvr2_models(request):
    seedvr2_dir = os.path.join(folder_paths.models_dir, "SEEDVR2")
    models = _scan_path(seedvr2_dir)
    return web.json_response({"models": models})


@PromptServer.instance.routes.get("/z_image_turbo/models")
async def zit_get_models(request):
    try:
        diff = _scan("diffusion_models", [".safetensors", ".gguf", ".ckpt", ".pt", ".pth"])
    except Exception:
        diff = ["none"]
    try:
        te = _scan("text_encoders")
    except Exception:
        te = ["none"]
    try:
        vaes = _scan("vae")
    except Exception:
        vaes = ["none"]
    loras = _scan("loras")
    try:
        patches = _scan("model_patches", extensions=[".safetensors"])
    except Exception:
        patches = ["none"]
    try:
        import folder_paths as fp
        ultra_paths = fp.get_folder_paths("ultralytics")
        face_detectors = []
        if ultra_paths:
            for subdir in ("bbox", "segm"):
                subdir_path = os.path.join(ultra_paths[0], subdir)
                if os.path.isdir(subdir_path):
                    for fname in sorted(os.listdir(subdir_path)):
                        if fname.endswith(".pt"):
                            face_detectors.append(f"{subdir}/{fname}")
        if not face_detectors:
            face_detectors = ["none"]
    except Exception:
        face_detectors = ["none"]
    return web.json_response({
        "diffusion_models": diff, "text_encoders": te, "vaes": vaes,
        "loras": loras, "model_patches": patches, "face_detectors": face_detectors,
    })


_zit_last_images = _StampedDict()


@PromptServer.instance.routes.post("/z_image_turbo/set_last_image")
async def zit_set_last_image(request):
    data = await request.json()
    uid = str(data.get("unique_id", ""))
    _zit_last_images[uid] = {**data.get("image", {}), "run": data.get("run") or {}}
    return web.json_response({"ok": True})


@PromptServer.instance.routes.post("/z_image_turbo/free_memory")
async def zit_free_memory(request):
    import aiohttp
    try:
        async with aiohttp.ClientSession() as session:
            async with session.post(
                "http://127.0.0.1:8188/free",
                json={"unload_models": True, "free_memory": True},
                timeout=aiohttp.ClientTimeout(total=30),
            ) as resp:
                return web.json_response({"ok": resp.status == 200})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


# ════════════════════════════════════════════════════════════════════════════════
# Route registration — krea2_one
# ════════════════════════════════════════════════════════════════════════════════

PromptServer.instance.routes.get("/krea2_one/gallery")(_make_gallery_handler(K2_SUBFOLDER, "krea2"))
PromptServer.instance.routes.post("/krea2_one/save_meta")(_make_save_meta_handler("krea2"))
PromptServer.instance.routes.post("/krea2_one/update_meta")(_make_update_meta_handler("krea2"))
PromptServer.instance.routes.get("/krea2_one/meta")(_make_meta_get_handler())
PromptServer.instance.routes.post("/krea2_one/open_folder")(_make_open_folder_handler())
PromptServer.instance.routes.post("/krea2_one/delete")(_make_delete_handler("krea2"))
PromptServer.instance.routes.post("/krea2_one/copy_to_input")(_make_copy_to_input_handler("k2"))
PromptServer.instance.routes.get("/krea2_one/lora_triggers")(_make_lora_triggers_handler())


@PromptServer.instance.routes.get("/krea2_one/config")
async def k2_get_config(request):
    cfg = _load_config(K2_CONFIG_PATH)
    return web.json_response({
        "selected_model":        cfg.get("selected_model",        "krea2_turbo_fp8_scaled.safetensors"),
        "selected_text_encoder": cfg.get("selected_text_encoder", "qwen3vl_4b_fp8_scaled.safetensors"),
        "selected_vae":          cfg.get("selected_vae",          "qwen_image_vae.safetensors"),
        "save_subfolder":        cfg.get("save_subfolder")        or K2_SUBFOLDER,
        "output_mode_visible":   cfg.get("output_mode_visible",   True),
        "negative_prompt":       cfg.get("negative_prompt",       ""),
        "prompt_suffix":         cfg.get("prompt_suffix",         ""),
        "control_lora":          cfg.get("control_lora",          "none"),
        "control_lora_depth":    cfg.get("control_lora_depth",    cfg.get("control_lora", "none")),
        "control_lora_canny":    cfg.get("control_lora_canny",    "none"),
        "control_strength":      cfg.get("control_strength",      1.0),
        "control_channel_mode":  cfg.get("control_channel_mode",  "rgb"),
        "control_normalize":     cfg.get("control_normalize",     "per_image_minmax"),
        "control_invert":        cfg.get("control_invert",        False),
        "depth_ckpt":            cfg.get("depth_ckpt",            "depth_anything_v2_vitl.pth"),
        "preproc_resolution":    cfg.get("preproc_resolution",    512),
        "identity_lora":          cfg.get("identity_lora",          "none"),
        "identity_lora_strength": cfg.get("identity_lora_strength", 1.0),
    })


@PromptServer.instance.routes.post("/krea2_one/config")
async def k2_save_config(request):
    try:
        patch = await request.json()
        if not isinstance(patch, dict):
            return web.json_response({"ok": False, "error": "invalid payload"}, status=400)
        cfg = _load_config(K2_CONFIG_PATH)
        cfg.update(patch)
        _save_config(K2_CONFIG_PATH, cfg)
        return web.json_response({"ok": True})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


@PromptServer.instance.routes.get("/krea2_one/seedvr2_models")
async def k2_get_seedvr2_models(request):
    seedvr2_dir = os.path.join(folder_paths.models_dir, "SEEDVR2")
    models = _scan_path(seedvr2_dir)
    return web.json_response({"models": models})


@PromptServer.instance.routes.get("/krea2_one/models")
async def k2_get_models(request):
    try:
        diff = _scan("diffusion_models", [".safetensors", ".gguf", ".ckpt", ".pt", ".pth"])
    except Exception:
        diff = ["none"]
    try:
        gguf_list = _scan("gguf", extensions=[".gguf"])
    except Exception:
        gguf_list = []
    try:
        te = _scan("text_encoders")
    except Exception:
        te = ["none"]
    try:
        vaes = _scan("vae")
    except Exception:
        vaes = ["none"]
    loras = _scan("loras")
    # Merge gguf into diffusion_models list for model selector
    all_models = list(dict.fromkeys([m for m in diff + gguf_list if m != "none"])) or ["none"]
    return web.json_response({
        "diffusion_models": all_models,
        "gguf": gguf_list if gguf_list else [],
        "text_encoders": te,
        "vaes": vaes,
        "loras": loras,
    })


_k2_last_images = _StampedDict()

# ── Image Studio ONE · UPSCALE tab (its own folder, gallery and metadata) ──
UP_SUBFOLDER = "one_upscale"
_up_last_images = _StampedDict()
PromptServer.instance.routes.get("/upscale_one/gallery")(_make_gallery_handler(UP_SUBFOLDER, "upscale"))
PromptServer.instance.routes.post("/upscale_one/save_meta")(_make_save_meta_handler("upscale"))
PromptServer.instance.routes.post("/upscale_one/update_meta")(_make_update_meta_handler("upscale"))
PromptServer.instance.routes.get("/upscale_one/meta")(_make_meta_get_handler())
PromptServer.instance.routes.post("/upscale_one/open_folder")(_make_open_folder_handler())
PromptServer.instance.routes.post("/upscale_one/delete")(_make_delete_handler("upscale"))
PromptServer.instance.routes.post("/upscale_one/copy_to_input")(_make_copy_to_input_handler("up"))


@PromptServer.instance.routes.post("/upscale_one/set_last_image")
async def up_set_last_image(request):
    data = await request.json()
    uid = str(data.get("unique_id", ""))
    if uid:
        _up_last_images[uid] = {**data.get("image", {}), "run": data.get("run") or {}}
    return web.json_response({"ok": True})



@PromptServer.instance.routes.post("/krea2_one/set_last_image")
async def k2_set_last_image(request):
    data = await request.json()
    uid = str(data.get("unique_id", ""))
    if uid:
        _k2_last_images[uid] = {**data.get("image", {}), "run": data.get("run") or {}}
    return web.json_response({"ok": True})


# ════════════════════════════════════════════════════════════════════════════════
# Route registration — sdxl_one
# ════════════════════════════════════════════════════════════════════════════════

PromptServer.instance.routes.get("/sdxl_one/gallery")(_make_gallery_handler(SDXL_SUBFOLDER, "sdxl_one"))
PromptServer.instance.routes.post("/sdxl_one/save_meta")(_make_save_meta_handler("sdxl_one"))
PromptServer.instance.routes.post("/sdxl_one/update_meta")(_make_update_meta_handler("sdxl_one"))
PromptServer.instance.routes.get("/sdxl_one/meta")(_make_meta_get_handler())
PromptServer.instance.routes.post("/sdxl_one/open_folder")(_make_open_folder_handler())
PromptServer.instance.routes.post("/sdxl_one/delete")(_make_delete_handler("sdxl_one"))
PromptServer.instance.routes.post("/sdxl_one/copy_to_input")(_make_copy_to_input_handler("sdxl"))
PromptServer.instance.routes.get("/sdxl_one/lora_triggers")(_make_lora_triggers_handler())


@PromptServer.instance.routes.get("/sdxl_one/config")
async def sdxl_get_config(request):
    cfg = _load_config(SDXL_CONFIG_PATH)
    return web.json_response({
        "model_loader_mode":    cfg.get("model_loader_mode",    "checkpoint"),
        # Save All writes selected_* — returning only the old unprefixed keys meant the saved
        # model was never restored into a fresh node, so Generate had no model to run.
        "selected_checkpoint":  cfg.get("selected_checkpoint",  ""),
        "selected_refiner":     cfg.get("selected_refiner",     ""),
        "selected_unet":        cfg.get("selected_unet",        ""),
        "selected_clip_l":      cfg.get("selected_clip_l",      ""),
        "selected_clip_g":      cfg.get("selected_clip_g",      ""),
        "selected_vae":         cfg.get("selected_vae",         ""),
        "checkpoint":           cfg.get("checkpoint",           "none"),
        "refiner_checkpoint":   cfg.get("refiner_checkpoint",   "none"),
        "use_refiner":          cfg.get("use_refiner",          False),
        "refiner_step_frac":    cfg.get("refiner_step_frac",    0.8),
        "unet":                 cfg.get("unet",                 "none"),
        "clip_l":               cfg.get("clip_l",               "none"),
        "clip_g":               cfg.get("clip_g",               "none"),
        "vae":                  cfg.get("vae",                  "none"),
        "negative_prompt":      cfg.get("negative_prompt",      ""),
        "prompt_suffix":        cfg.get("prompt_suffix",        ""),
        "output_mode_visible":  cfg.get("output_mode_visible",  True),
        "save_subfolder":       cfg.get("save_subfolder")       or SDXL_SUBFOLDER,
        "language":             cfg.get("language",             "en"),
    })


@PromptServer.instance.routes.post("/sdxl_one/config")
async def sdxl_save_config(request):
    try:
        patch = await request.json()
        if not isinstance(patch, dict):
            return web.json_response({"ok": False, "error": "invalid payload"}, status=400)
        cfg = _load_config(SDXL_CONFIG_PATH)
        cfg.update(patch)
        _save_config(SDXL_CONFIG_PATH, cfg)
        return web.json_response({"ok": True})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


@PromptServer.instance.routes.get("/sdxl_one/models")
async def sdxl_get_models(request):
    try:
        checkpoints = _scan("checkpoints")
    except Exception:
        checkpoints = ["none"]
    try:
        unets = _scan("unet", [".safetensors", ".gguf", ".ckpt", ".pt", ".pth"]) if hasattr(folder_paths, "get_folder_paths") else ["none"]
    except Exception:
        unets = ["none"]
    try:
        diff = _scan("diffusion_models", [".safetensors", ".gguf", ".ckpt", ".pt", ".pth"])
    except Exception:
        diff = ["none"]
    all_unets = list(dict.fromkeys([m for m in unets + diff if m != "none"])) or ["none"]
    try:
        te = _scan("text_encoders")
    except Exception:
        te = ["none"]
    try:
        vaes = _scan("vae")
    except Exception:
        vaes = ["none"]
    loras = _scan("loras")
    return web.json_response({
        "checkpoints":    checkpoints,
        "unets":          all_unets,
        "text_encoders":  te,
        "vaes":           vaes,
        "loras":          loras,
    })


@PromptServer.instance.routes.get("/sdxl_one/esrgan_models")
async def sdxl_get_esrgan_models(request):
    upscale_dir = os.path.join(folder_paths.models_dir, "upscale_models")
    models = _scan_path(upscale_dir, extensions=[".pt", ".pth", ".safetensors", ".bin"])
    return web.json_response({"models": models})


@PromptServer.instance.routes.get("/sdxl_one/seedvr2_models")
async def sdxl_get_seedvr2_models(request):
    seedvr2_dir = os.path.join(folder_paths.models_dir, "SEEDVR2")
    models = _scan_path(seedvr2_dir)
    return web.json_response({"models": models})


_sdxl_last_images = _StampedDict()


@PromptServer.instance.routes.post("/sdxl_one/set_last_image")
async def sdxl_set_last_image(request):
    data = await request.json()
    uid = str(data.get("unique_id", ""))
    if uid:
        _sdxl_last_images[uid] = {**data.get("image", {}), "run": data.get("run") or {}}
    return web.json_response({"ok": True})


# ════════════════════════════════════════════════════════════════════════════════
# Qwen Image Edit 2511 ONE — routes
# ════════════════════════════════════════════════════════════════════════════════

PromptServer.instance.routes.get("/qwen2511_one/gallery")(_make_gallery_handler(QE_SUBFOLDER, "qwen2511"))


PromptServer.instance.routes.post("/qwen2511_one/save_meta")(_make_save_meta_handler("qwen2511"))
PromptServer.instance.routes.post("/qwen2511_one/update_meta")(_make_update_meta_handler("qwen2511"))
PromptServer.instance.routes.get("/qwen2511_one/meta")(_make_meta_get_handler())


@PromptServer.instance.routes.post("/qwen2511_one/open_folder")
async def qe_open_folder(request):
    data = await request.json()
    output_dir = _get_output_dir()
    try:
        path = _safe_resolve_output_path(output_dir, data.get("subfolder",""), data.get("filename",""))
        folder = str(Path(path).parent)
        if os.name == "nt":
            _open_in_file_manager(["explorer", folder])
        elif os.uname().sysname == "Darwin":
            _open_in_file_manager(["open", folder])
        else:
            _open_in_file_manager(["xdg-open", folder])
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})
    return web.json_response({"ok": True})


PromptServer.instance.routes.post("/qwen2511_one/delete")(_make_delete_handler("qwen2511"))


@PromptServer.instance.routes.post("/qwen2511_one/copy_to_input")
async def qe_copy_to_input(request):
    data      = await request.json()
    filename  = data.get("filename","")
    subfolder = data.get("subfolder","") or ""
    img_type  = data.get("type","output")
    try:
        if img_type == "output":
            base = _get_output_dir()
        elif img_type == "temp":
            base = folder_paths.get_temp_directory()
        else:
            base = folder_paths.get_input_directory()
        src = _safe_resolve_path(base, subfolder, filename)
        dst_dir  = folder_paths.get_input_directory()
        dst_name = f"qe2511_{int(time.time()*1000)}_{os.path.basename(filename)}"
        dst_path = os.path.join(dst_dir, dst_name)
        shutil.copy2(src, dst_path)
        return web.json_response({"ok": True, "filename": dst_name})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


PromptServer.instance.routes.get("/qwen2511_one/lora_triggers")(_make_lora_triggers_handler())


@PromptServer.instance.routes.get("/qwen2511_one/seedvr2_models")
async def qe_seedvr2_models(request):
    seedvr2_dir = os.path.join(folder_paths.models_dir, "SEEDVR2")
    models = _scan_path(seedvr2_dir) if os.path.isdir(seedvr2_dir) else []
    return web.json_response({"models": models or ["none"]})


@PromptServer.instance.routes.get("/qwen2511_one/config")
async def qe_get_config(request):
    try:
        with open(QE_CONFIG_PATH, "r", encoding="utf-8") as f:
            return web.json_response(json.load(f))
    except Exception:
        return web.json_response({})


@PromptServer.instance.routes.post("/qwen2511_one/config")
async def qe_post_config(request):
    data = await request.json()
    try:
        cfg = _load_config(QE_CONFIG_PATH)
        cfg.update(data)
        _atomic_write_json(QE_CONFIG_PATH, cfg, indent=2)
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})
    return web.json_response({"ok": True})


@PromptServer.instance.routes.get("/qwen2511_one/models")
async def qe_get_models(request):
    try:
        diff = _scan("diffusion_models", [".safetensors", ".gguf", ".ckpt", ".pt", ".pth"])
    except Exception:
        diff = ["none"]
    try:
        gguf_list = _scan("gguf", extensions=[".gguf"])
    except Exception:
        gguf_list = []
    try:
        te = _scan("text_encoders")
    except Exception:
        te = ["none"]
    try:
        vaes = _scan("vae")
    except Exception:
        vaes = ["none"]
    loras = _scan("loras")
    all_models = list(dict.fromkeys([m for m in diff + gguf_list if m != "none"])) or ["none"]
    return web.json_response({
        "diffusion_models": all_models,
        "gguf": gguf_list if gguf_list else [],
        "text_encoders": te,
        "vaes": vaes,
        "loras": loras,
    })


_qe_last_images = _StampedDict()


@PromptServer.instance.routes.post("/qwen2511_one/set_last_image")
async def qe_set_last_image(request):
    data = await request.json()
    uid = str(data.get("unique_id", ""))
    if uid:
        _qe_last_images[uid] = {**data.get("image", {}), "run": data.get("run") or {}}
    return web.json_response({"ok": True})


# ════════════════════════════════════════════════════════════════════════════════
# Qwen Image 2.1 ONE — routes (mirrors /qwen2511_one/* 1:1 under a new prefix)
# ════════════════════════════════════════════════════════════════════════════════

PromptServer.instance.routes.get("/qwenimage21_one/gallery")(_make_gallery_handler(Q21_SUBFOLDER, "qwen21"))


PromptServer.instance.routes.post("/qwenimage21_one/save_meta")(_make_save_meta_handler("qwen21"))
PromptServer.instance.routes.post("/qwenimage21_one/update_meta")(_make_update_meta_handler("qwen21"))
PromptServer.instance.routes.get("/qwenimage21_one/meta")(_make_meta_get_handler())


@PromptServer.instance.routes.post("/qwenimage21_one/open_folder")
async def q21_open_folder(request):
    data = await request.json()
    output_dir = _get_output_dir()
    try:
        path = _safe_resolve_output_path(output_dir, data.get("subfolder",""), data.get("filename",""))
        folder = str(Path(path).parent)
        if os.name == "nt":
            _open_in_file_manager(["explorer", folder])
        elif os.uname().sysname == "Darwin":
            _open_in_file_manager(["open", folder])
        else:
            _open_in_file_manager(["xdg-open", folder])
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})
    return web.json_response({"ok": True})


PromptServer.instance.routes.post("/qwenimage21_one/delete")(_make_delete_handler("qwen21"))


@PromptServer.instance.routes.post("/qwenimage21_one/copy_to_input")
async def q21_copy_to_input(request):
    data      = await request.json()
    filename  = data.get("filename","")
    subfolder = data.get("subfolder","") or ""
    img_type  = data.get("type","output")
    try:
        if img_type == "output":
            base = _get_output_dir()
        elif img_type == "temp":
            base = folder_paths.get_temp_directory()
        else:
            base = folder_paths.get_input_directory()
        src = _safe_resolve_path(base, subfolder, filename)
        dst_dir  = folder_paths.get_input_directory()
        dst_name = f"q21_{int(time.time()*1000)}_{os.path.basename(filename)}"
        dst_path = os.path.join(dst_dir, dst_name)
        shutil.copy2(src, dst_path)
        return web.json_response({"ok": True, "filename": dst_name})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


PromptServer.instance.routes.get("/qwenimage21_one/lora_triggers")(_make_lora_triggers_handler())


@PromptServer.instance.routes.get("/qwenimage21_one/seedvr2_models")
async def q21_seedvr2_models(request):
    seedvr2_dir = os.path.join(folder_paths.models_dir, "SEEDVR2")
    models = _scan_path(seedvr2_dir) if os.path.isdir(seedvr2_dir) else []
    return web.json_response({"models": models or ["none"]})


POSE_3D_EXTS = (".glb", ".gltf", ".fbx", ".obj", ".stl")


@PromptServer.instance.routes.get("/qwenimage21_one/pose_models")
async def q21_pose_models(request):
    """3D pose files saved under output/<subfolder>/pose, newest first."""
    folder = _safe_resolve_output_path(folder_paths.get_output_directory(), request.query.get("subfolder", ""), "pose")
    files = []
    if os.path.isdir(folder):
        for name in os.listdir(folder):
            full = os.path.join(folder, name)
            if name.lower().endswith(POSE_3D_EXTS) and os.path.isfile(full):
                has_thumb = os.path.isfile(os.path.join(folder, os.path.splitext(name)[0] + ".png"))
                files.append({"name": name, "mtime": os.path.getmtime(full), "size": os.path.getsize(full), "thumb": has_thumb})
    files.sort(key=lambda f: f["mtime"], reverse=True)
    return web.json_response({"files": files})


@PromptServer.instance.routes.post("/qwenimage21_one/pose_thumb")
async def q21_pose_thumb(request):
    """Small preview PNG saved next to a 3D pose (same name, .png) so the list shows what each pose is."""
    form = await request.post()
    upload = form.get("file")
    name = os.path.basename(form.get("name", ""))
    if not name.lower().endswith(POSE_3D_EXTS):
        return web.json_response({"ok": False, "error": "not a 3D file"}, status=400)
    folder = _safe_resolve_output_path(folder_paths.get_output_directory(), form.get("subfolder", ""), "pose")
    if not os.path.isfile(os.path.join(folder, name)):
        return web.json_response({"ok": False, "error": "no such pose"}, status=404)
    with open(os.path.join(folder, os.path.splitext(name)[0] + ".png"), "wb") as f:
        f.write(upload.file.read())
    return web.json_response({"ok": True})


POSE_TEMP_INPUT = re.compile(r"^q21_(pose3d_\d+|\d+_Q21_pose_render_\d+_?)\.png$")


@PromptServer.instance.routes.post("/qwenimage21_one/pose_input_cleanup")
async def q21_pose_input_cleanup(request):
    """Remove the temporary pose picture (3D capture / auto render copy) POSE put in input/ for a run."""
    name = os.path.basename((await request.json()).get("filename", ""))
    if POSE_TEMP_INPUT.match(name):
        path = os.path.join(folder_paths.get_input_directory(), name)
        if os.path.isfile(path):
            os.remove(path)
    return web.json_response({"ok": True})


@PromptServer.instance.routes.post("/qwenimage21_one/pose_delete")
async def q21_pose_delete(request):
    """Remove a saved 3D pose and its preview picture from output/<subfolder>/pose."""
    data = await request.json()
    name = os.path.basename(data.get("name", ""))
    if not name.lower().endswith(POSE_3D_EXTS):
        return web.json_response({"ok": False, "error": "not a 3D file"}, status=400)
    folder = _safe_resolve_output_path(folder_paths.get_output_directory(), data.get("subfolder", ""), "pose")
    for fname in (name, os.path.splitext(name)[0] + ".png"):
        path = os.path.join(folder, fname)
        if os.path.isfile(path):
            os.remove(path)
    return web.json_response({"ok": True})


@PromptServer.instance.routes.post("/qwenimage21_one/pose_upload")
async def q21_pose_upload(request):
    """Store a 3D file the user picked from disk in output/<subfolder>/pose."""
    form = await request.post()
    upload = form.get("file")
    name = os.path.basename(getattr(upload, "filename", "") or "")
    if not name.lower().endswith(POSE_3D_EXTS):
        return web.json_response({"ok": False, "error": "not a 3D file"}, status=400)
    folder = _safe_resolve_output_path(folder_paths.get_output_directory(), form.get("subfolder", ""), "pose")
    os.makedirs(folder, exist_ok=True)
    stem, ext = os.path.splitext(name)
    dest, n = os.path.join(folder, name), 1
    while os.path.exists(dest):
        dest = os.path.join(folder, f"{stem}_{n}{ext}")
        n += 1
    with open(dest, "wb") as f:
        f.write(upload.file.read())
    return web.json_response({"ok": True, "name": os.path.basename(dest)})


@PromptServer.instance.routes.get("/qwenimage21_one/config")
async def q21_get_config(request):
    try:
        with open(Q21_CONFIG_PATH, "r", encoding="utf-8") as f:
            return web.json_response(json.load(f))
    except Exception:
        return web.json_response({})


@PromptServer.instance.routes.post("/qwenimage21_one/config")
async def q21_post_config(request):
    data = await request.json()
    try:
        cfg = _load_config(Q21_CONFIG_PATH)
        cfg.update(data)
        _atomic_write_json(Q21_CONFIG_PATH, cfg, indent=2)
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})
    return web.json_response({"ok": True})


@PromptServer.instance.routes.get("/qwenimage21_one/models")
async def q21_get_models(request):
    try:
        diff = _scan("diffusion_models", [".safetensors", ".gguf", ".ckpt", ".pt", ".pth"])
    except Exception:
        diff = ["none"]
    try:
        gguf_list = _scan("gguf", extensions=[".gguf"])
    except Exception:
        gguf_list = []
    # No filename filtering — user: "파일명 내마음대로 변경할수도 있는건데 이렇게 하면
    # 선택이 안되잖아." A name-based filter (e.g. only "qwen3vl_*") silently hides any
    # renamed or differently-named file with no way to pick it. List everything in the
    # folder; the user picks the right one themselves, same as every other ONE STUDIO tool.
    try:
        te = _scan("text_encoders")
    except Exception:
        te = ["none"]
    try:
        vaes = _scan("vae")
    except Exception:
        vaes = ["none"]
    loras = _scan("loras")
    all_models = list(dict.fromkeys([m for m in diff + gguf_list if m != "none"])) or ["none"]
    return web.json_response({
        "diffusion_models": all_models,
        "gguf": gguf_list if gguf_list else [],
        "text_encoders": te,
        "vaes": vaes,
        "loras": loras,
    })


_q21_last_images = _StampedDict()


@PromptServer.instance.routes.post("/qwenimage21_one/set_last_image")
async def q21_set_last_image(request):
    data = await request.json()
    uid = str(data.get("unique_id", ""))
    if uid:
        _q21_last_images[uid] = {**data.get("image", {}), "run": data.get("run") or {}}
    return web.json_response({"ok": True})


# ════════════════════════════════════════════════════════════════════════════════
# Prompt Studio (LLM) API — delegates to TJ_NODE2 if installed
# ════════════════════════════════════════════════════════════════════════════════

_tj_llm_cache = None  # cached (PromptEnhancer, ImageToPrompt, utils) or (None, None, None)

def _try_import_tj_llm():
    """Load TJ_NODE LLM classes.
    Registers the llm package under a unique alias to avoid colliding with ComfyUI's own 'nodes' module."""
    global _tj_llm_cache
    if _tj_llm_cache is not None:
        return _tj_llm_cache

    import importlib, importlib.util, sys, types
    custom_nodes_dir = os.path.dirname(NODE_DIR)
    candidates = ["ComfyUI-TJ_NODE", "ComfyUI-TJ_NODE2", "TJ_NODE"]

    for folder in candidates:
        tj_root = os.path.join(custom_nodes_dir, folder)
        llm_dir = os.path.join(tj_root, "nodes", "llm")
        if not os.path.isdir(llm_dir):
            continue
        try:
            # Register fake parent packages so relative imports inside llm/*.py resolve correctly.
            # We use alias prefix "_tjnode_" to avoid clashing with the real "nodes" package.
            pkg_root  = "_tjnode_nodes"
            pkg_llm   = "_tjnode_nodes.llm"

            if pkg_root not in sys.modules:
                root_pkg = types.ModuleType(pkg_root)
                root_pkg.__path__ = [os.path.join(tj_root, "nodes")]
                root_pkg.__package__ = pkg_root
                sys.modules[pkg_root] = root_pkg

            if pkg_llm not in sys.modules:
                llm_pkg = types.ModuleType(pkg_llm)
                llm_pkg.__path__ = [llm_dir]
                llm_pkg.__package__ = pkg_llm
                llm_pkg.__file__ = os.path.join(llm_dir, "__init__.py")
                sys.modules[pkg_llm] = llm_pkg

            def _load(mod_name):
                full_key = f"{pkg_llm}.{mod_name}"
                if full_key in sys.modules:
                    return sys.modules[full_key]
                filepath = os.path.join(llm_dir, f"{mod_name}.py")
                spec = importlib.util.spec_from_file_location(full_key, filepath,
                    submodule_search_locations=[])
                mod = importlib.util.module_from_spec(spec)
                mod.__package__ = pkg_llm
                sys.modules[full_key] = mod
                spec.loader.exec_module(mod)
                return mod

            utils = _load("_llm_utils")
            pe    = _load("prompt_enhancer")
            i2p   = _load("image_to_prompt")
            result = (pe.TJ_PromptEnhancer, i2p.TJ_ImageToPrompt, utils)
            _tj_llm_cache = result
            print(f"[TJ_STUDIO_ONE] TJ_NODE LLM loaded from '{folder}'")
            return result
        except Exception as e:
            print(f"[TJ_STUDIO_ONE] TJ_NODE load from '{folder}' failed: {e}")
            for key in list(sys.modules.keys()):
                if key.startswith("_tjnode_nodes.llm."):
                    sys.modules.pop(key, None)

    print("[TJ_STUDIO_ONE] TJ_NODE not found. Install ComfyUI-TJ_NODE to enable LLM features.")
    _tj_llm_cache = (None, None, None)
    return None, None, None


@PromptServer.instance.routes.post("/tj_studio_one/llm/download_image")
async def studio_llm_download_image(request):
    """Download an image from a public URL, save to input/download/, return base64 preview."""
    import asyncio, base64, urllib.request, urllib.error
    from io import BytesIO
    data = await request.json()
    url = (data.get("url") or "").strip()
    if not url:
        return web.json_response({"ok": False, "error": "No URL provided"})
    try:
        download_dir = os.path.join(folder_paths.get_input_directory(), "download")
        os.makedirs(download_dir, exist_ok=True)

        # Sanitise filename from URL
        raw_name = os.path.basename(url.split("?")[0]) or "image"
        if not any(raw_name.lower().endswith(ext) for ext in (".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp")):
            raw_name += ".jpg"
        safe_name = "".join(c if c.isalnum() or c in "._-" else "_" for c in raw_name)
        dest_path = os.path.join(download_dir, safe_name)

        loop = asyncio.get_event_loop()
        try:
            img_bytes = await loop.run_in_executor(None, fetch_public, url, 64 * 1024 * 1024)   # 64 MB ceiling
        except ValueError as e:
            return web.json_response({"ok": False, "error": f"Blocked URL: {e}"})

        # Validate it's actually an image and save
        pil_img = Image.open(BytesIO(img_bytes)).convert("RGB")
        pil_img.save(dest_path)

        # Return base64 for frontend preview (resize to ≤1024 to keep payload small)
        MAX_PREVIEW = 1024
        if max(pil_img.size) > MAX_PREVIEW:
            pil_img.thumbnail((MAX_PREVIEW, MAX_PREVIEW), Image.LANCZOS)
        buf = BytesIO()
        pil_img.save(buf, format="JPEG", quality=85)
        b64 = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()

        return web.json_response({"ok": True, "filename": safe_name, "b64": b64})
    except urllib.error.URLError as e:
        return web.json_response({"ok": False, "error": f"Download failed: {e.reason}"})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


# NOTE: the old POST /tj_studio_one/llm/install_tj_node route (git clone + pip install
# over HTTP) was removed in v1.24.1. TJ_NODE is installed by install_requirements.bat /
# .sh (it is REPOS[21]) or from ComfyUI-Manager — the panel now just links there.


def _first_good_block(text):
    """Some local models produce several '***'-separated candidate answers
    (mirroring an internal scoring-rubric they were told to imagine writing)
    where later candidates degrade into repetition. Keep the first block
    that's actually substantial; only that first candidate is reliable.
    """
    parts = [p.strip() for p in re.split(r"\n\s*\*\*\*\s*\n", text.strip()) if p.strip()]
    if len(parts) <= 1:
        return text
    for p in parts:
        if len(p) > 20:
            return p
    return parts[0]


def _strip_rubric_preamble(text):
    """Some model_format templates carry an internal weighting rubric (e.g.
    "1. Faithfulness first: 2.0") meant only to steer the model's own
    reasoning — a weak model sometimes echoes it back verbatim before the
    actual answer. Drop a leading run of numbered "N. label: number" lines.
    """
    lines = text.split("\n")
    rubric_re = re.compile(r"^\s*\d+\.\s")
    i, seen_rubric = 0, False
    while i < len(lines):
        line = lines[i].strip()
        if not line:
            i += 1
            continue
        if rubric_re.match(line):
            seen_rubric = True
            i += 1
            continue
        break
    if seen_rubric and i > 0:
        return "\n".join(lines[i:]).strip()
    return text


def _truncate_runaway_repetition(text, min_len=6, min_repeats=4, min_char_run=16):
    """Small GGUF models occasionally fail to stop and repeat themselves —
    either the same multi-character chunk (a token, a number) many times, or
    (seen live: "0.351627498...000000...1") a single character run far past
    anything a real answer would contain. Cut the output right before
    whichever runaway pattern starts first.
    """
    candidates = []
    m1 = re.search(r"(.{%d,}?)(?:\1){%d,}" % (min_len, min_repeats - 1), text)
    if m1:
        candidates.append(m1.start())
    m2 = re.search(r"(.)\1{%d,}" % (min_char_run - 1), text)
    if m2:
        candidates.append(m2.start())
    if not candidates:
        return text
    return text[:min(candidates)].rstrip()


def _strip_label_prefix(text):
    return re.sub(r"^\s*(Prompt|Caption|Description|Answer)\s*:\s*", "", text, flags=re.IGNORECASE)


def _dedupe_near_repeat(text):
    """Small local GGUF models sometimes don't stop cleanly and re-generate a
    second, near-identical paragraph right after the first (observed on image
    captioning: the exact same description twice with tiny wording drift).
    TJ_NODE's own _clean_output only separates "reasoning vs. final answer" —
    it has no notion of "the model just repeated itself" - and that node lives
    in a separate repo we don't edit, so the fix lives here instead. Splits on
    blank lines; if the last two blocks are near-identical, keeps only the
    last (matches _clean_output's own "last block wins" philosophy).
    """
    import difflib
    blocks = [b.strip() for b in re.split(r"\n\s*\n", text.strip()) if b.strip()]
    if len(blocks) < 2:
        return text
    a, b = blocks[-2], blocks[-1]
    ratio = difflib.SequenceMatcher(None, a.lower(), b.lower()).ratio()
    if ratio < 0.7:
        return text
    return "\n\n".join(blocks[:-2] + [blocks[-1]]) if len(blocks) > 2 else blocks[-1]


_REASONING_RE = re.compile(
    r"(?:^|\n)\s*(?:Task:|Thinking Process|Analysis:|Step \d+:)"
    r"|\b(?:Wait,|Hmm\b|Let me (?:think|commit|check|try|see|pick)|Let's (?:go with|pick|see|think)|I need to|I should|I'll (?:pick|go with|choose)|Need to (?:expand|rewrite|preserve))",
    re.I)


def _reject_reasoning(text):
    """The model wrote its thinking where the prompt should be (it ignored 'do not include thinking' and /no_think).
    That text must not land in the prompt box: fail with a clear message instead."""
    if len(_REASONING_RE.findall(text)) >= 2:
        raise RuntimeError("The model wrote its thinking instead of the prompt (it ignored the 'output only the prompt' instruction). "
                           "Try again, or pick another model in Settings > LLM.")
    return text


def _est_tokens(text):
    """A cheap, slightly high token estimate (no tokenizer needed): ~3.5 chars per token for Latin text, ~1.2 for Hangul / CJK."""
    text = str(text or "")
    wide = sum(1 for c in text if ord(c) > 0x2E80)
    return int((len(text) - wide) / 3.5 + wide / 1.2) + 1


_LLAMA_MAX_CTX = 131072


def _llama_budget(data, system_text, user_text, image_tokens=0):
    """Local llama.cpp, before anything is loaded: returns (n_ctx, max_tokens). The user's n_ctx is the minimum and grows
    (steps of 4096) when the input plus the answer need more. Without this a too long input fails minutes later with
    'decode: failed to find a memory slot'."""
    n_ctx = int(data.get("n_ctx") or 16000)
    max_tokens = int(data.get("max_tokens") or 1000)
    used = _est_tokens(system_text) + _est_tokens(user_text) + int(image_tokens) + 64
    needed = used + max_tokens
    if needed > n_ctx:
        grown = min(-(-needed // 4096) * 4096, _LLAMA_MAX_CTX)
        if grown > n_ctx:
            print(f"[TJ_STUDIO_ONE] n_ctx {n_ctx} -> {grown} (auto, to fit the input and the answer)")
            n_ctx = grown
    room = n_ctx - used
    if room < 256:
        raise RuntimeError(f"The input is too long for the local model: about {used} tokens, context (n_ctx) is {n_ctx}. "
                           "Shorten the text.")
    return n_ctx, min(max_tokens, room)


def _llama_run_growing(n_ctx, progress, run):
    """run(n_ctx); if llama.cpp still says the context is full (the estimate was low), try once more with twice the size."""
    try:
        return run(n_ctx)
    except (RuntimeError, ValueError) as error:
        text = str(error)
        full = "n_ctx" in text or "context window" in text
        if not full or getattr(progress, "out_tokens", 0) or n_ctx >= _LLAMA_MAX_CTX:
            raise
        bigger = min(n_ctx * 2, _LLAMA_MAX_CTX)
        print(f"[TJ_STUDIO_ONE] context full, retrying with n_ctx {n_ctx} -> {bigger}")
        return run(bigger)


def _after_closing_think(text):
    """A reply that has a closing </think> (or </thinking>) but no opening tag: the model thought out loud first.
    Keep only what follows the last closing tag; if nothing follows, leave the text as it is."""
    low = text.lower()
    cut = max(low.rfind("</think>"), low.rfind("</thinking>"))
    if cut < 0:
        return text
    tail = text[text.index(">", cut) + 1:].strip()
    return tail or text


def _clean_llm_output(text):
    """Runs every local-model-degeneration cleanup, in the order that matters:
    pick the first real '***' candidate before anything else (later candidates
    are the ones that ramble/repeat), strip a leaked scoring-rubric preamble,
    cut off runaway token repetition, drop a stray "Prompt:"-style label, then
    collapse a trailing near-duplicate paragraph.
    """
    text = _after_closing_think(text)
    # Gemma 4 writes its thinking, then "<channel|>", then the answer: keep only the answer
    if "<channel|>" in text:
        text = text.split("<channel|>")[-1]
    text = text.replace("<|channel>", "")
    text = _first_good_block(text)
    text = _strip_rubric_preamble(text)
    text = _truncate_runaway_repetition(text)
    text = _strip_label_prefix(text)
    text = _dedupe_near_repeat(text)
    return text.strip()


@PromptServer.instance.routes.get("/tj_studio_one/llm/models")
async def studio_llm_models(request):
    _or_text, _or_vision = _studio_or_models()
    _or = {
        "openrouter_key_set": bool(_openrouter_api_key()),
        "openrouter_key_hint": _mask_secret(_openrouter_api_key()),
        "or_model": _or_text,   # back-compat (= text model)
        "or_model_text": _or_text,
        "or_model_vision": _or_vision,
    }
    _, _, utils = _try_import_tj_llm()
    # Native "ComfyUI TextGenerate" backend needs a CLIP-type checkpoint (from
    # ComfyUI's own text_encoders folder) + a loader type — both work even
    # without TJ_NODE2 installed, unlike the GGUF path below.
    text_encoders = _scan("text_encoders", [".safetensors", ".gguf", ".ckpt", ".pt", ".pth"])
    clip_loader_types = getattr(utils, "CLIP_LOADER_TYPE_OPTIONS", ["Auto"]) if utils else ["Auto"]
    if utils is None:
        return web.json_response({"ok": False, "error": "TJ_NODE2 not installed",
                                  "gguf": [], "mmproj": [], "local_available": False,
                                  "text_encoders": text_encoders, "clip_loader_types": clip_loader_types, **_or})
    try:
        gguf_list = utils._text_encoder_ggufs(exclude_mmproj=True)
        mmproj_list = utils._text_encoder_mmproj_options()
        vision_tasks = utils._load_json_data("vision_tasks.json", [])
        vision_task_names = [t["name"] for t in vision_tasks] if vision_tasks else [
            "Caption (plain description)", "Caption + Format (apply model_format below)",
            "SD/Booru Tags", "Pose & Anatomy Focus", "Custom Instruction",
        ]
        model_formats = list(getattr(utils, "MODEL_FORMAT_OPTIONS", ["Universal Natural Language"]))
        model_formats += [k for k in _local_model_formats() if k not in model_formats]
        aesthetics    = getattr(utils, "AESTHETIC_OPTIONS",    ["None (no aesthetic injection)"])
        purposes      = getattr(utils, "PURPOSE_OPTIONS",      ["Image", "Video", "Edit (Inpainting/I2V)"])
        return web.json_response({
            "ok": True,
            "gguf": gguf_list, "mmproj": mmproj_list,
            "text_encoders": text_encoders, "clip_loader_types": clip_loader_types,
            "vision_tasks": vision_task_names,
            "model_formats": model_formats,
            "aesthetics": aesthetics,
            "purposes": purposes,
            "local_available": True,
            # real model files exist (the lists above hold a NO_* placeholder when they do not)
            "gguf_available": any(_llm_model_name(n) for n in gguf_list),
            "text_encoder_available": any(_llm_model_name(n) for n in text_encoders),
            **_or,
        })
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e), "gguf": [], "mmproj": [],
                                  "text_encoders": text_encoders, "clip_loader_types": clip_loader_types, **_or})


def _wait_prompt_worker_idle(timeout=20.0):
    """The native vision pass finishes on the websocket before the prompt worker has released its
    Gemma (graph cleanup / VRAM unload). Loading llama.cpp inside that window crashed the process
    (access violation), so give the worker a moment to finish. A long render just times out."""
    queue = PromptServer.instance.prompt_queue
    end = time.time() + timeout
    while time.time() < end and queue.get_current_queue_volatile()[0]:
        time.sleep(0.25)
    time.sleep(1.5)


def _release_llama():
    """The next step may be a native ComfyUI model (queued right after this response), so hand the
    llama.cpp VRAM back before returning."""
    gc.collect()
    comfy.model_management.soft_empty_cache(force=True)


# Model Format entries this pack adds itself (the official MiniMax H3 Image prompts, from the ComfyUI
# image_minimax_h3_image_t2i / _r2i templates). They answer with JSON {expanded_caption, aspect_ratio};
# only the caption is returned to the page.
_LOCAL_FORMATS_CACHE = None


def _local_model_formats():
    global _LOCAL_FORMATS_CACHE
    if _LOCAL_FORMATS_CACHE is None:
        try:
            with open(os.path.join(NODE_DIR, "h3_image_formats.json"), "r", encoding="utf-8") as fh:
                _LOCAL_FORMATS_CACHE = json.load(fh)
        except Exception as e:
            print(f"[studio_enhance] h3_image_formats.json read failed: {e}")
            _LOCAL_FORMATS_CACHE = {}
    return _LOCAL_FORMATS_CACHE


def _extract_expanded_caption(text):
    s = str(text or "").strip()
    a, b = s.find("{"), s.rfind("}")
    if a >= 0 and b > a:
        try:
            o = json.loads(s[a:b + 1])
            if isinstance(o, dict) and isinstance(o.get("expanded_caption"), str) and o["expanded_caption"].strip():
                return o["expanded_caption"].strip()
        except Exception:
            pass
    return s


@PromptServer.instance.routes.post("/tj_studio_one/llm/enhance")
async def studio_llm_enhance(request):
    data = await request.json()
    fmt = data.get("model_format", "")
    local = _local_model_formats().get(fmt)
    if local and not data.get("system_override") and not data.get("refine_instruction"):
        resp = await _studio_enhance({**data, "system_override": local})
        try:
            body = json.loads(resp.body)
            if body.get("ok") and body.get("result"):
                body["result"] = _extract_expanded_caption(body["result"])
                return web.json_response(body)
        except Exception:
            pass
        return resp
    return await _studio_enhance(data)


# H3 Image Generator R2I "Prompt Write" with the reference pictures themselves: the official
# "MiniMax H3 Image (R2I)" system prompt (h3_image_formats.json) and its input shape — every picture
# preceded by a "Reference Media: <Picture N>, aspect_ratio W:H" part, then the User Editing
# Instruction (JSON string) and the User Aspect Ratio Selection. Several images in one message, so
# only the OpenAI-style backends (OpenRouter / Connect Custom) can take it.
@PromptServer.instance.routes.post("/tj_studio_one/llm/h3_image_write")
async def studio_llm_h3_image_write(request):
    import asyncio
    data = await request.json()
    fmt = data.get("model_format") or "MiniMax H3 Image (R2I)"
    system = _local_model_formats().get(fmt)
    if not system:
        return web.json_response({"ok": False, "error": f"Model Format '{fmt}' not found in h3_image_formats.json"})
    images = [i for i in (data.get("images") or []) if isinstance(i, dict) and str(i.get("b64") or "").strip()][:9]
    if not images:
        return web.json_response({"ok": False, "error": "No reference images"})
    parts = []
    for n, im in enumerate(images, 1):
        label = str(im.get("label") or f"<Picture {n}>")
        ar = str(im.get("aspect") or "").strip() or "unavailable"
        parts.append({"type": "text", "text": f"Reference Media: {label}, aspect_ratio {ar}"})
        b64 = str(im["b64"])
        parts.append({"type": "image_url", "image_url": {"url": b64 if b64.startswith("data:") else "data:image/jpeg;base64," + b64}})
    tail = []
    if str(data.get("notes") or "").strip():
        tail.append("Additional user notes: " + str(data["notes"]).strip())
    tail.append("User Editing Instruction: " + json.dumps(str(data.get("instruction") or ""), ensure_ascii=False))
    tail.append("User Aspect Ratio Selection: " + (str(data.get("aspect") or "").strip() or "adaptive"))
    parts.append({"type": "text", "text": "\n".join(tail)})
    backend = (data.get("backend") or "").lower()
    temp, mt = float(data.get("temperature", 0.7)), int(data.get("max_tokens", 2000) or 2000)
    try:
        loop = asyncio.get_event_loop()
        if backend == "openrouter":
            model = (data.get("or_model") or "").strip() or _studio_or_models()[1]
            text = await loop.run_in_executor(None, _openrouter_parts, system, parts, model, temp, max(mt, 2000))
        elif backend == "custom":
            text = await loop.run_in_executor(None, _h3_custom_chat, "img_i2p", data.get("custom_base"), data.get("custom_model"),
                                              system, parts, data.get("custom_ctx"), max(mt, 2000), temp)
        else:
            return web.json_response({"ok": False, "error": "Writing from several reference pictures needs an OpenAI-style vision backend: "
                                      "set ⚙ Settings → LLM → Image → Prompt Write to Open Router or Connect Custom."})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})
    log = "SYSTEM: " + fmt + "\nUSER:\n" + "\n".join(p["text"] if p["type"] == "text" else "[image]" for p in parts) + "\n\nRAW RESULT:\n" + str(text)
    return web.json_response({"ok": True, "result": _extract_expanded_caption(text), "debug_thought": log})


# ComfyUI-TJ_NODE lists these placeholders when models/text_encoders holds no model of that kind.
_NO_LLM_MODEL = {"NO_GGUF_FILES_IN_MODELS_TEXT_ENCODERS", "NO_TEXT_ENCODER_FILES_FOUND"}
_NO_GGUF_MSG = ("No .gguf model found in models/text_encoders. This backend needs a local model: put one there, "
                "or switch the backend to Open Router / Connect Custom (no local model needed).")
_NO_TE_MSG = ("No text-encoder model found in models/text_encoders. This backend needs a local model: put one there, "
              "or switch the backend to Open Router / Connect Custom (no local model needed).")


def _llm_model_name(name):
    """A model name for display: the 'no model' placeholders become empty."""
    name = str(name or "").strip()
    return "" if name in _NO_LLM_MODEL else name


def _llm_no_model_error(data):
    """The guidance text when a local backend (GGUF / ComfyUI Native) was asked for but names no real model, else None.
    Open Router / Connect Custom never need a local file."""
    b = (data.get("backend") or "").lower()
    if b in ("openrouter", "custom"):
        return None
    if b == "comfy":
        return _NO_TE_MSG if not _llm_model_name(data.get("text_encoder_name")) else None
    return _NO_GGUF_MSG if not _llm_model_name(data.get("gguf_model")) else None


def _default_llm_backend():
    """Backend used when none was ever chosen (a saved choice always wins). Fixed, never switched automatically:
    Connect Custom needs no local model file."""
    return "custom"


def _llm_event_info(data):
    """The backend / model names as the core LLM (TJ) node reports them in tj_llm_progress."""
    b = (data.get("backend") or "").lower()
    if b == "openrouter":
        return "Open Router", str(data.get("or_model") or "").strip()
    if b == "custom":
        return "Connect Custom", str(data.get("custom_model") or "").strip()
    if b == "comfy":
        return "ComfyUI TextGenerate", _llm_model_name(data.get("text_encoder_name"))
    return "GGUF / llama.cpp", _llm_model_name(data.get("gguf_model"))


class _LlmProgress:
    """Sends the tj_llm_progress websocket events of one studio LLM call, the same fields the core LLM (TJ) node sends.
    The local llama.cpp enhance path streams (add() about every 0.7 s, real token counts); the other routes only call
    start() and finish(), and their token counts are estimates (`estimated`)."""

    def __init__(self, backend, model, call_id, in_tokens=None):
        import time
        self.backend, self.model, self.call_id = backend, model, call_id
        self.started = self.last_sent = self.last_log = time.time()
        self.text, self.pending, self.out_tokens, self.in_tokens = "", "", 0, in_tokens
        self.streamed = False
        self.finish_reason = "stop"

    def _phase(self):
        low = self.text.lower()
        return "thinking" if "<think" in low and "</think" not in low else "answer"

    def send(self, phase, delta="", finish=None):
        import time
        elapsed = time.time() - self.started
        event = {"call_id": self.call_id, "backend": self.backend, "model": self.model, "phase": phase,
                 "input_tokens": self.in_tokens, "output_tokens": self.out_tokens, "chars": len(self.text),
                 "tok_per_sec": round(self.out_tokens / elapsed, 1) if elapsed > 0 and self.out_tokens else 0,
                 "elapsed_ms": int(elapsed * 1000), "delta": delta, "estimated": not self.streamed}
        if finish:
            event["finish_reason"] = finish
        try:
            PromptServer.instance.send_sync("tj_llm_progress", event)
        except Exception:
            pass
        self.last_sent = time.time()
        return event

    def start(self):
        self.send("prompt")

    def add(self, piece):
        import time
        self.streamed = True
        self.text += piece
        self.out_tokens += 1          # llama.cpp streams one chunk per token
        self.pending += piece
        now = time.time()
        if now - self.last_sent >= 0.7:
            self.send(self._phase(), self.pending)
            self.pending = ""
        if now - self.last_log >= 10:
            self.last_log = now
            print(f"[TJ_LLM] ... {now - self.started:.1f}s out={self.out_tokens}tok {self.out_tokens / (now - self.started):.1f}tok/s")

    def tick(self, count, total):
        """A token count without text (ComfyUI's native TextGenerate reports its steps through comfy.utils.ProgressBar)."""
        import time
        self.streamed = True
        self.out_tokens = int(count)
        self.finish_reason = "length" if total and count >= total else "stop"
        now = time.time()
        if now - self.last_sent >= 0.7:
            self.send("answer")
        if now - self.last_log >= 10:
            self.last_log = now
            print(f"[TJ_LLM] ... {now - self.started:.1f}s out={self.out_tokens}tok {self.out_tokens / (now - self.started):.1f}tok/s")

    def finish(self, text, finish, ok=True):
        """Sends the end event, prints the console line and returns the `usage` dict for the JSON answer."""
        import time
        if not self.streamed:
            self.out_tokens = _est_tokens(text) if text else 0
        if not self.streamed:
            self.text = text or self.text
        thinking = max(self.text.lower().rfind("</think>"), self.text.lower().rfind("</thinking>"))
        thinking_chars = (self.text.index(">", thinking) + 1) if (self.streamed and thinking >= 0) else (0 if self.streamed else None)
        event = self.send("done" if ok else "error", self.pending, finish)
        elapsed = time.time() - self.started
        mark = "" if self.streamed else "~"
        print(f"[TJ_LLM] backend={self.backend} model={self.model} in={mark}{'?' if self.in_tokens is None else self.in_tokens}tok out={mark}{self.out_tokens}tok "
              f"time={elapsed:.1f}s speed={mark}{event['tok_per_sec']}tok/s finish={finish}")
        return {"input_tokens": self.in_tokens, "output_tokens": self.out_tokens, "tok_per_sec": event["tok_per_sec"],
                "elapsed_ms": event["elapsed_ms"], "finish_reason": finish, "thinking_chars": thinking_chars,
                "answer_chars": len(text) if text else len(self.text) - (thinking_chars or 0), "estimated": not self.streamed}


import threading as _threading
_LLM_TLS = _threading.local()      # .progress: the _LlmProgress of the route running in this worker thread, or None


def _thinking_on():
    """The one "Thinking" switch of the LLM settings, for every LLM call of every node (off unless the user turned it on). It is
    stored as `llama_thinking` in config_translate.json: it began as the translation switch, and the web app and Canvers read that key."""
    return bool(_translate_config()["llama_thinking"])


# ── How much a model thinks ("effort"). Every model has its own levels (qwen4: low / high / xhigh), so they are read from the
# server that runs it; `thinking_effort` in config_translate.json is the user's pick, "" = the model's own default.
_EFFORT_ORDER = ("minimal", "low", "medium", "high", "xhigh", "max")
_EFFORT_COMMON = ("low", "medium", "high")                # offered when a server says nothing about levels
_EFFORT_ROOM = {"minimal": 2000, "low": 6000}             # output tokens added for the thinking itself; the others get 16000
_EFFORT_CACHE = {}                                        # (backend, base) -> (good until, {model id: entry} or None)


def _effort_catalog(backend, role, base):
    """{model id: entry of GET /models}, None when the server does not answer. Blocking: call it from a worker thread."""
    hit = _EFFORT_CACHE.get((backend, base))
    if hit and hit[0] > time.time():
        return hit[1]
    try:
        if backend == "openrouter":
            with urllib.request.urlopen("https://openrouter.ai/api/v1/models", timeout=10) as resp:
                d, keep = json.loads(resp.read().decode("utf-8")), 3600
        else:
            d, keep = _h3_custom_request(role, base, "/models", None, timeout=5), 60
        entries = {m["id"]: m for m in (d.get("data") or d.get("models") or []) if isinstance(m, dict) and m.get("id")}
    except Exception as e:
        print(f"[TJ_STUDIO_ONE] thinking levels: {backend} does not list its models ({e})")
        entries, keep = None, 15
    _EFFORT_CACHE[(backend, base)] = (time.time() + keep, entries)
    return entries


def _effort_levels(backend, role, base, model):
    """{levels, default, known, can_off} of one model. levels: weakest first, without "none"; empty = nothing to choose."""
    entry = (_effort_catalog(backend, role, base) or {}).get((model or "").strip())
    info = (entry or {}).get("reasoning")
    if backend == "openrouter" and entry is not None and not info:
        return {"levels": [], "default": "", "known": True, "can_off": True}       # a model that does not think
    info = info if isinstance(info, dict) else {}
    told = info.get("supported_efforts")
    if not isinstance(told, list) or not told:
        return {"levels": list(_EFFORT_COMMON), "default": "", "known": False, "can_off": not info.get("mandatory")}
    default = info.get("default_effort")
    return {"levels": [e for e in _EFFORT_ORDER if e in told], "default": default if isinstance(default, str) else "",
            "known": True, "can_off": not info.get("mandatory")}


def _effort_for(backend, role, base, model, wanted=None):
    """The level to ask for: the user's pick, or "" (the model's default) when this model does not have it."""
    wanted = _translate_config()["thinking_effort"] if wanted is None else str(wanted)
    if wanted not in _EFFORT_ORDER or wanted in _effort_levels(backend, role, base, model)["levels"]:
        return wanted if wanted in _EFFORT_ORDER else ""
    print(f"[TJ_STUDIO_ONE] {model} has no thinking level '{wanted}' - using its default")
    return ""


@PromptServer.instance.routes.post("/tj_shared/thinking_levels")
async def thinking_levels(request):
    """The thinking levels of one model. Body: {backend: "openrouter" | "custom", model, role?, base_url?}."""
    try:
        data = await request.json()
        backend, model = data.get("backend"), str(data.get("model") or "").strip()
        if backend not in ("openrouter", "custom") or not model:
            return web.json_response({"ok": True, "levels": [], "default": "", "known": False, "can_off": True})
        base = _h3_custom_base(data.get("role"), data.get("base_url")) if backend == "custom" else ""
        if backend == "openrouter":
            model = _or_model_list(model)[0]
        res = await asyncio.get_running_loop().run_in_executor(None, _effort_levels, backend, data.get("role"), base, model)
        return web.json_response({"ok": True, **res})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e), "levels": [], "default": "", "known": False, "can_off": True})


def _no_think(data):
    """A request may carry its own `no_think`; without one the shared switch decides."""
    return bool(data["no_think"]) if "no_think" in data else not _thinking_on()


def _llama_opening(llm, enable_thinking):
    """What the model's own chat template writes to open the answer."""
    from llama_cpp.llama_chat_format import Jinja2ChatFormatter
    template = llm.metadata["tokenizer.chat_template"]
    full, short = (Jinja2ChatFormatter(template=template, eos_token="", bos_token="", add_generation_prompt=flag)(
        messages=[{"role": "user", "content": "x"}], enable_thinking=enable_thinking).prompt for flag in (True, False))
    return full[len(short):] if full.startswith(short) else ""


def _llama_no_think(llm):
    """Turns thinking off for a GGUF whose chat template has an `enable_thinking` switch (Qwen, Gemma 4 ...). The core
    enhancer's reasoning_budget=0 does nothing there: the template opens "<think>" inside the PROMPT, so the budget never
    sees it start and the model keeps reasoning until max_tokens. Only for this throw-away instance."""
    template = (getattr(llm, "metadata", None) or {}).get("tokenizer.chat_template") or ""
    handler = llm.chat_handler
    if getattr(handler, "_tj_no_think", False):
        return
    try:
        if handler is not None:            # a vision handler brings its own template instead of the model's
            extra = getattr(handler, "extra_template_arguments", None)
            if isinstance(extra, dict) and "enable_thinking" in extra:
                extra["enable_thinking"] = False
                handler.enable_thinking = False
            elif "enable_thinking" in template and getattr(handler, "CHAT_FORMAT", None):
                opening = _llama_opening(llm, False)
                block = opening.split("\n", 1)[1] if "\n" in opening and opening != _llama_opening(llm, True) else ""
                if block:                  # the closed, empty thinking block goes right after the handler's assistant header
                    handler.CHAT_FORMAT = handler.CHAT_FORMAT + "{{ " + json.dumps(block) + " }}"
                    if hasattr(handler, "_change_chat_template"):      # llama-cpp-python 0.4+ compiles the template beforehand
                        handler._change_chat_template(handler.CHAT_FORMAT)
            handler._tj_no_think = True
            return
        if "enable_thinking" not in template:
            return
        from llama_cpp.llama_chat_format import Jinja2ChatFormatter
        eos, bos = llm.token_eos(), llm.token_bos()
        llm.chat_handler = Jinja2ChatFormatter(
            template="{%- set enable_thinking = false %}" + template,
            eos_token=llm._model.token_get_text(eos) if eos != -1 else "",
            bos_token=llm._model.token_get_text(bos) if bos != -1 else "",
            stop_token_ids=[eos]).to_chat_handler()
        llm.chat_handler._tj_no_think = True
    except Exception as e:
        print(f"[TJ_STUDIO_ONE] could not turn thinking off for this GGUF: {e}")


def _install_textgen_thinking_patch():
    """The core classes always call ComfyUI's TextGenerate with thinking=False. With the switch on, a studio route sets
    _LLM_TLS.textgen_thinking and this passes thinking=True for that call only."""
    import sys
    utils = sys.modules.get("_tjnode_nodes.llm._llm_utils")
    if utils is None or getattr(utils, "_tj_thinking_patched", False) or not hasattr(utils, "_call_comfy_node"):
        return
    original = utils._call_comfy_node

    def call(class_name, **kwargs):
        if class_name == "TextGenerate" and getattr(_LLM_TLS, "textgen_thinking", False):
            kwargs["thinking"] = True
        return original(class_name, **kwargs)

    utils._call_comfy_node = call
    utils._tj_thinking_patched = True


def _install_llama_stream_patch():
    """Makes Llama.create_chat_completion stream while a studio route has set _LLM_TLS.progress, and feed each token to it.
    The caller still gets the normal non-stream answer dict, so TJ_PromptEnhancer / TJ_ImageToPrompt (text and vision,
    their sampling settings, stop strings, clean-up) run exactly as before. Outside such a route nothing changes."""
    try:
        import llama_cpp
    except Exception:
        return
    cls = llama_cpp.Llama
    if getattr(cls, "_tj_stream_patched", False):
        return
    original = cls.create_chat_completion

    def create_chat_completion(self, *args, **kwargs):
        if getattr(_LLM_TLS, "no_think", False):
            _llama_no_think(self)
        prog = getattr(_LLM_TLS, "progress", None)
        if prog is None or kwargs.get("stream"):
            return original(self, *args, **kwargs)
        kwargs["stream"] = True
        pieces, finish = [], "stop"
        for chunk in original(self, *args, **kwargs):
            choice = chunk["choices"][0]
            piece = (choice.get("delta") or {}).get("content") or ""
            if piece:
                pieces.append(piece)
                prog.add(piece)
            finish = choice.get("finish_reason") or finish
        prog.in_tokens = max(0, self.n_tokens - len(pieces))      # n_tokens: prompt + generated tokens held in the context
        prog.finish_reason = finish
        return {"choices": [{"index": 0, "message": {"role": "assistant", "content": "".join(pieces)}, "finish_reason": finish}]}

    cls.create_chat_completion = create_chat_completion
    cls._tj_stream_patched = True


def _hook_textgenerate_progress(progress):
    """ComfyUI's TextGenerate (backend `comfy`) reports each generated token through a comfy.utils.ProgressBar. While the
    route runs, listen to that bar (this worker thread only) and pass the count on. Returns the function that undoes it."""
    if progress is None:
        return lambda: None
    try:
        import comfy.utils as _cu
    except Exception:
        return lambda: None
    previous = getattr(_cu, "PROGRESS_BAR_HOOK", None)
    thread = _threading.get_ident()

    def hook(value, total, preview_image=None, node_id=None):
        if _threading.get_ident() == thread:
            progress.tick(value, total)        # our own route call: not a queued node, ComfyUI's hook (needs a running prompt id) is skipped
        elif previous is not None:
            previous(value, total, preview_image, node_id=node_id)

    _cu.set_progress_bar_global_hook(hook)

    def undo():
        if getattr(_cu, "PROGRESS_BAR_HOOK", None) is hook:     # a queued prompt may have installed its own meanwhile
            _cu.set_progress_bar_global_hook(previous)
    return undo


async def _llm_with_events(data, handler, system_text="", user_text=""):
    """Runs a studio LLM route and reports it the way the core LLM (TJ) node does: tj_llm_progress events, a [TJ_LLM]
    console line, and `usage` plus `call_id` in the JSON answer. The handler gets `_progress` in its data and may stream
    into it (local llama.cpp enhance); otherwise only the start and end events are sent, with estimated token counts."""
    import time
    call_id = str(data.get("call_id") or "") or f"llm-{int(time.time() * 1000)}"
    backend, model = _llm_event_info(data)
    in_tok = (_est_tokens(system_text) + _est_tokens(user_text)) if (system_text or user_text) else None
    progress = _LlmProgress(backend, model, call_id, in_tok)
    progress.start()
    try:
        resp = await handler({**data, "_progress": progress})
        body = json.loads(resp.body)
    except Exception:
        progress.finish("", "error", ok=False)
        raise
    ok = bool(body.get("ok"))
    text = str(body.get("result") or body.get("text") or "") if ok else ""
    body["call_id"] = call_id
    body["usage"] = progress.finish(text, progress.finish_reason if ok and progress.streamed else ("stop" if ok else "error"), ok)
    return web.json_response(body)


async def _studio_enhance(data):
    sys_text, user_text = _studio_enhance_texts(data)
    return await _llm_with_events(data, _studio_enhance_run, sys_text, user_text)


def _studio_enhance_texts(data):
    if data.get("system_override"):
        return str(data["system_override"]), str(data.get("prompt", ""))
    if data.get("refine_instruction"):
        return _studio_refine_parts(data)
    return _studio_enhance_system(data), str(data.get("prompt", ""))


async def _studio_enhance_run(data):
    import asyncio
    # "refine_instruction" turns this into a revision of data["prompt"] instead of an enhance;
    # "system_override" replaces the system prompt outright (the LTX studio writes its own).
    if data.get("system_override"):
        sys_text, user_text = str(data["system_override"]), str(data.get("prompt", ""))
    elif data.get("refine_instruction"):
        sys_text, user_text = _studio_refine_parts(data)
    else:
        sys_text, user_text = _studio_enhance_system(data), str(data.get("prompt", ""))

    if (data.get("backend") or "").lower() == "openrouter":
        model = (data.get("or_model") or "").strip() or _studio_or_models()[0]   # text
        try:
            loop = asyncio.get_event_loop()
            text = await loop.run_in_executor(
                None, _openrouter_chat, sys_text,
                user_text, model,
                float(data.get("temperature", 0.7)), int(data.get("max_tokens", 1000)))
            return web.json_response({"ok": True, "result": text})
        except Exception as e:
            return web.json_response({"ok": False, "error": str(e)})

    if (data.get("backend") or "").lower() == "custom":
        try:
            text = await asyncio.get_event_loop().run_in_executor(
                None, _h3_custom_chat, "img_enhance", data.get("custom_base"), data.get("custom_model"),
                sys_text, user_text, data.get("custom_ctx"),
                int(data.get("max_tokens", 1000)), float(data.get("temperature", 0.7)))
            return web.json_response({"ok": True, "result": text})
        except Exception as e:
            return web.json_response({"ok": False, "error": str(e)})

    no_model = _llm_no_model_error(data)
    if no_model:
        return web.json_response({"ok": False, "error": no_model})
    TJ_PromptEnhancer, _, _ = _try_import_tj_llm()
    if TJ_PromptEnhancer is None:
        return web.json_response({"ok": False, "error": "TJ_NODE2 not installed"})
    try:
        loop = asyncio.get_event_loop()
        model_backend = "ComfyUI TextGenerate" if (data.get("backend") or "").lower() == "comfy" else "GGUF / llama.cpp"
        if model_backend == "GGUF / llama.cpp":
            n_ctx, max_tokens = _llama_budget(data, sys_text, user_text)
            data = {**data, "n_ctx": n_ctx, "max_tokens": max_tokens}
        no_think = _no_think(data)
        def _run():
            if model_backend == "GGUF / llama.cpp":
                _wait_prompt_worker_idle()
                _install_llama_stream_patch()
                _LLM_TLS.progress = data.get("_progress")
                _LLM_TLS.no_think = no_think
                undo_hook = lambda: None
            else:
                _install_textgen_thinking_patch()
                _LLM_TLS.textgen_thinking = not no_think
                undo_hook = _hook_textgenerate_progress(data.get("_progress"))
            try:
                if model_backend == "GGUF / llama.cpp":
                    return _llama_run_growing(data["n_ctx"], data.get("_progress"), _enhance_once)
                return _enhance_once(int(data.get("n_ctx", 16000)))
            finally:
                _LLM_TLS.progress = None
                _LLM_TLS.no_think = _LLM_TLS.textgen_thinking = False
                undo_hook()
                if model_backend == "GGUF / llama.cpp":
                    _release_llama()
        def _enhance_once(n_ctx):
            result = TJ_PromptEnhancer().enhance(
                get_name="(none)", set_name="studio_one_enhance",
                raw_prompt=user_text if (data.get("refine_instruction") or data.get("system_override")) else data.get("prompt", ""),
                model_backend=model_backend,
                gguf_model=data.get("gguf_model", ""),
                mmproj_file="none",
                text_encoder_name=data.get("text_encoder_name", ""),
                clip_loader_type=data.get("clip_loader_type", "Auto"),
                purpose=data.get("purpose", "Image"),
                model_format=data.get("model_format", "Universal Natural Language"),
                aesthetic=data.get("aesthetic", "None (no aesthetic injection)"),
                extra_instructions=data.get("extra_instructions", ""),
                system_prompt_override=sys_text if (data.get("refine_instruction") or data.get("system_override")) else "",
                append_no_think=no_think,
                n_gpu_layers=int(data.get("n_gpu_layers", -1)),
                n_ctx=n_ctx,
                max_tokens=int(data.get("max_tokens", 1000)),
                temperature=float(data.get("temperature", 0.7)),
                top_p=0.9,
                repeat_penalty=1.15,
                seed=int(data.get("seed", 0)),
                lock_in=False,
                raw_prompt_input=None,
                clip=None,
            )
            return result
        out = await loop.run_in_executor(None, _run)
        result_text = out[0] if isinstance(out, (list, tuple)) else str(out)
        resp = {"ok": True, "result": _reject_reasoning(_clean_llm_output(result_text))}
        # TJ_PromptEnhancer's own out[1] ("thought") already carries a "=== Raw Output ==="
        # section with the pre-cleanup completion — surfaced here as a temporary debug aid
        # (this session has no access to the ComfyUI console the backend logs to). Remove
        # once the H3-brief pipeline is confirmed stable.
        if isinstance(out, (list, tuple)) and len(out) > 1:
            resp["debug_thought"] = out[1]
        return web.json_response(resp)
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


# ── Korean <-> English translation: one model setting shared by every node ─────
# Saved once here and pushed to every open page ("tj_translate_config"), so changing it in one node changes it
# in all of them at the same moment. The three server-side backends run through /tj_shared/translate_llm;
# the native CLIP one runs in the page (it needs a ComfyUI TextGenerate queue).
TRANSLATE_CONFIG_PATH = os.path.join(NODE_DIR, "config_translate.json")
_TRANSLATE_DEFAULTS = {
    "backend": "native", "native_clip": "", "or_model": "", "llama_model": "",
    "llama_n_ctx": 16000, "llama_max_tokens": 4096, "llama_thinking": False, "thinking_effort": "",
    "custom_base": "", "custom_model": "", "custom_ctx": 0,
}


def _translate_config():
    saved = _load_config(TRANSLATE_CONFIG_PATH)
    cfg = {k: (saved[k] if isinstance(saved.get(k), type(v)) else v) for k, v in _TRANSLATE_DEFAULTS.items()}
    if cfg["backend"] not in ("native", "openrouter", "llamagguf", "custom"):
        cfg["backend"] = "native"
    return cfg


@PromptServer.instance.routes.get("/tj_shared/translate_config")
async def translate_config_get(request):
    return web.json_response(_translate_config())


@PromptServer.instance.routes.post("/tj_shared/translate_config")
async def translate_config_set(request):
    data = await request.json()
    cfg = _translate_config()
    for k, v in (data or {}).items():
        if k in _TRANSLATE_DEFAULTS and isinstance(v, type(_TRANSLATE_DEFAULTS[k])):
            cfg[k] = v
    if cfg["backend"] not in ("native", "openrouter", "llamagguf", "custom"):
        cfg["backend"] = "native"
    _save_config(TRANSLATE_CONFIG_PATH, cfg)
    PromptServer.instance.send_sync("tj_translate_config", cfg)
    return web.json_response({"ok": True, "config": cfg})


@PromptServer.instance.routes.post("/tj_shared/translate_llm")
async def translate_llm(request):
    import asyncio
    data = await request.json()
    system, user = str(data.get("system", "")), str(data.get("user", ""))
    if not user.strip():
        return web.json_response({"ok": False, "error": "nothing to translate"})
    cfg = _translate_config()
    loop = asyncio.get_event_loop()
    try:
        if cfg["backend"] == "openrouter":
            model = cfg["or_model"].strip() or _studio_or_models()[0]
            text = await loop.run_in_executor(None, _openrouter_chat, system, user, model, 0.2, 4096)
        elif cfg["backend"] == "custom":
            text = await loop.run_in_executor(None, _h3_custom_chat, "translate", cfg["custom_base"], cfg["custom_model"],
                                              system, user, cfg["custom_ctx"], 4096, 0.2)
        elif cfg["backend"] == "llamagguf":
            if not cfg["llama_model"]:
                raise RuntimeError("No Llama GGUF translate model set - pick one in Settings -> Translate.")
            resp = await _studio_enhance({
                "system_override": system, "prompt": user, "backend": "local", "gguf_model": cfg["llama_model"],
                "n_ctx": cfg["llama_n_ctx"], "max_tokens": cfg["llama_max_tokens"], "temperature": 0.2, "purpose": "Video"})
            out = json.loads(resp.body)
            if not out.get("ok"):
                raise RuntimeError(out.get("error") or "Llama GGUF translate failed")
            text = out["result"]
        else:
            raise RuntimeError("The native CLIP translator runs in the page, not on the server.")
        return web.json_response({"ok": True, "text": text})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


@PromptServer.instance.routes.post("/tj_studio_one/llm/image_to_prompt")
async def studio_llm_image_to_prompt(request):
    data = await request.json()
    if data.get("model_format") in _local_model_formats():   # text-rewrite formats do not apply to image analysis
        data["model_format"] = "Universal Natural Language"
    if data.get("images_b64") and (data.get("backend") or "").lower() == "local":
        return await _studio_images_in_one_call(data)      # several pictures in ONE request to the local vision model
    return await _llm_with_events(data, _studio_image_to_prompt)


def _tj_llm_session_class():
    """The core pack's LLMSession (nodes/llm/custom_llm.py). The copy ComfyUI already imported is used when there is one -
    importing the file a second time would register its routes twice."""
    import sys
    for mod in list(sys.modules.values()):
        f = str(getattr(mod, "__file__", "") or "").replace("\\", "/")
        if f.endswith("/nodes/llm/custom_llm.py") and hasattr(mod, "LLMSession"):
            return mod.LLMSession, mod
    _try_import_tj_llm()                                    # registers the alias packages
    import importlib.util
    pkg = "_tjnode_nodes.llm"
    key = f"{pkg}.custom_llm"
    if key not in sys.modules:
        path = os.path.join(sys.modules[pkg].__path__[0], "custom_llm.py")
        spec = importlib.util.spec_from_file_location(key, path, submodule_search_locations=[])
        mod = importlib.util.module_from_spec(spec)
        mod.__package__ = pkg
        sys.modules[key] = mod
        spec.loader.exec_module(mod)
    return sys.modules[key].LLMSession, sys.modules[key]


async def _studio_images_in_one_call(data):
    """Local GGUF, several pictures in ONE request (the core LLMSession puts each as its own image part and runs the
    model once). The page chooses this ("Analyze images: all at once") only for models that can take several pictures."""
    import asyncio, base64
    from io import BytesIO
    no_model = _llm_no_model_error(data)
    if no_model:
        return web.json_response({"ok": False, "error": no_model})
    mmproj = data.get("mmproj_file") or "none"
    if str(mmproj).lower() in ("", "none"):
        return web.json_response({"ok": False, "error": "Analyzing several images at once needs an mmproj file: choose one in the GGUF settings."})
    try:
        frames = []
        for b64 in (data.get("images_b64") or [])[:16]:
            pil = Image.open(BytesIO(base64.b64decode(str(b64).split(",")[-1]))).convert("RGB")
            frames.append(torch.from_numpy(np.array(pil).astype(np.float32) / 255.0))
        LLMSession, mod = _tj_llm_session_class()
        instruction = str(data.get("custom_instruction", "") or "")
        max_tokens = int(data.get("max_tokens", 1000))
        n_ctx = max(int(data.get("n_ctx") or 16000), int(mod._needed_n_ctx("", instruction, frames, max_tokens, 1024)))
        loop = asyncio.get_event_loop()

        def _run():
            _wait_prompt_worker_idle()
            _install_llama_stream_patch()
            _LLM_TLS.no_think = _no_think(data)
            session = LLMSession("GGUF / llama.cpp", gguf_model=data.get("gguf_model", ""), mmproj_file=mmproj,
                                 chat_handler=data.get("chat_handler", "Auto-detect"), n_gpu_layers=int(data.get("n_gpu_layers", -1)),
                                 n_ctx=n_ctx, max_image_px=1024, temperature=float(data.get("temperature", 0.7)), strip_thinking=True)
            try:
                return session.generate(instruction or "Describe each image.", system="", images=frames, max_tokens=max_tokens,
                                        seed=int(data.get("seed", 0)), call_id=str(data.get("call_id") or ""))
            finally:
                _LLM_TLS.no_think = False
                session.close()
                _release_llama()
        text, usage = await loop.run_in_executor(None, _run)
        return web.json_response({"ok": True, "result": _reject_reasoning(_clean_llm_output(text)), "usage": usage, "images": len(frames)})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


async def _studio_image_to_prompt(data):
    import asyncio, base64
    from io import BytesIO

    if (data.get("backend") or "").lower() == "openrouter":
        img_b64 = data.get("image_b64", "")
        if not img_b64:
            return web.json_response({"ok": False, "error": "No image data"})
        model = (data.get("or_model") or "").strip() or _studio_or_models()[1]   # vision
        vt = data.get("vision_task", "Caption (plain description)")
        ci = (data.get("custom_instruction", "") or "").strip()
        sys_p = ("You look at an image and produce a text-to-image prompt describing it.\n"
                 "- Output ONLY the description — no preamble, no quotes, no markdown.\n"
                 f"- Style of description: {vt}.\n" + (f"- {ci}\n" if ci else ""))
        try:
            loop = asyncio.get_event_loop()
            text = await loop.run_in_executor(
                None, _openrouter_vision, sys_p, "Describe this image.", img_b64, model,
                float(data.get("temperature", 0.7)), int(data.get("max_tokens", 1000)))
            return web.json_response({"ok": True, "result": text})
        except Exception as e:
            return web.json_response({"ok": False, "error": str(e)})

    if (data.get("backend") or "").lower() == "custom":
        img_b64 = data.get("image_b64", "")
        if not img_b64:
            return web.json_response({"ok": False, "error": "No image data"})
        vt = data.get("vision_task", "Caption (plain description)")
        ci = (data.get("custom_instruction", "") or "").strip()
        sys_p = ("You look at an image and produce a text-to-image prompt describing it.\n"
                 "- Output ONLY the description — no preamble, no quotes, no markdown.\n"
                 f"- Style of description: {vt}.\n" + (f"- {ci}\n" if ci else ""))
        url = img_b64 if img_b64.startswith("data:") else "data:image/jpeg;base64," + img_b64
        try:
            text = await asyncio.get_event_loop().run_in_executor(
                None, _h3_custom_chat, "img_i2p", data.get("custom_base"), data.get("custom_model"), sys_p,
                [{"type": "text", "text": "Describe this image."}, {"type": "image_url", "image_url": {"url": url}}],
                data.get("custom_ctx"), int(data.get("max_tokens", 1000)), float(data.get("temperature", 0.7)))
            return web.json_response({"ok": True, "result": text})
        except Exception as e:
            return web.json_response({"ok": False, "error": str(e)})

    no_model = _llm_no_model_error(data)
    if no_model:
        return web.json_response({"ok": False, "error": no_model})
    _, TJ_ImageToPrompt, _ = _try_import_tj_llm()
    if TJ_ImageToPrompt is None:
        return web.json_response({"ok": False, "error": "TJ_NODE2 not installed"})
    try:
        # Decode base64 image → numpy tensor [1, H, W, 3] float32
        img_b64 = data.get("image_b64", "")
        if not img_b64:
            return web.json_response({"ok": False, "error": "No image data"})
        img_bytes = base64.b64decode(img_b64.split(",")[-1])
        pil_img = Image.open(BytesIO(img_bytes)).convert("RGB")
        arr = np.array(pil_img).astype(np.float32) / 255.0
        image_tensor = torch.from_numpy(arr)[None,]

        loop = asyncio.get_event_loop()
        model_backend = "ComfyUI TextGenerate" if (data.get("backend") or "").lower() == "comfy" else "GGUF / llama.cpp"
        if model_backend == "GGUF / llama.cpp":
            n_ctx, max_tokens = _llama_budget(data, "", str(data.get("custom_instruction", "")), image_tokens=1700)
            data = {**data, "n_ctx": n_ctx, "max_tokens": max_tokens}
        no_think = _no_think(data)
        def _run():
            if model_backend == "GGUF / llama.cpp":
                _wait_prompt_worker_idle()
                _install_llama_stream_patch()
                _LLM_TLS.progress = data.get("_progress")
                _LLM_TLS.no_think = no_think
                undo_hook = lambda: None
            else:
                _install_textgen_thinking_patch()
                _LLM_TLS.textgen_thinking = not no_think
                undo_hook = _hook_textgenerate_progress(data.get("_progress"))
            try:
                if model_backend == "GGUF / llama.cpp":
                    return _llama_run_growing(data["n_ctx"], data.get("_progress"), _describe_once)
                return _describe_once(int(data.get("n_ctx", 16000)))
            finally:
                _LLM_TLS.progress = None
                _LLM_TLS.no_think = _LLM_TLS.textgen_thinking = False
                undo_hook()
                if model_backend == "GGUF / llama.cpp":
                    _release_llama()
        def _describe_once(n_ctx):
            return TJ_ImageToPrompt().describe(
                get_name="(none)", set_name="studio_one_i2p",
                image=image_tensor,
                model_backend=model_backend,
                gguf_model=data.get("gguf_model", ""),
                mmproj_file=data.get("mmproj_file", "none"),
                chat_handler=data.get("chat_handler", "Auto-detect"),
                text_encoder_name=data.get("text_encoder_name", ""),
                clip_loader_type=data.get("clip_loader_type", "Auto"),
                # "Caption + Format" is the ONLY vision_task that actually layers
                # model_format/aesthetic into the instruction (TJ_ImageToPrompt
                # ._build_instruction ignores model_format for every other task
                # type) — default here so the Model Format dropdown in the popup
                # isn't silently a no-op for whatever the default task is.
                vision_task=data.get("vision_task") or "Caption + Format (apply model_format below)",
                model_format=data.get("model_format", "Universal Natural Language"),
                aesthetic=data.get("aesthetic", "None (no aesthetic injection)"),
                custom_instruction=data.get("custom_instruction", ""),
                n_gpu_layers=int(data.get("n_gpu_layers", -1)),
                n_ctx=n_ctx,
                max_tokens=int(data.get("max_tokens", 1000)),
                temperature=float(data.get("temperature", 0.7)),
                seed=int(data.get("seed", 0)),
                lock_in=False,
                clip=None,
            )
        out = await loop.run_in_executor(None, _run)
        result_text = out[0] if isinstance(out, (list, tuple)) else str(out)
        resp = {"ok": True, "result": _reject_reasoning(_clean_llm_output(result_text))}
        if isinstance(out, (list, tuple)) and len(out) > 1:
            resp["debug_thought"] = out[1]
        return web.json_response(resp)
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


# ════════════════════════════════════════════════════════════════════════════════
# Route registration — minimax_h3_one
# ════════════════════════════════════════════════════════════════════════════════

PromptServer.instance.routes.get("/minimax_h3_one/gallery")(_make_gallery_handler(MMH3_SUBFOLDER, "minimax_h3"))
PromptServer.instance.routes.post("/minimax_h3_one/save_meta")(_make_save_meta_handler("minimax_h3"))
PromptServer.instance.routes.post("/minimax_h3_one/update_meta")(_make_update_meta_handler("minimax_h3"))
PromptServer.instance.routes.get("/minimax_h3_one/meta")(_make_meta_get_handler())
PromptServer.instance.routes.post("/minimax_h3_one/open_folder")(_make_open_folder_handler())
PromptServer.instance.routes.post("/minimax_h3_one/delete")(_make_delete_handler("minimax_h3"))
PromptServer.instance.routes.post("/minimax_h3_one/rename")(_make_rename_handler("minimax_h3"))
PromptServer.instance.routes.post("/minimax_h3_one/discard_input")(_make_discard_input_handler("mmh3"))


# Folder Sequence (web/shared/folder_sequence.js) uploads each image to input/tj_folder_seq/ and
# removes it again after its run, so a 100-image folder does not leave 100 files in input/.
# Only files directly inside that subfolder can be deleted.
@PromptServer.instance.routes.post("/tj_shared/folder_seq/discard")
async def _tj_folder_seq_discard(request):
    data = await request.json()
    name = os.path.basename(str(data.get("filename", "") or ""))
    if not name:
        return web.json_response({"ok": False, "error": "no filename"}, status=400)
    base = os.path.realpath(os.path.join(folder_paths.get_input_directory(), "tj_folder_seq"))
    path = os.path.realpath(os.path.join(base, name))
    if os.path.dirname(path) != base:
        return web.json_response({"ok": False, "error": "invalid path"}, status=400)
    try:
        if os.path.isfile(path):
            os.remove(path)
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)
    return web.json_response({"ok": True})
PromptServer.instance.routes.post("/minimax_h3_one/copy_to_input")(_make_copy_to_input_handler("mmh3"))
PromptServer.instance.routes.get("/minimax_h3_one/lora_triggers")(_make_lora_triggers_handler())


@PromptServer.instance.routes.post("/minimax_h3_one/llm/analyze")
async def mmh3_llm_analyze(request):
    """Image → summary via OpenRouter vision (the cloud alternative to the native
    TJ_MultiImageLoader + TextGenerate path). Body: {images:[input filenames], prompt, or_model}."""
    import asyncio
    try:
        data = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "bad request"}, status=400)
    model = (data.get("or_model") or "").strip() or _h3_or_models()[1]   # vision
    try:
        loop = asyncio.get_event_loop()
        text = await loop.run_in_executor(
            None, _openrouter_vision_multi,
            "You describe reference images for a video prompt writer.",
            str(data.get("prompt", "")), data.get("images") or [], model, 0.5, 1600)
        return web.json_response({"ok": True, "text": text})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


@PromptServer.instance.routes.post("/minimax_h3_one/llm/write_brief")
async def mmh3_llm_write_brief(request):
    """Text-only brief writing via OpenRouter. Body: {system, user, or_model}."""
    import asyncio
    try:
        data = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "bad request"}, status=400)
    model = (data.get("or_model") or "").strip() or _h3_or_models()[0]   # brief / text
    try:
        loop = asyncio.get_event_loop()
        text = await loop.run_in_executor(
            None, _openrouter_chat, str(data.get("system", "")), str(data.get("user", "")),
            model, 0.7, int(data.get("max_tokens", 2000)), "low")
        return web.json_response({"ok": True, "text": text})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


def _make_video_list_handler(subfolder_default):
    """Clips and stitched files in a node's output folder, newest first.

    The shared gallery handler only globs PNGs; these nodes' results are videos.
    """
    async def handler(request):
        output_dir = _get_output_dir()
        try:
            offset = max(0, int(request.query.get("offset", 0)))
        except Exception:
            offset = 0
        try:
            limit = min(max(1, int(request.query.get("limit", 60))), 300)
        except Exception:
            limit = 60
        subf = request.query.get("subfolder", "") or subfolder_default
        try:
            search = _safe_resolve_output_path(output_dir, subf)
        except ValueError:
            return web.json_response({"videos": [], "total": 0, "error": "invalid subfolder"}, status=400)

        found = []
        if search and os.path.isdir(search):
            for ext in ("*.mp4", "*.webm", "*.mkv", "*.mov"):
                found += glob.glob(os.path.join(search, "**", ext), recursive=True)
        found = sorted(set(found), key=os.path.getmtime, reverse=True)

        videos = []
        for f in found[offset:offset + limit]:
            rel = os.path.relpath(os.path.dirname(f), output_dir)
            name = os.path.basename(f)
            # the sidecar carries the prompt the clip was rendered from, so the gallery
            # can show it and hand it back to the editor
            meta = _read_json_meta(f) or {}
            videos.append({
                "filename": name,
                "subfolder": "" if rel == "." else rel.replace("\\", "/"),
                "mtime": os.path.getmtime(f),
                "size": os.path.getsize(f),
                # the stitched result is the interesting one, so flag it for the UI
                "is_full": "_full" in name.lower(),
                "meta": meta,
                "prompt": meta.get("prompt", ""),
                "favorite": bool(meta.get("favorite") or meta.get("favourite")),
            })
        return web.json_response({"videos": videos, "total": len(found), "offset": offset, "limit": limit})
    return handler


PromptServer.instance.routes.get("/minimax_h3_one/videos")(_make_video_list_handler(MMH3_SUBFOLDER))


@PromptServer.instance.routes.get("/minimax_h3_one/images")
async def mmh3_list_images(request):
    """Stills from Image Generator (T2I/Ref2I/Character Sheet) in the node's output
    folder, newest first — the dedicated H3 image gallery's own listing, separate from
    /videos above. Excludes the per-video `_thumbs` frame-thumbnail folders and the
    gallery's own `._post_chunks` scratch folder, both of which also hold stray PNGs.
    """
    output_dir = _get_output_dir()
    try:
        offset = max(0, int(request.query.get("offset", 0)))
    except Exception:
        offset = 0
    try:
        limit = min(max(1, int(request.query.get("limit", 60))), 300)
    except Exception:
        limit = 60
    subf = request.query.get("subfolder", "") or MMH3_SUBFOLDER
    try:
        search = _safe_resolve_output_path(output_dir, subf)
    except ValueError:
        return web.json_response({"images": [], "total": 0, "error": "invalid subfolder"}, status=400)

    found = []
    if search and os.path.isdir(search):
        found = glob.glob(os.path.join(search, "**", "*.png"), recursive=True)
        found = [f for f in found if "_thumbs" not in f.split(os.sep) and "._post_chunks" not in f.split(os.sep)]
        # `frames/` holds the clips' extracted last frames (continuation seeds), not generated images:
        # scope=frames lists only those (picker's "Video frames" tab), the default image gallery hides them.
        want_frames = request.query.get("scope", "") == "frames"
        found = [f for f in found if (("frames" in f.split(os.sep)) == want_frames)]
    found = sorted(set(found), key=os.path.getmtime, reverse=True)

    images = []
    for f in found[offset:offset + limit]:
        rel = os.path.relpath(os.path.dirname(f), output_dir)
        name = os.path.basename(f)
        meta = _read_json_meta(f) or {}
        images.append({
            "filename": name,
            "subfolder": "" if rel == "." else rel.replace("\\", "/"),
            "mtime": os.path.getmtime(f),
            "size": os.path.getsize(f),
            "meta": meta,
            "prompt": meta.get("prompt", ""),
            "favorite": bool(meta.get("favorite") or meta.get("favourite")),
        })
    return web.json_response({"images": images, "total": len(found), "offset": offset, "limit": limit})


MMH3_TEMP_PREVIEW_SUBFOLDER = "one_minimax_h3_preview"


def _mmh3_temp_preview_dir():
    return os.path.join(folder_paths.get_temp_directory(), MMH3_TEMP_PREVIEW_SUBFOLDER)


@PromptServer.instance.routes.get("/minimax_h3_one/temp_size")
async def mmh3_temp_size(request):
    """Total size of this tool's own preview-run scratch folder under ComfyUI's temp/ —
    every Postprocess (and later, any other mode's) preview that opts out of the real
    output/ gallery lands here, so Settings can show how much it's grown and offer to
    clear it without touching anything in the real gallery."""
    d = _mmh3_temp_preview_dir()
    total = 0
    count = 0
    if os.path.isdir(d):
        for root, _, files in os.walk(d):
            for fn in files:
                try:
                    total += os.path.getsize(os.path.join(root, fn))
                    count += 1
                except OSError:
                    pass
    return web.json_response({"size_bytes": total, "count": count})


@PromptServer.instance.routes.post("/minimax_h3_one/temp_clear")
async def mmh3_temp_clear(request):
    d = _mmh3_temp_preview_dir()
    removed = 0
    if os.path.isdir(d):
        for root, _, files in os.walk(d):
            for fn in files:
                try:
                    os.remove(os.path.join(root, fn))
                    removed += 1
                except OSError:
                    pass
    return web.json_response({"ok": True, "removed": removed})


MMH3_THUMB_DIR_NAME = "_thumbs"


@PromptServer.instance.routes.get("/minimax_h3_one/thumb")
async def mmh3_get_thumb(request):
    """First-frame JPEG for a clip, extracted once with ffmpeg and cached on disk next to
    the video. A gallery of a hundred+ clips as real <img> thumbnails is what a browser is
    actually built to handle cheaply — a live <video> per card (even paused, even
    preload=none) is a decoder instance, and enough of those at once was crashing the tab.
    """
    filename = request.query.get("filename", "")
    subfolder = request.query.get("subfolder", "")
    if not filename:
        return web.Response(status=400, text="no filename")
    output_dir = _get_output_dir()
    try:
        vpath = _safe_resolve_output_path(output_dir, subfolder, filename)
    except ValueError:
        return web.Response(status=400, text="invalid path")
    if not vpath or not os.path.isfile(vpath):
        return web.Response(status=404, text="not found")

    thumbs_dir = os.path.join(os.path.dirname(vpath), MMH3_THUMB_DIR_NAME)
    thumb_path = os.path.join(thumbs_dir, filename + ".jpg")
    try:
        fresh = os.path.isfile(thumb_path) and os.path.getmtime(thumb_path) >= os.path.getmtime(vpath)
    except Exception:
        fresh = False

    if not fresh:
        ffmpeg = _ffmpeg_exe()
        if not ffmpeg:
            return web.Response(status=500, text="ffmpeg not found (install imageio-ffmpeg)")
        os.makedirs(thumbs_dir, exist_ok=True)
        cmd = [ffmpeg, "-hide_banner", "-loglevel", "error", "-y",
               "-i", vpath, "-frames:v", "1", "-vf", "scale=320:-2", thumb_path]
        try:
            proc = await _subprocess_run(cmd, capture_output=True, timeout=30)
        except Exception as e:
            return web.Response(status=500, text=str(e))
        if proc.returncode != 0 or not os.path.isfile(thumb_path):
            return web.Response(status=500, text="thumbnail extraction failed")

    return web.FileResponse(thumb_path, headers={"Cache-Control": "public, max-age=604800"})


@PromptServer.instance.routes.post("/minimax_h3_one/pick_chain_frame")
async def mmh3_pick_chain_frame(request):
    """Pick the last of a clip's trailing frames that still has a picture in it.

    A clip sometimes fades to black over its final frames. Continuing from one of those
    starts the next clip on an empty screen, so the relay hands over the newest frame
    that is above the blackness floor and only falls back to the true last frame when
    every candidate is dark.
    """
    try:
        from PIL import Image
        import numpy as np

        data = await request.json()
        images = data.get("images") or []
        floor = float(data.get("floor", 6.0))   # mean 0-255; a fade-out sits near 0

        checked = []
        for it in images:
            name = (it or {}).get("filename", "")
            if not name:
                continue
            sub = (it or {}).get("subfolder", "") or ""
            kind = (it or {}).get("type", "temp")
            if kind == "output":
                base = folder_paths.get_output_directory()
            elif kind == "input":
                base = folder_paths.get_input_directory()
            else:
                base = folder_paths.get_temp_directory()
            try:
                path = _safe_resolve_path(base, sub, name)
            except ValueError:
                continue
            if not os.path.isfile(path):
                continue
            try:
                with Image.open(path) as im:
                    arr = np.asarray(im.convert("L"), dtype=np.float32)
                checked.append({"item": it, "mean": float(arr.mean())})
            except Exception:
                continue

        if not checked:
            return web.json_response({"ok": False, "error": "no readable candidates"})
        for c in reversed(checked):
            if c["mean"] >= floor:
                return web.json_response({
                    "ok": True, "picked": c["item"], "mean": round(c["mean"], 2),
                    "steppedBack": c is not checked[-1],
                    "checked": [round(x["mean"], 2) for x in checked],
                })
        return web.json_response({
            "ok": False, "error": "every candidate frame is black",
            "checked": [round(x["mean"], 2) for x in checked],
        })
    except Exception as e:
        print(f"[TJ_NODE_ONE/minimax_h3] pick_chain_frame error: {e}")
        return web.json_response({"ok": False, "error": str(e)})


@PromptServer.instance.routes.get("/minimax_h3_one/media_info")
async def mmh3_media_info(request):
    """Duration / audio-track presence for a file in ComfyUI's input folder.

    Asking VHS_LoadVideo for the AUDIO output of a silent clip aborts the whole prompt,
    so the UI needs to know up front whether a reference video actually has sound (and
    how long it is, to keep the in/out fields inside the file).
    """
    name = request.query.get("file", "") or ""
    if not name:
        return web.json_response({"ok": False, "error": "no file"}, status=400)
    try:
        base = folder_paths.get_input_directory()
        path = _safe_resolve_path(base, os.path.dirname(name), os.path.basename(name))
    except ValueError:
        return web.json_response({"ok": False, "error": "invalid path"}, status=400)
    if not path or not os.path.isfile(path):
        return web.json_response({"ok": False, "error": "file not found"}, status=404)

    ffmpeg = _ffmpeg_exe()
    if not ffmpeg:
        return web.json_response({"ok": False, "error": "ffmpeg not found"}, status=500)
    try:
        # `ffmpeg -i` with no output prints the stream table to stderr and exits non-zero.
        proc = await _subprocess_run([ffmpeg, "-hide_banner", "-i", path],
                                     capture_output=True, text=True, timeout=60)
        info = proc.stderr or ""
    except subprocess.TimeoutExpired:
        return web.json_response({"ok": False, "error": "ffmpeg timed out"}, status=500)
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)

    duration = 0.0
    for line in info.splitlines():
        s = line.strip()
        if s.startswith("Duration:"):
            try:
                hh, mm, ss = s.split(",")[0].replace("Duration:", "").strip().split(":")
                duration = int(hh) * 3600 + int(mm) * 60 + float(ss)
            except Exception:
                pass
            break
    fps = 0.0
    width = 0
    height = 0
    for line in info.splitlines():
        if "Video:" in line:
            for part in line.split(","):
                p = part.strip()
                if p.endswith("fps"):
                    try:
                        fps = float(p[:-3].strip())
                    except Exception:
                        pass
                # ffmpeg prints the geometry as "WWWxHHH" (sometimes "WWWxHHH [SAR ...]")
                m = re.search(r"\b(\d{2,5})x(\d{2,5})\b", p)
                if m and not width:
                    width, height = int(m.group(1)), int(m.group(2))
            break
    return web.json_response({
        "ok": True, "file": name,
        "duration": round(duration, 3),
        "has_audio": "Audio:" in info,
        "has_video": "Video:" in info,
        "fps": fps,
        "width": width,
        "height": height,
    })


@PromptServer.instance.routes.post("/minimax_h3_one/reveal")
async def mmh3_reveal(request):
    """Open the output folder in the OS file manager (no filename needed)."""
    try:
        data = await request.json()
    except Exception:
        data = {}
    output_dir = _get_output_dir()
    subf = (data.get("subfolder") or MMH3_SUBFOLDER)
    try:
        target = _safe_resolve_output_path(output_dir, subf)
    except ValueError:
        return web.json_response({"ok": False, "error": "invalid subfolder"}, status=400)
    if not target or not os.path.isdir(target):
        target = output_dir
    try:
        if os.name == "nt":
            _open_in_file_manager(["explorer", os.path.normpath(target)])
        elif sys.platform == "darwin":
            _open_in_file_manager(["open", target])
        else:
            _open_in_file_manager(["xdg-open", target])
        return web.json_response({"ok": True, "path": target})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


def _mmh3_config_response(cfg, subfolder, prefix):
    """The settings the H3-derived studio UIs read back; one shape for the H3 and LTX studios."""
    return {
        "unet_first_last":  cfg.get("unet_first_last",  ""),
        "unet_reference":   cfg.get("unet_reference",   ""),
        "hires_last_model": cfg.get("hires_last_model", ""),
        "clip_name":        cfg.get("clip_name",        ""),
        "vae_video":        cfg.get("vae_video",        ""),
        "video_decoder":    cfg.get("video_decoder",    ""),   # "" = CrispVAE if installed, "official", or a CrispVAE file
        "vae_audio":        cfg.get("vae_audio",        ""),
        "img_unet_t2i":     cfg.get("img_unet_t2i",     ""),
        "img_unet_ref2i":   cfg.get("img_unet_ref2i",   ""),
        "img_clip":         cfg.get("img_clip",         ""),
        "img_vae":          cfg.get("img_vae",          ""),
        "turbo_lora":       cfg.get("turbo_lora",       ""),
        "turbo_lora_strength": cfg.get("turbo_lora_strength", 1.0),
        "upscale_model":    cfg.get("upscale_model",    ""),
        # video super-resolution models (H3 Upscale / Postprocess): ReCaVSR transformer (+ optional Wan 2.2 VAE), RelayVSR UNET + VAE
        "recavsr_transformer": cfg.get("recavsr_transformer", ""),
        "recavsr_vae":         cfg.get("recavsr_vae",         ""),
        "relayvsr_unet":       cfg.get("relayvsr_unet",       ""),
        "relayvsr_vae":        cfg.get("relayvsr_vae",        ""),
        "tao_unet":            cfg.get("tao_unet",            ""),
        "codec_lora":          cfg.get("codec_lora",          ""),
        "tao_lora":            cfg.get("tao_lora",            ""),
        "tao_upsampler":       cfg.get("tao_upsampler",       ""),
        "save_subfolder":   cfg.get("save_subfolder")   or subfolder,
        "img_save_subfolder": cfg.get("img_save_subfolder", ""),
        "sheet_video_save_subfolder": cfg.get("sheet_video_save_subfolder", ""),
        "charsheet_system_prompt": cfg.get("charsheet_system_prompt", ""),
        # Image Generator's Turbo switch (T2I/Ref2I) — install-level default, remembered
        # across nodes/sessions the same way turbo_lora/turbo_lora_reference are above.
        "img_turbo_on":            cfg.get("img_turbo_on",            False),
        "img_turbo_lora_t2i":      cfg.get("img_turbo_lora_t2i",      ""),
        "img_turbo_lora_ref2i":    cfg.get("img_turbo_lora_ref2i",    ""),
        "img_turbo_lora_strength": cfg.get("img_turbo_lora_strength", 1.0),
        # Character Sheet's Post-finish panel — same "remembered" treatment.
        "charsheet_deblur":             cfg.get("charsheet_deblur",             "none"),
        "charsheet_rtx_vsr":            cfg.get("charsheet_rtx_vsr",            False),
        "charsheet_rtx_supersample":    cfg.get("charsheet_rtx_supersample",    False),
        "charsheet_use_latent_upscale": cfg.get("charsheet_use_latent_upscale", False),
        "charsheet_first_pass_ratio":   cfg.get("charsheet_first_pass_ratio",   0.36),
        "charsheet_save_each_frames":   cfg.get("charsheet_save_each_frames",   False),
        "charsheet_max_size":           cfg.get("charsheet_max_size",           2048),
        "charsheet_second_pass_steps":  cfg.get("charsheet_second_pass_steps",  3),
        "negative_prompt":  cfg.get("negative_prompt",  ""),
        "prompt_suffix":    cfg.get("prompt_suffix",    ""),
        "avg_minutes_per_clip": cfg.get("avg_minutes_per_clip", 13.0),
        "output_mode_visible": cfg.get("output_mode_visible", True),
        "preview_tiny_vae": cfg.get("preview_tiny_vae", ""),
        "preview_enabled":  cfg.get("preview_enabled",  True),
        "preview_frames":   cfg.get("preview_frames",   8),
        "preview_fps":      cfg.get("preview_fps",      12),
        "preview_max_res":  cfg.get("preview_max_res",  512),
        "preview_quality":  cfg.get("preview_quality",  85),
        "turbo_lora_low_vram": cfg.get("turbo_lora_low_vram", False),
        "sampler":          cfg.get("sampler",          "res_multistep"),
        "scheduler":        cfg.get("scheduler",        "simple"),
        "denoise":          cfg.get("denoise",          1.0),
        "shift_video":      cfg.get("shift_video",      12),
        "shift_audio":      cfg.get("shift_audio",      3),
        "use_sage_attn":    cfg.get("use_sage_attn",    True),
        "sage_attn_mode":   cfg.get("sage_attn_mode",   "auto"),
        "use_mem_eff_sage": cfg.get("use_mem_eff_sage", True),
        "use_torch_patch":  cfg.get("use_torch_patch",  True),
        "fp16_accum":       cfg.get("fp16_accum",       True),
        "use_ck_attention":     cfg.get("use_ck_attention",     False),
        "ck_attention_backend": cfg.get("ck_attention_backend", "comfy_kitchen"),
        "use_sla_attention":    cfg.get("use_sla_attention",    False),
        "sla_sparsity":         cfg.get("sla_sparsity",         0.90),
        "sla_block_size":       cfg.get("sla_block_size",       "64"),
        "sla_min_seq_len":      cfg.get("sla_min_seq_len",      8192),
        "sla_dense_last_steps": cfg.get("sla_dense_last_steps", 0),
        "sla_protect_audio":    cfg.get("sla_protect_audio",    True),
        "fbc_mode":             cfg.get("fbc_mode",             "H3 Fast — 0.10 / max 2"),
        "fbc_threshold":        cfg.get("fbc_threshold",        0.10),
        "fbc_start_percent":    cfg.get("fbc_start_percent",    0.10),
        "fbc_end_percent":      cfg.get("fbc_end_percent",      0.95),
        "fbc_max_hits":         cfg.get("fbc_max_hits",         2),
        "fbc_max_consecutive_hits": cfg.get("fbc_max_consecutive_hits"),   # the web app's name for it; None = never saved there
        "fbc_temporal_guard":   cfg.get("fbc_temporal_guard",   False),
        "turbo_lora_reference": cfg.get("turbo_lora_reference", ""),
        "sla_turbo_lora":       cfg.get("sla_turbo_lora",       ""),
        "sla_turbo_strength":   cfg.get("sla_turbo_strength",   1.0),
        "sla_turbo_steps":      cfg.get("sla_turbo_steps",      6),
        "pdd_file":             cfg.get("pdd_file",             ""),
        "pdd_file_reference":   cfg.get("pdd_file_reference",   ""),
        "pdd_nfe":              str(cfg.get("pdd_nfe",          "8")),
        "pdd_lora_strength":    cfg.get("pdd_lora_strength",    1.0),
        "anyflow_file":         cfg.get("anyflow_file",         ""),
        "anyflow_file_reference": cfg.get("anyflow_file_reference", ""),
        "anyflow_strength":     cfg.get("anyflow_strength",     1.0),
        "anyflow_steps":        cfg.get("anyflow_steps",        4),
        "turbo_mode":           cfg.get("turbo_mode",           "none"),
        "attn_backend":         cfg.get("attn_backend",         "sage"),
        "attn_forward":         cfg.get("attn_forward",         "memeff_sage"),
        "block_cache":          cfg.get("block_cache",          "none"),
        "use_spectrum":         cfg.get("use_spectrum",         False),
        "use_fused_modulation": cfg.get("use_fused_modulation", False),
        "sol_sag_tau_start":    cfg.get("sol_sag_tau_start",    1.3),
        "sol_sag_tau_end":      cfg.get("sol_sag_tau_end",      0.8),
        "sol_sag_curve":        cfg.get("sol_sag_curve",        "linear"),
        "sol_sag_min_tokens":   cfg.get("sol_sag_min_tokens",   4096),
        "sol_sag_dense_percent": cfg.get("sol_sag_dense_percent", 0.0),
        "sol_sag_thresh_type":  cfg.get("sol_sag_thresh_type",  "diag"),
        "sol_sag_int8_qk":      cfg.get("sol_sag_int8_qk",      False),
        "sol_sag_int8_pv":      cfg.get("sol_sag_int8_pv",      False),
        "sol_sag_sink_cond":    cfg.get("sol_sag_sink_cond",    "exact_kv"),
        "sol_sag_dense_blocks": cfg.get("sol_sag_dense_blocks", ""),
        # Ollama was removed; native is the only backend now.
        "vision_source":         "native",
        "native_vision_clip":    cfg.get("native_vision_clip",    "Qwen3\\qwen_3vl_8b_nvfp4.safetensors"),
        "native_brief_clip":     cfg.get("native_brief_clip",     ""),
        "h3_custom_brief_base":   cfg.get("h3_custom_brief_base",   ""),
        "h3_custom_brief_model":  cfg.get("h3_custom_brief_model",  ""),
        "h3_custom_brief_ctx":    cfg.get("h3_custom_brief_ctx",    0),
        "h3_custom_vision_base":  cfg.get("h3_custom_vision_base",  ""),
        "h3_custom_vision_model": cfg.get("h3_custom_vision_model", ""),
        "h3_custom_vision_ctx":   cfg.get("h3_custom_vision_ctx",   0),
        "ltx_custom_base":        cfg.get("ltx_custom_base",        ""),
        "ltx_custom_model":       cfg.get("ltx_custom_model",       ""),
        "ltx_custom_ctx":         cfg.get("ltx_custom_ctx",         0),
        "h3_llm_backend":        cfg.get("h3_llm_backend",        "native"),   # legacy
        "h3_brief_backend":      cfg.get("h3_brief_backend")  or cfg.get("h3_llm_backend", "native"),
        "h3_vision_backend":     cfg.get("h3_vision_backend") or cfg.get("h3_llm_backend", "native"),
        "h3_or_model":           cfg.get("h3_or_model_brief") or cfg.get("h3_or_model", ""),   # back-compat
        "h3_or_model_brief":     cfg.get("h3_or_model_brief") or cfg.get("h3_or_model", ""),
        "h3_or_model_vision":    cfg.get("h3_or_model_vision") or cfg.get("h3_or_model", ""),
        # Local-GGUF ("llama") backend model picks for H3's own Brief/Vision LLM roles and
        # for LTX Upscale's vision role — saveAll() (ui_app_settings_minimax.js) has always
        # sent these on Save All, but this response never read them back, so every reload
        # silently dropped them back to blank regardless of what was saved (2026-09-21 bug).
        "h3_llama_vision_model":  cfg.get("h3_llama_vision_model",  ""),
        "h3_llama_vision_mmproj": cfg.get("h3_llama_vision_mmproj", ""),
        "h3_llama_brief_model":   cfg.get("h3_llama_brief_model",   ""),
        "h3_llama_n_ctx":         cfg.get("h3_llama_n_ctx",         16000),
        "h3_llama_max_tokens":    cfg.get("h3_llama_max_tokens",    4096),
        "h3_llama_image_mode":    cfg.get("h3_llama_image_mode",    "each"),
        "ltx_llama_model":        cfg.get("ltx_llama_model",        ""),
        "ltx_llama_mmproj":       cfg.get("ltx_llama_mmproj",       ""),
        "filename_prefix":       cfg.get("filename_prefix",       prefix),
        # LTX 2.5 Upscale mode — its own model set (generationMode "ltxupscale")
        "ltx_unet":              cfg.get("ltx_unet",              ""),
        "ltx_latent_upscaler":   cfg.get("ltx_latent_upscaler",   ""),
        "ltx_clip":              cfg.get("ltx_clip",              ""),
        "ltx_vae_video":         cfg.get("ltx_vae_video",         ""),
        "ltx_vae_audio":         cfg.get("ltx_vae_audio",         ""),
        "ltx_tiny_vae":          cfg.get("ltx_tiny_vae",          ""),
        "ltx_llm_prompt":        cfg.get("ltx_llm_prompt",        ""),
        "ltx_convert_prompt":    cfg.get("ltx_convert_prompt",    ""),
        "ltx_vision_backend":    cfg.get("ltx_vision_backend",    "native"),
        "ltx_vision_clip":       cfg.get("ltx_vision_clip",       ""),
        "ltx_vision_or_model":   cfg.get("ltx_vision_or_model",   ""),
        "ltx_preview_enabled":   cfg.get("ltx_preview_enabled",   True),
        "ltx_preview_frames":    cfg.get("ltx_preview_frames",    8),
        "ltx_preview_fps":       cfg.get("ltx_preview_fps",       12),
        "ltx_preview_max_res":   cfg.get("ltx_preview_max_res",   512),
        "ltx_preview_quality":   cfg.get("ltx_preview_quality",   85),
        # H3 Face Refine mode (generationMode "facerefine") — reuses H3's own
        # unet/clip/vae, only needs its own face detector + optional extras.
        "face_detector":            cfg.get("face_detector",            ""),
        "face_fallback_detector":   cfg.get("face_fallback_detector",   "none"),
        "face_sam_model":           cfg.get("face_sam_model",           "none"),
        "face_identity_clip_vision": cfg.get("face_identity_clip_vision", "none"),
        # Face Refine's own separate model set (off by default — shares H3's Reference
        # unet/clip). See SPEC_MINIMAX_H3_FACE_REFINE.md §15.
        "face_use_custom_model":   cfg.get("face_use_custom_model", False),
        "face_unet":               cfg.get("face_unet", ""),
        "face_clip":               cfg.get("face_clip", ""),
        "stitch_at_end":         cfg.get("stitch_at_end",         True),
        "trim_last_clip":        cfg.get("trim_last_clip",        False),
        "unload_between_clips":  cfg.get("unload_between_clips",  True),
        # User-defined pipeline presets (name + the axes a preset owns). Server-side so
        # they outlive a browser reset; the six built-ins live in presets_minimax.js.
        "user_presets":          cfg.get("user_presets",          []),
    }


@PromptServer.instance.routes.get("/minimax_h3_one/config")
async def mmh3_get_config(request):
    return web.json_response(_mmh3_config_response(_load_config(MMH3_CONFIG_PATH), MMH3_SUBFOLDER, "MMH3"))


@PromptServer.instance.routes.post("/minimax_h3_one/config")
async def mmh3_save_config(request):
    try:
        patch = await request.json()
        if not isinstance(patch, dict):
            return web.json_response({"ok": False, "error": "invalid payload"}, status=400)
        cfg = _load_config(MMH3_CONFIG_PATH)
        cfg.update(patch)
        _save_config(MMH3_CONFIG_PATH, cfg)
        return web.json_response({"ok": True})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


MMH3_PROMPT_SETS_DIR = os.path.join(NODE_DIR, 'prompt_sets')
LTX25_PROMPT_SETS_DIR = os.path.join(NODE_DIR, 'prompt_sets_ltx25')


def _prompt_sets_dir(request):
    """The LTX studio keeps its own prompt sets: the shared handlers pick the folder by the route they were called on."""
    return LTX25_PROMPT_SETS_DIR if "/ltx25_one/" in request.path else MMH3_PROMPT_SETS_DIR


def _safe_prompt_set_name(name):
    """Prompt-set names become filenames, so block path escapes and separators outright
    rather than trying to normalize them — a rejected name is safer than a silently
    reinterpreted one."""
    name = (name or "").strip()
    if not name or len(name) > 120:
        raise ValueError("invalid name")
    if any(c in name for c in ('/', '\\', '..', ':', '\0')):
        raise ValueError("invalid name")
    return name


def _prompt_set_path(name, base):
    safe = _safe_prompt_set_name(name)
    os.makedirs(base, exist_ok=True)
    return _safe_resolve_path(base, "", f"{safe}.json")


@PromptServer.instance.routes.get("/minimax_h3_one/prompt_sets")
async def mmh3_list_prompt_sets(request):
    out = []
    base = _prompt_sets_dir(request)
    try:
        os.makedirs(base, exist_ok=True)
        for fn in sorted(os.listdir(base)):
            if not fn.endswith(".json"):
                continue
            try:
                with open(os.path.join(base, fn), "r", encoding="utf-8") as f:
                    d = json.load(f)
                out.append({
                    "name": d.get("name") or fn[:-5],
                    "count": len(d.get("prompts") or []),
                    "clipFrames": d.get("clipFrames"),
                    "saved": d.get("saved"),
                })
            except Exception:
                continue
    except Exception:
        pass
    out.sort(key=lambda x: x.get("saved") or 0, reverse=True)
    return web.json_response({"sets": out})


@PromptServer.instance.routes.get("/minimax_h3_one/prompt_sets/get")
async def mmh3_get_prompt_set(request):
    name = request.query.get("name", "")
    try:
        path = _prompt_set_path(name, _prompt_sets_dir(request))
    except ValueError:
        return web.json_response({"error": "invalid name"}, status=400)
    if not os.path.isfile(path):
        return web.json_response({"error": "not found"}, status=404)
    with open(path, "r", encoding="utf-8") as f:
        return web.json_response(json.load(f))


@PromptServer.instance.routes.post("/minimax_h3_one/prompt_sets/save")
async def mmh3_save_prompt_set(request):
    try:
        data = await request.json()
        name = data.get("name", "")
        path = _prompt_set_path(name, _prompt_sets_dir(request))
        # A prompt set stores the reference assets too: restoring the words without the
        # pictures reproduces nothing in Reference mode. The client sends these; the
        # payload used to whitelist them away, which is why they never reached disk.
        payload = {
            "v": 2,
            "name": name.strip(),
            "saved": int(time.time() * 1000),
            "clipFrames": data.get("clipFrames"),
            "promptHeader": data.get("promptHeader", ""),
            "promptFooter": data.get("promptFooter", ""),
            # the Korean view of the common pair (the KO / EN button)
            "promptHeaderKo": data.get("promptHeaderKo", ""),
            "promptFooterKo": data.get("promptFooterKo", ""),
            "prompts": data.get("prompts") or [],
            "generationMode": data.get("generationMode", ""),
            "refTypes": data.get("refTypes") or {},
            "refImages": data.get("refImages") or [],
            "refImagesMp": data.get("refImagesMp") or [],
            "firstFrameImage": data.get("firstFrameImage", ""),
            "lastFrameImage": data.get("lastFrameImage", ""),
            "refVideos": data.get("refVideos") or [],
            "refAudios": data.get("refAudios") or [],
        }
        _atomic_write_json(path, payload, ensure_ascii=False, indent=2)
        return web.json_response({"ok": True})
    except ValueError:
        return web.json_response({"ok": False, "error": "invalid name"}, status=400)
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


@PromptServer.instance.routes.post("/minimax_h3_one/prompt_sets/delete")
async def mmh3_delete_prompt_set(request):
    try:
        data = await request.json()
        path = _prompt_set_path(data.get("name", ""), _prompt_sets_dir(request))
        if os.path.isfile(path):
            os.remove(path)
        return web.json_response({"ok": True})
    except ValueError:
        return web.json_response({"ok": False, "error": "invalid name"}, status=400)
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


_TJ_SHARED_IMG_EXTS = (".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif")
_TJ_SHARED_VIDEO_EXTS = (".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v")


def _tj_shared_scan_files(base, subfolder, exts):
    """Files directly inside `base/subfolder` matching `exts` — NOT recursive, newest
    first. Shared by every input_gallery*/output_gallery* route below (image and video
    variants alike) - same scan, different root/extension set. A real folder browser,
    not a "everything under this branch" dump: the picker's own 2-level folder dropdown
    already lists every subfolder (and sub-subfolder) as its own selectable entry, so
    picking one shows exactly what's in that one folder - go one level deeper by picking
    the deeper entry instead.
    """
    try:
        start = _safe_resolve_path(base, subfolder, "") if subfolder else base
    except (ValueError, NameError):
        start = base
    rows = []
    if not os.path.isdir(start):
        return rows
    try:
        names = os.listdir(start)
    except Exception:
        return rows
    for name in names:
        if not name.lower().endswith(exts):
            continue
        p = os.path.join(start, name)
        if not os.path.isfile(p):
            continue
        rows.append({
            "filename": name, "subfolder": subfolder or "",
            "mtime": os.path.getmtime(p),
        })
    return rows


def _tj_shared_scan_images(base, subfolder=""):
    return _tj_shared_scan_files(base, subfolder, _TJ_SHARED_IMG_EXTS)


def _tj_shared_scan_videos(base, subfolder=""):
    return _tj_shared_scan_files(base, subfolder, _TJ_SHARED_VIDEO_EXTS)


def _tj_shared_folder_tree(base, max_depth=2):
    """Folder names under `base`, nested up to `max_depth` levels, for the picker's folder
    navigation dropdown - alphabetical, each entry {"name", "path", "children"}.
    """
    def walk(dir_path, depth):
        out = []
        try:
            entries = sorted(e for e in os.listdir(dir_path) if os.path.isdir(os.path.join(dir_path, e)))
        except Exception:
            return out
        for name in entries:
            if name.startswith(".") or name == "metadata":
                continue
            full = os.path.join(dir_path, name)
            rel = os.path.relpath(full, base).replace("\\", "/")
            children = walk(full, depth - 1) if depth > 1 else []
            out.append({"name": name, "path": rel, "children": children})
        return out
    return walk(base, max_depth)


@PromptServer.instance.routes.get("/tj_shared/input_gallery")
async def tj_shared_input_gallery(request):
    """Images already sitting in ComfyUI's input folder (optionally scoped to a
    subfolder), newest first.

    The cross-tool picker otherwise only offers the five image tools' *output* galleries,
    which means a picture the user put in input/ themselves — or one a previous pick
    already copied there — cannot be reached without going through a file dialog again.
    """
    try:
        offset = int(request.query.get("offset", 0))
        limit  = min(200, int(request.query.get("limit", 48)))
    except Exception:
        offset, limit = 0, 48
    subfolder = request.query.get("subfolder", "") or ""
    base = folder_paths.get_input_directory()
    try:
        rows = _tj_shared_scan_images(base, subfolder)
    except Exception as e:
        return web.json_response({"images": [], "total": 0, "error": str(e)})
    rows.sort(key=lambda r: r["mtime"], reverse=True)
    return web.json_response({"images": rows[offset:offset + limit], "total": len(rows)})


@PromptServer.instance.routes.get("/tj_shared/output_gallery")
async def tj_shared_output_gallery(request):
    """Every image under ComfyUI's output folder (optionally scoped to a subfolder),
    newest first.

    Same idea as /tj_shared/input_gallery's INPUT tab, but for OUTPUT — a picture made by
    a tool with no gallery tab of its own here (or saved somewhere the five per-tool tabs
    don't cover) is still reachable without a file dialog. Recursive, since every tool's
    own output lives under its own subfolder of output/.
    """
    try:
        offset = int(request.query.get("offset", 0))
        limit  = min(200, int(request.query.get("limit", 48)))
    except Exception:
        offset, limit = 0, 48
    subfolder = request.query.get("subfolder", "") or ""
    base = _get_output_dir()
    try:
        rows = _tj_shared_scan_images(base, subfolder)
    except Exception as e:
        return web.json_response({"images": [], "total": 0, "error": str(e)})
    rows.sort(key=lambda r: r["mtime"], reverse=True)
    return web.json_response({"images": rows[offset:offset + limit], "total": len(rows)})


# Video counterparts of input_gallery/output_gallery above — ITDA STUDIO's own "Video
# (Gallery)" import picker (web/shared/ui_video_gallery_picker.js) needs Input/Output
# filtered to VIDEO files, same subfolder-navigation concept as the image picker,
# ported over rather than reimplemented. User: "갤러리에서 불러오기에는 Input / Ouput /
# 미니맥스 h3 / ITDA Studio 이렇게 4개가 있어야 됨... 이미지 갤러리에서 불러오기와
# 같는 원리, 이미지가 아닌 영상만 보이게 필터 그리고 서브 폴더 이동 계념도 그대로 이식."
@PromptServer.instance.routes.get("/tj_shared/input_gallery_video")
async def tj_shared_input_gallery_video(request):
    try:
        offset = int(request.query.get("offset", 0))
        limit  = min(200, int(request.query.get("limit", 48)))
    except Exception:
        offset, limit = 0, 48
    subfolder = request.query.get("subfolder", "") or ""
    base = folder_paths.get_input_directory()
    try:
        rows = _tj_shared_scan_videos(base, subfolder)
    except Exception as e:
        return web.json_response({"images": [], "total": 0, "error": str(e)})
    rows.sort(key=lambda r: r["mtime"], reverse=True)
    return web.json_response({"images": rows[offset:offset + limit], "total": len(rows)})


@PromptServer.instance.routes.get("/tj_shared/output_gallery_video")
async def tj_shared_output_gallery_video(request):
    try:
        offset = int(request.query.get("offset", 0))
        limit  = min(200, int(request.query.get("limit", 48)))
    except Exception:
        offset, limit = 0, 48
    subfolder = request.query.get("subfolder", "") or ""
    base = _get_output_dir()
    try:
        rows = _tj_shared_scan_videos(base, subfolder)
    except Exception as e:
        return web.json_response({"images": [], "total": 0, "error": str(e)})
    rows.sort(key=lambda r: r["mtime"], reverse=True)
    return web.json_response({"images": rows[offset:offset + limit], "total": len(rows)})


@PromptServer.instance.routes.get("/tj_shared/gallery_folders")
async def tj_shared_gallery_folders(request):
    """Folder tree (2 levels deep) under input/ or output/, for the picker's folder
    navigation dropdown - e.g. {"folders": [{"name":"Sheets","path":"Sheets",
    "children":[{"name":"CharactersImage","path":"Sheets/CharactersImage","children":[]}]}]}.
    """
    root = request.query.get("root", "output")
    base = folder_paths.get_input_directory() if root == "input" else _get_output_dir()
    try:
        folders = _tj_shared_folder_tree(base, max_depth=2)
    except Exception as e:
        return web.json_response({"folders": [], "error": str(e)})
    return web.json_response({"folders": folders})


def _tj_thumb_fresh(src, dst):
    return os.path.isfile(dst) and os.path.getmtime(dst) >= os.path.getmtime(src)


def _tj_ensure_thumb(src, dst):
    """Write a 384px webp of `src` to `dst` unless a fresh one is already there."""
    if _tj_thumb_fresh(src, dst):
        return False
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    tmp = f"{dst}.{threading.get_ident()}.tmp"
    with Image.open(src) as im:
        im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P", "PA") else "RGB")
        im.thumbnail((_TJ_THUMB_SIZE, _TJ_THUMB_SIZE))
        im.save(tmp, "WEBP", quality=75, method=4)
    os.replace(tmp, dst)
    return True


@PromptServer.instance.routes.get("/tj_shared/thumb")
async def tj_shared_thumb(request):
    """Gallery card thumbnail. Served from the stored one when it is fresh, otherwise made
    once here and stored. /view?preview=webp re-decodes the full PNG on every request and
    blocks the server while doing it, which made a 60-card page crawl through the tunnel.
    """
    q = request.query
    status, dst = await _tj_thumb_file(q.get("root"), q.get("subfolder", ""), q.get("filename", ""))
    if status:
        return web.Response(status=status)
    return web.FileResponse(dst, headers={"Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable"})


async def _tj_thumb_file(root, subfolder, filename):
    """(0, path of the stored thumbnail) after making it if needed, else (http status, None)."""
    root = "input" if root == "input" else "output"
    base = folder_paths.get_input_directory() if root == "input" else _get_output_dir()
    try:
        src = _safe_resolve_path(base, subfolder, filename)
    except ValueError:
        return 400, None
    if not filename.lower().endswith(_TJ_SHARED_IMG_EXTS):
        return 415, None
    if not os.path.isfile(src):
        return 404, None
    dst = _tj_thumb_path(src, root)
    try:
        await asyncio.get_running_loop().run_in_executor(_THUMB_POOL, _tj_ensure_thumb, src, dst)
    except OSError:
        return 415, None
    return 0, dst


@PromptServer.instance.routes.post("/tj_shared/thumbs")
async def tj_shared_thumbs(request):
    """Up to 100 thumbnails in one round trip, as webp data URIs in request order (null
    where one can't be made). Through a tunnel every request costs a full round trip, so
    sixty cards as sixty requests is the bottleneck, not their size.
    """
    items = ((await request.json()).get("items") or [])[:100]

    async def one(it):
        if not isinstance(it, dict):
            return None
        status, dst = await _tj_thumb_file(it.get("root"), it.get("subfolder", ""), it.get("filename", ""))
        if status:
            return None
        with open(dst, "rb") as f:
            return "data:image/webp;base64," + base64.b64encode(f.read()).decode("ascii")

    return web.json_response({"ok": True, "thumbs": await asyncio.gather(*(one(it) for it in items))})


_THUMB_JOB = {"running": False, "total": 0, "done": 0, "built": 0, "failed": 0}


@PromptServer.instance.routes.post("/tj_shared/build_thumbs")
async def tj_shared_build_thumbs(request):
    """Build the missing or stale thumbnails of one gallery scope, skipping the fresh ones.
    {root: "input"|"output", subfolder: "", recursive: false} -> {ok, total, built, skipped, failed}.
    """
    if _THUMB_JOB["running"]:
        return web.json_response({"ok": False, "error": "already running"}, status=409)
    data = await request.json()
    root = "input" if data.get("root") == "input" else "output"
    base = folder_paths.get_input_directory() if root == "input" else _get_output_dir()
    try:
        start = _safe_resolve_path(base, data.get("subfolder", "") or "")
    except ValueError:
        return web.json_response({"ok": False, "error": "invalid path"}, status=400)
    if not os.path.isdir(start):
        return web.json_response({"ok": False, "error": "folder not found"}, status=404)

    files = []
    for dirpath, dirnames, names in os.walk(start):
        files += [os.path.join(dirpath, n) for n in names if n.lower().endswith(_TJ_SHARED_IMG_EXTS)]
        if not data.get("recursive"):
            break
        dirnames[:] = [d for d in dirnames if d not in ("metadata", "_thumbs")]

    _THUMB_JOB.update(running=True, total=len(files), done=0, built=0, failed=0)
    loop = asyncio.get_running_loop()

    async def one(src):
        try:
            if await loop.run_in_executor(_THUMB_POOL, _tj_ensure_thumb, src, _tj_thumb_path(src, root)):
                _THUMB_JOB["built"] += 1
        except OSError:
            _THUMB_JOB["failed"] += 1
        _THUMB_JOB["done"] += 1

    try:
        await asyncio.gather(*(one(f) for f in files))
    finally:
        _THUMB_JOB["running"] = False
    built, failed = _THUMB_JOB["built"], _THUMB_JOB["failed"]
    return web.json_response({"ok": True, "total": len(files), "built": built,
                              "skipped": len(files) - built - failed, "failed": failed})


@PromptServer.instance.routes.get("/tj_shared/build_thumbs_status")
async def tj_shared_build_thumbs_status(request):
    return web.json_response(_THUMB_JOB)


# ── Gallery tools: cleanup / folder merge / trash (logic lives in gallery_tools.py) ─────────────
from . import gallery_tools as _GT

_GT_NODE_FOLDERS = {   # node key (favorites_<key>.json) -> its default output folder, resolved at call time
    "klein": "FK_SUBFOLDER", "zimage": "ZIT_SUBFOLDER", "krea2": "K2_SUBFOLDER", "qwen2511": "QE_SUBFOLDER",
    "qwen21": "Q21_SUBFOLDER", "sdxl_one": "SDXL_SUBFOLDER", "anima": "ANIMA_SUBFOLDER", "moss": "MOSS_SUBFOLDER", "ideogram46": "IG46_SUBFOLDER",
    "minimax_h3": "MMH3_SUBFOLDER", "ltx25": "LTX25_SUBFOLDER", "music": "MUSIC_SUBFOLDER",
    "upscale": "UP_SUBFOLDER",
}


def _gt_trash_root():
    return os.path.join(folder_paths.get_user_directory(), "tj_gallery_trash")   # outside output/: no gallery lists it


def _gt_node_root(node_key):
    name = _GT_NODE_FOLDERS.get(node_key)
    return globals().get(name) if name else None


def _gt_scope(data):
    """(node_key, folder, node_root). folder must be a real sub-folder of output/, never output/ itself."""
    node_key = data.get("node_key") or ""
    if node_key not in _GT_NODE_FOLDERS:
        raise ValueError("unknown gallery")
    root = _gt_node_root(node_key)
    folder = _GT.norm(data.get("folder") or root)
    if not folder:
        raise ValueError("folder required")
    _GT.safe_join(_get_output_dir(), folder)
    return node_key, folder, root


def _gt_inside(folder, root):
    return bool(root) and (folder == root or folder.startswith(root + "/"))


async def _gt_run(fn, *a, **kw):
    return await asyncio.get_running_loop().run_in_executor(None, lambda: fn(*a, **kw))


def _gt_sensitive_rekey(mapping):
    keys = _sensitive_load()
    new = set(keys)
    for old, nw in mapping.items():
        if old in new:
            new.discard(old)
            new.add(nw)
        elif "/" + old in new:
            new.discard("/" + old)
            new.add("/" + nw)
    if new != keys:
        _sensitive_save(new)


@PromptServer.instance.routes.post("/tj_shared/gallery_tools/scan")
async def tj_gt_scan(request):
    try:
        node_key, folder, root = _gt_scope(await request.json())
        favs = _load_favorites(node_key)
        rep = await _gt_run(_GT.scan, _get_output_dir(), folder, favs, root if _gt_inside(folder, root) else folder)
        return web.json_response({"ok": True, "report": rep})
    except ValueError as e:
        return web.json_response({"ok": False, "error": str(e)}, status=400)
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


@PromptServer.instance.routes.post("/tj_shared/gallery_tools/clean")
async def tj_gt_clean(request):
    try:
        data = await request.json()
        node_key, folder, root = _gt_scope(data)
        actions = {k: bool(v) for k, v in (data.get("actions") or {}).items()}
        res = await _gt_run(_GT.clean, _get_output_dir(), folder, _gt_trash_root(), actions,
                            favorites=_load_favorites(node_key), fav_root=root if _gt_inside(folder, root) else folder,
                            save_favorites=lambda s: _save_favorites(node_key, s), ffmpeg=_ffmpeg_exe(),
                            label=f"cleanup {folder}")
        return web.json_response({"ok": True, "result": res})
    except ValueError as e:
        return web.json_response({"ok": False, "error": str(e)}, status=400)
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


async def _gt_merge(request, dry_run):
    try:
        data = await request.json()
        node_key, dest, root = _gt_scope({**data, "folder": data.get("dest")})
        source = _GT.norm(data.get("source"))     # any folder of the output list (e.g. "minimax_h3" into "one_minimax_h3")
        out = _get_output_dir()
        refs = root if _gt_inside(dest, root) else dest
        plan = await _gt_run(_GT.merge, out, dest, source, _gt_trash_root(), refs_root=refs,
                             favorites=_load_favorites(node_key), save_favorites=lambda s: _save_favorites(node_key, s),
                             ffmpeg=_ffmpeg_exe(), dry_run=dry_run, on_moved=_gt_sensitive_rekey)
        return web.json_response({"ok": True, "plan": plan})
    except ValueError as e:
        return web.json_response({"ok": False, "error": str(e)}, status=400)
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


@PromptServer.instance.routes.post("/tj_shared/gallery_tools/merge_plan")
async def tj_gt_merge_plan(request):
    return await _gt_merge(request, True)


@PromptServer.instance.routes.post("/tj_shared/gallery_tools/merge")
async def tj_gt_merge_run(request):
    return await _gt_merge(request, False)


@PromptServer.instance.routes.get("/tj_shared/gallery_tools/folders")
async def tj_gt_folders(request):
    """Every folder of the output list (depth <= 3) with its media count (sub-folders included),
    for the merge picker: any of them can be merged into the gallery's current folder."""
    try:
        _gt_scope({"node_key": request.query.get("node_key"), "folder": request.query.get("folder")})
        out = os.path.realpath(_get_output_dir())
        # ?kind=image|video counts only that kind (a folder that mixes pictures, clips and extracted frames would
        # otherwise show one meaningless total); ?exclude=a,b leaves those folder names (and what is inside) out.
        kind = (request.query.get("kind") or "").lower()
        excl = {x for x in (request.query.get("exclude") or "").split(",") if x}
        kind_exts = {"image": _GT.IMG_EXTS, "video": _GT.VID_EXTS}.get(kind)

        def counts_as(name):
            return name.lower().endswith(kind_exts) if kind_exts else _GT.is_media(name)

        def walk():
            counts, order = {}, []
            for dp, dn, fn in os.walk(out):
                dn[:] = sorted(d for d in dn if d not in _GT.SKIP_DIRS)
                rel = os.path.relpath(dp, out).replace("\\", "/")
                if rel == ".":
                    continue
                parts = rel.split("/")
                n = 0 if any(x in excl for x in parts) else sum(1 for f in fn if counts_as(f))
                order.append(rel)
                for i in range(1, len(parts) + 1):          # a folder's count includes everything below it
                    k = "/".join(parts[:i])
                    counts[k] = counts.get(k, 0) + n
            return [{"path": p, "files": counts.get(p, 0)} for p in order if p.count("/") < 6]
        return web.json_response({"ok": True, "folders": await _gt_run(walk)})
    except ValueError as e:
        return web.json_response({"ok": False, "error": str(e)}, status=400)
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


@PromptServer.instance.routes.post("/tj_shared/gallery_tools/trash")
async def tj_gt_trash(request):
    try:
        data = await request.json()
        act, batch = data.get("action"), data.get("batch")
        root = _gt_trash_root()
        if batch and (os.sep in batch or "/" in batch or ".." in batch):
            raise ValueError("invalid batch")
        if act == "list":
            return web.json_response({"ok": True, "batches": _GT.trash_list(root)})
        if act == "restore" and batch:
            return web.json_response({"ok": True, "result": await _gt_run(_GT.trash_restore, root, _get_output_dir(), batch)})
        if act == "empty":
            return web.json_response({"ok": True, "removed": await _gt_run(_GT.trash_empty, root, batch or None)})
        raise ValueError("bad action")
    except ValueError as e:
        return web.json_response({"ok": False, "error": str(e)}, status=400)
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


# ── Gallery sub-folders: create / rename / delete / move picked files (gallery_tools.py) ────────────
def _gt_favs(data):
    """(favorites set | None, save fn | None) for the gallery's node key; none for INPUT / OUTPUT style tabs."""
    k = data.get("node_key") or ""
    if k in _GT_NODE_FOLDERS:
        return _load_favorites(k), (lambda s, _k=k: _save_favorites(_k, s))
    return None, None


async def _gt_dir_call(request, fn):
    try:
        data = await request.json()
        res = await _gt_run(fn, data)
        return web.json_response({"ok": True, **res})
    except ValueError as e:
        return web.json_response({"ok": False, "error": str(e)}, status=400)
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


@PromptServer.instance.routes.post("/tj_shared/gallery_tools/dir_make")
async def tj_gt_dir_make(request):
    return await _gt_dir_call(request, lambda d: {
        "folder": _GT.make_dir(_get_output_dir(), d.get("parent") or "", d.get("name") or "")})


@PromptServer.instance.routes.post("/tj_shared/gallery_tools/dir_rename")
async def tj_gt_dir_rename(request):
    def run(d):
        favs, save = _gt_favs(d)
        plan = _GT.rename_dir(_get_output_dir(), d.get("folder") or "", d.get("new_name") or "", _gt_trash_root(),
                              refs_root=d.get("refs_root") or None, favorites=favs, save_favorites=save,
                              ffmpeg=_ffmpeg_exe(), on_moved=_gt_sensitive_rekey)
        return {"folder": plan["folder"], "moved": len(plan["moves"])}
    return await _gt_dir_call(request, run)


@PromptServer.instance.routes.post("/tj_shared/gallery_tools/dir_delete")
async def tj_gt_dir_delete(request):
    def run(d):
        favs, save = _gt_favs(d)
        res = _GT.delete_dir(_get_output_dir(), d.get("folder") or "", d.get("mode") or "", _gt_trash_root(),
                             refs_root=d.get("refs_root") or None, favorites=favs, save_favorites=save,
                             ffmpeg=_ffmpeg_exe(), on_moved=_gt_sensitive_rekey)
        return {"deleted": res.get("deleted", 0), "moved": len(res.get("moves", [])), "batch": res.get("batch")}
    return await _gt_dir_call(request, run)


@PromptServer.instance.routes.post("/tj_shared/gallery_tools/move")
async def tj_gt_move(request):
    def run(d):
        favs, save = _gt_favs(d)
        files = []
        for f in d.get("files") or []:
            sub, name = _GT.norm(f.get("subfolder")), os.path.basename(str(f.get("filename") or ""))
            if name:
                files.append((sub + "/" if sub else "") + name)
        res = _GT.move_files(_get_output_dir(), files, d.get("dest") or "", refs_root=d.get("refs_root") or None,
                             favorites=favs, save_favorites=save, ffmpeg=_ffmpeg_exe(), on_moved=_gt_sensitive_rekey)
        return {"moved": res["moved"], "skipped": res["skipped"], "dest": res["dest"], "map": res["map"]}
    return await _gt_dir_call(request, run)


# The new cross-tool "OUTPUT folder" gallery tab isn't tied to one tool, so it needs its own
# copy_to_input rather than borrowing one of the per-tool ones above.
PromptServer.instance.routes.post("/tj_shared/copy_to_input")(_make_copy_to_input_handler("out"))


@PromptServer.instance.routes.post("/tj_shared/input_exists")
async def tj_shared_input_exists(request):
    """Which of these filenames are still in ComfyUI's input folder.

    A saved prompt set records the pictures and clips it was built with, but those live in
    input/ and can be cleaned up at any time. Checking them one HEAD request at a time
    would be a dozen round trips per load, so the whole list is asked about at once.
    """
    try:
        data = await request.json()
    except Exception:
        return web.json_response({"missing": [], "error": "bad request"}, status=400)
    names = data.get("names") or []
    if not isinstance(names, list):
        return web.json_response({"missing": [], "error": "names must be a list"}, status=400)
    base = folder_paths.get_input_directory()
    missing = []
    for n in names[:200]:
        if not isinstance(n, str) or not n:
            continue
        # Names come from saved state, so never trust them as a path.
        if os.path.basename(n) != n:
            missing.append(n)
            continue
        if not os.path.isfile(os.path.join(base, n)):
            missing.append(n)
    return web.json_response({"missing": missing})


# ── Sensitive media (눈가리기) — one shared hidden-thumbnail list ─────────────
# The gallery 👁 toggle blurs a thumbnail. The list of blurred items is stored here,
# server-side, so the node galleries and the web twin see the exact same set (the web
# used to keep its own copy in localStorage — now both read/write this route).
_SENSITIVE_PATH = os.path.join(NODE_DIR, "sensitive_media.json")


def _sensitive_load():
    try:
        with open(_SENSITIVE_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        return set(x for x in data if isinstance(x, str)) if isinstance(data, list) else set()
    except Exception:
        return set()


def _sensitive_save(keys):
    try:
        _atomic_write_json(_SENSITIVE_PATH, sorted(keys), ensure_ascii=False, indent=1)
    except Exception as e:
        print(f"[TJ_NODE_ONE] sensitive_media save error: {e}")


@PromptServer.instance.routes.get("/tj_shared/sensitive_media")
async def tj_shared_sensitive_get(request):
    return web.json_response({"ok": True, "items": sorted(_sensitive_load())})


@PromptServer.instance.routes.post("/tj_shared/sensitive_media")
async def tj_shared_sensitive_set(request):
    try:
        data = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "bad request"}, status=400)
    # {add:[...]} unions into the existing set (used once to seed the web's old
    # localStorage list without clobbering anything); {items:[...]} replaces the whole
    # set; {key, on} toggles one (merge-safe — re-read first so a concurrent client
    # can't clobber entries added elsewhere).
    if isinstance(data.get("add"), list):
        keys = _sensitive_load()
        keys |= set(x for x in data["add"] if isinstance(x, str) and x)
    elif isinstance(data.get("items"), list):
        keys = set(x for x in data["items"] if isinstance(x, str) and x)
    else:
        key = data.get("key")
        if not isinstance(key, str) or not key:
            return web.json_response({"ok": False, "error": "key required"}, status=400)
        keys = _sensitive_load()
        if data.get("on"):
            keys.add(key)
        else:
            keys.discard(key)
    _sensitive_save(keys)
    return web.json_response({"ok": True, "items": sorted(keys)})


def _scan_recavsr():
    """ReCaVSR's model files: the folder the pack registered, else the plain models/recavsr folder."""
    got = _scan("recavsr")
    if got != ["none"]:
        return got
    return _scan_path(os.path.join(folder_paths.models_dir, "recavsr"))


@PromptServer.instance.routes.get("/minimax_h3_one/models")
async def mmh3_get_models(request):
    def scan(key, ext=None):
        try:
            return _scan(key, extensions=ext)
        except Exception:
            return ["none"]
    # No dedicated gguf/unet_gguf folder key exists here — UnetLoaderGGUF reads .gguf
    # straight out of models/unet + models/diffusion_models, so scan those with the gguf
    # extension included rather than a separate (missing) folder key.
    gguf_list = []
    for k in ("gguf", "unet_gguf", "diffusion_models_gguf"):
        try:
            got = _scan(k, extensions=[".gguf"])
            if got and got != ["none"]:
                gguf_list = got
                break
        except Exception:
            pass
    diff = scan("diffusion_models", [".safetensors", ".gguf", ".ckpt", ".pt", ".sft"])
    all_unets = list(dict.fromkeys([m for m in diff + gguf_list if m != "none"])) or ["none"]
    return web.json_response({
        "diffusion_models": all_unets,
        "text_encoders":    scan("text_encoders"),
        "vaes":             scan("vae"),
        "loras":            scan("loras"),
        "upscale_models":   scan("upscale_models"),
        # ReCaVSR keeps its files in models/recavsr (registered by ComfyUI-ReCaVSR; the plain folder is the fallback when the pack is missing)
        "recavsr_models":   _scan_recavsr(),
        # ModelPreviewOverrideKJ's optional tiny_vae — a fast approx decoder for the live
        # preview only (not used for the real render). Folder is models/vae_approx/.
        "vae_approx":       scan("vae_approx", [".pth", ".safetensors"]),
        # LTX 2.5 Upscale mode
        "latent_upscale_models": scan("latent_upscale_models"),
        # LTX text encoder can be GGUF (loaded via TJ_LTX25ClipLoaderGGUF) or safetensors
        "text_encoders_all":     scan("text_encoders", [".safetensors", ".gguf", ".pt", ".sft"]),
        # H3 Face Refine — face_detectors is the only required one; the rest are optional
        # (fallback detector, SAM mask, identity CLIP Vision). See
        # SPEC_MINIMAX_H3_FACE_REFINE.md §2/§9-1 for why this doesn't need Impact Pack.
        # Same full list for both — the node itself doesn't split them (see
        # _detector_choices()'s doc-comment).
        "face_detectors":          _detector_choices(),
        "face_fallback_detectors": _detector_choices(),
        "sam_models":              scan("sams", [".pt", ".pth"]),
        "clip_vision":             scan("clip_vision"),
    })


# Third-party nodes the pipeline can use. The UI disables the matching feature when
# a pack is missing instead of failing the whole graph (see SPEC_MINIMAX_H3_RELAY §4-3).
MMH3_OPTIONAL_NODES = [
    "PathchSageAttentionKJ",
    "ModelPreviewOverrideKJ",
    "ModelPatchTorchSettings",
    "MiniMaxH3MemoryEfficientSageAttentionPatch",
    "ApplyMiniMaxH3FirstBlockCache",
    "ModelAttentionBackend",
    # H3-Optimizations (Zironic) — backend-preserving VRAM + optional sparse attention
    "H3MemoryOptimization",
    "H3SparseAttention",
    "H3SLAAttention",
    # Frees the text encoder right after conditioning is built, before sampling starts
    # (ships with TJ_NODE) — see SPEC_FREE_TEXT_ENCODER_VRAM_PORT.md
    "TJ_FreeTextEncoderVRAM",
    # designloves2/ComfyUI-sol-attn (mirror; original Saganaki22 repo was deleted)
    "MiniMaxH3ScheduledSolAttentionPatch",
    "MiniMaxH3FusedModulation",
    "MiniMaxH3TurboSampler",
    "MiniMaxH3TurboLoRA",
    "SolAttnPatch",
    "SpectrumApplyMiniMaxH3",
    "RTXVideoSuperResolution",
    # ships with TJ_NODE — NVIDIA VFX deblur, same-resolution sharpening
    "TJ_RTXDeblur",
    # ships with TJ_NODE (separate pack, different key from the deblur one above) — NVIDIA
    # VFX denoise, same-resolution. Used by the Postprocess mode's Denoise step (item B).
    "TJ_NODE_RTXDenoise",
    # ships with TJ_NODE — "RTX VSR (TJ)", used by Postprocess's Upscale step (item C.2)
    # instead of the third-party RTXVideoSuperResolution the main Upscale accordion/gallery
    # use, so the whole Postprocess chain depends on one pack (TJ_NODE) for all 3 RTX steps.
    "TJ_NODE_RTXVSR",
    # ships with TJ_NODE — "Skin Retouch (TJ)", Postprocess's item G. Pure-PyTorch,
    # non-generative (YCbCr skin-likelihood mask, no model/checkpoint) — ported from
    # VRGDG-SeedVR2-TensorRT-Studio's apply_skin_finishing()/apply_skin_microtexture().
    "TJ_SkinRetouch",
    # ships with TJ_NODE v2.39.0+ — "Motion Smooth (TJ)", Postprocess item H
    "TJ_MotionSmooth",
    # Image Generator (T2I/Ref2I) — 2nd-pass latent upscale between the cheap preview-res
    # first pass and the final-res decode.
    "MinimaxH3LatentUpscaler3D", "MinimaxH3LatentUpscalerNode2D",
    # Turbo menu: NVIDIA AnyFlow2 (custom_nodes/AnyFlow2)
    "AnyFlow2LoraLoader", "AnyFlow2Sigmas",
    "BlockSparseAttention",
    # 7+1 Upscaler B — designloves2/H3-Latent-Upscale-Tiled-TJ-
    "TJLatentUpscaleTiledMP",
    # Image Generator's "Use Fizgig Latent" option (shootthesound/ComfyUI-Fizgig-H3-Still)
    "FizgigH3StillLatent", "FizgigH3StillDecode",
    # Character Sheet's grid-assembly step (buildCharacterSheetGridGraph) — batches the
    # reference photo + 8 picked frames, lays them into a 3-column grid, caps the result
    # at a max dimension.
    "BatchImagesNode", "ImageGrid", "ImageScaleToMaxDimension",
    # FlashVSR VSR (lihaoyun6/ComfyUI-FlashVSR-Ultra-Fast, GPL-3.0) — tiled diffusion
    # video super-resolution, offered as a 4th Upscale option alongside RTX VSR
    "FlashVSRInitPipe", "FlashVSRNodeAdv",
    # ReCaVSR (PedroMarinhoDev/ComfyUI-ReCaVSR) and RelayVSR (ComfyUI core) — two more Upscale / Postprocess methods
    "MiniMaxH3ImageConditioning", "ConditioningZeroOut", "ResizeImageMaskNode",
    "ReCaVSRLoader", "ReCaVSRUpscale", "RelayVSRConditioning", "VSRDecode", "GetVideoComponents",
    # LTX 2.5 Upscale mode — GGUF text-encoder loader (ships with TJ_NODE); the LTXV*
    # nodes and LatentUpscaleModelLoader are ComfyUI core.
    "TJ_LTX25ClipLoaderGGUF",
    # gallery post-processing — upscale / frame interpolation / resize on a finished clip
    "UpscaleModelLoader",
    "ImageUpscaleWithModel",
    "RIFEInterpolation",
    # Video Resize (TJ) — ships with TJ_NODE; node-side port of the gallery's own
    # "↔ Resize" post-process tool (5 sizing modes: Long/Short side, Ratio, Mega Pixel, W×H)
    "TJ_VideoResize",
    # ComfyUI core (comfy_extras/nodes_glsl.py) — used by Postprocess's Add Grain step
    "GLSLShader",
    # ships with TJ_NODE v2.40.0+ — "Film Grain (TJ)" (fast torch grain, replaces the GLSLShader path)
    "TJ_FilmGrain",
    # ComfyUI core (comfy_extras/nodes_images.py) — alpha-channel split used by gallery
    # post-processing; web's MMH3_OPTIONAL_NODES already lists this correctly, this list
    # was just missing it (caused a false "1 optional node pack not installed" warning)
    "SplitImageWithAlpha",
    # video/audio save via VHS's nvenc_h264-mp4 format (real GPU encoding) — falls back
    # to core CreateVideo/SaveVideo (CPU) when not installed
    "VHS_VideoCombine",
    # reference video / audio inputs
    "VHS_LoadVideo",
    "LoadAudio",
    "TrimAudioDuration",
    # Audio Lock — pins the real soundtrack into the AV latent (ships with TJ_NODE)
    "TJ_H3_AudioLock",
    # Reference Asset Library nodes (ship with TJ_NODE) - a clip that uses library assets / a project
    "TJ_H3Reference", "TJ_H3ImageToVideo",
    # One-Take — latent-level continuation between clips (Continuity: One-Take).
    # Checkpoint save/load carries the sampled latent across the relay's per-clip
    # queue submissions, since ComfyUI keeps no tensor state between them.
    "TJ_H3_LatentContinuation", "TJ_H3_SaveLatentCheckpoint", "TJ_H3_LoadLatentCheckpoint",
    # Native Image -> Brief vision pipeline: batches images through the same
    # CLIPLoader(type=minimax) family MiniMax H3 already uses for text, so a vision
    # analysis pass costs no separate server or model file. TJ_MultiImageLoader ships
    # with TJ_NODE; TextGenerate and TJStudioOneTextOutput are this package's own.
    "TJ_MultiImageLoader", "TextGenerate", "TJStudioOneTextOutput",
    # H3 Face Refine (Carasibana/ComfyUI-H3-FaceRefine, MIT) — post-process pass that
    # tracks/crops a small face per frame, re-renders it through H3 as real img2img,
    # then stitches it back. See SPEC_MINIMAX_H3_FACE_REFINE.md. TJ_H3_AudioLock (above)
    # stands in for the pack's own MiniMaxH3NativeAudioLock — not installed, not needed.
    "H3FaceSelect", "H3FaceTrackCrop", "H3InjectVideoLatent", "H3PerFrameDenoise",
    "H3FaceTransformInfo",
    # ComfyUI-H3-FaceRefine-Plus (AnniCodex, MIT) — Face Refine's stitch-back stage
    "H3FaceStitchPlus", "H3FaceFlowLock", "H3FaceToneMatch",
    # optional — true face-shaped paste masks instead of a rectangle (needs Impact
    # Pack's SAMLoader for a SAM_MODEL; everything else in Face Refine works without it)
    "H3FaceMaskSAM", "SAMLoader",
    # TaoMate-RefVSR (Upscale / Postprocess) and CodecOPSD (Reference mode) - separate packs
    "TaoMateUpsamplerLoader", "TaoMateVSRPrepare", "TaoMateVSRConditioning", "TaoMateVSRSampling", "TaoMateVSRFinish",
    "MiniMaxH3LatentUpscaleWithModel", "CodecOPSDRef2VAEncode", "CodecOPSDLoRA",
    # ComfyUI-MiniMaxH3Mod (RefMod): reusable saved references injected into the conditioning
    "MiniMaxH3RefModsLoader", "MiniMaxH3RefModApply",
    # CrispVAE (dheeai/ComfyUI-H3-CrispVAE): the fast video decoder, used through our own TJH3VideoDecode
    "MiniMaxH3CrispVAELoader", "TJH3VideoDecode",
]
MMH3_CORE_NODES = [
    "MiniMaxH3ImageToVideo",
    "MiniMaxH3ReferenceToVideo",
    "MiniMaxH3SigmaShift",
    "SamplerCustomAdvanced",
    "CreateVideo",
    "SaveVideo",
]


@PromptServer.instance.routes.get("/minimax_h3_one/node_availability")
async def mmh3_node_availability(request):
    """Which pipeline nodes are registered on this install (never imports them)."""
    try:
        import nodes as comfy_nodes
        registered = comfy_nodes.NODE_CLASS_MAPPINGS
    except Exception:
        registered = {}
    avail = {n: (n in registered) for n in (MMH3_CORE_NODES + MMH3_OPTIONAL_NODES)}
    return web.json_response({
        "ok": True,
        "available": avail,
        "core_ok": all(avail.get(n, False) for n in MMH3_CORE_NODES),
        "missing_core": [n for n in MMH3_CORE_NODES if not avail.get(n, False)],
        "missing_optional": [n for n in MMH3_OPTIONAL_NODES if not avail.get(n, False)],
        # so the node can tell the user exactly what to run and where. The Manager
        # nightly/git install does not pull in dependency node packs — this script does.
        "install_dir": NODE_DIR,
        "install_script_win": "install_requirements.bat",
        "install_script_nix": "install_requirements.sh",
    })


def _ffmpeg_exe():
    """Prefer imageio-ffmpeg's bundled binary; fall back to one on PATH."""
    try:
        import imageio_ffmpeg
        exe = imageio_ffmpeg.get_ffmpeg_exe()
        if exe and os.path.isfile(exe):
            return exe
    except Exception:
        pass
    return shutil.which("ffmpeg")


def _ffprobe_exe():
    """ffprobe usually ships beside ffmpeg; imageio-ffmpeg only bundles the latter, so
    check next to whatever _ffmpeg_exe found before falling back to PATH."""
    ff = _ffmpeg_exe()
    if ff:
        guess = os.path.join(os.path.dirname(ff), "ffprobe.exe" if os.name == "nt" else "ffprobe")
        if os.path.isfile(guess):
            return guess
    return shutil.which("ffprobe")


@PromptServer.instance.routes.post("/minimax_h3_one/video_info")
async def mmh3_video_info(request):
    """fps / width / height / frame count for a video already on disk (input or output).

    Used to size gallery post-processing (upscale/interpolate) into memory-bounded chunks
    before the graph is built — VHS_LoadVideo materializes every requested frame as a
    float32 array up front, so a full stitched video (thousands of frames) loaded whole
    can exceed available RAM. nb_frames is sometimes absent from the container's stream
    tags (common for freshly muxed mp4s); duration * fps is the fallback.
    """
    data = await request.json()
    filename = data.get("filename", "")
    subfolder = data.get("subfolder", "") or ""
    file_type = data.get("type", "input")
    base = folder_paths.get_output_directory() if file_type == "output" else folder_paths.get_input_directory()
    try:
        path = _safe_resolve_path(base, subfolder, filename)
    except ValueError:
        return web.json_response({"ok": False, "error": "invalid path"}, status=400)
    if not os.path.isfile(path):
        return web.json_response({"ok": False, "error": "file not found"}, status=404)
    ffprobe = _ffprobe_exe()
    if not ffprobe:
        return web.json_response({"ok": False, "error": "ffprobe not found"}, status=500)
    cmd = [
        ffprobe, "-v", "error", "-select_streams", "v:0",
        "-show_entries", "stream=width,height,r_frame_rate,nb_frames,duration",
        "-of", "json", path,
    ]
    try:
        proc = await _subprocess_run(cmd, capture_output=True, text=True, timeout=30)
        info = json.loads(proc.stdout or "{}").get("streams", [{}])[0]
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)
    if not info:
        return web.json_response({"ok": False, "error": "ffprobe returned nothing"}, status=500)
    try:
        num, den = (info.get("r_frame_rate") or "24/1").split("/")
        fps = float(num) / float(den or 1)
    except Exception:
        fps = 24.0
    width = int(info.get("width") or 0)
    height = int(info.get("height") or 0)
    nb_frames = info.get("nb_frames")
    duration = info.get("duration")
    frames = 0
    if nb_frames and str(nb_frames).isdigit():
        frames = int(nb_frames)
    elif duration:
        try:
            frames = max(1, round(float(duration) * fps))
        except (TypeError, ValueError):
            frames = 0
    return web.json_response({"ok": True, "fps": fps, "width": width, "height": height, "frames": frames})


@PromptServer.instance.routes.post("/minimax_h3_one/clip_last_frame")
async def mmh3_clip_last_frame(request):
    """Extract a rendered clip's last frame into input/ so it can seed a continuation.

    Used by 'Continue generating the clip' (Prompt Edit) and gallery Extend. Prefers the
    per-clip _last PNG the render already saved next to the clip; falls back to pulling the
    final frame off the video with ffmpeg (covers stitched files and cleaned-up frames).
    """
    import uuid as _uuid
    data = await request.json()
    filename = data.get("filename", "")
    subfolder = data.get("subfolder", "") or ""
    output_dir = _get_output_dir()
    try:
        src = _safe_resolve_output_path(output_dir, subfolder, filename)
    except ValueError:
        return web.json_response({"ok": False, "error": "invalid path"}, status=400)
    if not os.path.isfile(src):
        return web.json_response({"ok": False, "error": "clip not found"}, status=404)

    dst_name = f"mmh3_seed_{_uuid.uuid4().hex[:8]}.png"
    dst = os.path.join(folder_paths.get_input_directory(), dst_name)

    stem = os.path.splitext(os.path.basename(src))[0].rstrip("_")
    tail = stem.rsplit("_", 1)
    if len(tail) == 2 and tail[1].isdigit() and len(tail[1]) == 5:
        stem = tail[0]                       # drop SaveVideo's trailing _NNNNN_ counter
    cand = sorted(glob.glob(os.path.join(os.path.dirname(src), "frames", f"{stem}_last*.png")))
    if cand:
        shutil.copy2(cand[-1], dst)
        return web.json_response({"ok": True, "filename": dst_name})

    ffmpeg = _ffmpeg_exe()
    if not ffmpeg:
        return web.json_response({"ok": False, "error": "no saved last frame and ffmpeg not found"}, status=500)
    try:
        proc = await _subprocess_run(
            [ffmpeg, "-y", "-sseof", "-1", "-i", src, "-update", "1", "-q:v", "2", dst],
            capture_output=True, text=True, timeout=60, stdin=subprocess.DEVNULL,
        )
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)
    if not os.path.isfile(dst):
        return web.json_response({"ok": False, "error": (proc.stderr or "ffmpeg produced no frame")[-300:]}, status=500)
    return web.json_response({"ok": True, "filename": dst_name})


async def _run_ffmpeg(cmd, timeout):
    """Run a long ffmpeg encode off the event loop. subprocess.run() inside an async handler froze every ComfyUI
    request until ffmpeg returned - up to the whole timeout when an encode hung (found on a One-Take stitch).
    No stdin either, so ffmpeg never waits for a key."""
    loop = asyncio.get_running_loop()
    return await loop.run_in_executor(None, lambda: subprocess.run(
        cmd[:1] + ["-nostdin"] + cmd[1:], capture_output=True, text=True, timeout=timeout, stdin=subprocess.DEVNULL))


_X264_IOS = ["-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p", "-profile:v", "high", "-level", "5.1"]


@PromptServer.instance.routes.post("/minimax_h3_one/splice")
async def mmh3_splice(request):
    """Put a refined range back into its source: source[:start] + clip + source[start+frames:], with the source's audio.
    Body: {source (input file), clip: {filename, subfolder}, start_frame, frames (0 = to the end), fps}"""
    try:
        data = await request.json()
        ffmpeg, ffprobe = _ffmpeg_exe(), _ffprobe_exe()
        clip = data.get("clip") or {}
        src = _safe_resolve_path(folder_paths.get_input_directory(), "", data.get("source") or "")
        part = _safe_resolve_output_path(_get_output_dir(), clip.get("subfolder", "") or "", clip.get("filename", "") or "")
        if not (ffmpeg and ffprobe and src and os.path.isfile(src) and part and os.path.isfile(part)):
            return web.json_response({"ok": False, "error": "ffmpeg or a video file is missing"}, status=400)
        fps = int(data.get("fps") or 24)
        start, frames = max(0, int(data.get("start_frame") or 0)), max(0, int(data.get("frames") or 0))
        info = json.loads((await _run_ffmpeg_probe([ffprobe, "-v", "error", "-show_streams", "-show_format", "-of", "json", src])))
        total = round(float(info["format"]["duration"]) * fps)
        tail = frames > 0 and start + frames < total
        if not start and not tail:
            return web.json_response({"ok": True, "skipped": True})
        chains, labels = [], []
        if start:
            chains.append(f"[0:v]fps={fps},trim=end_frame={start},setpts=PTS-STARTPTS,setsar=1[a]"); labels.append("[a]")
        chains.append(f"[1:v]fps={fps},setpts=PTS-STARTPTS,setsar=1[b]"); labels.append("[b]")
        if tail:
            chains.append(f"[0:v]fps={fps},trim=start_frame={start + frames},setpts=PTS-STARTPTS,setsar=1[c]"); labels.append("[c]")
        chains.append(f"{''.join(labels)}concat=n={len(labels)}:v=1:a=0[v]")
        audio = any(s.get("codec_type") == "audio" for s in info.get("streams", []))
        if audio:
            chains.append("[0:a]anull[au]")
        name = os.path.splitext(os.path.basename(part))[0] + "_full.mp4"
        cmd = [ffmpeg, "-y", "-i", src, "-i", part, "-filter_complex", ";".join(chains), "-map", "[v]"]
        cmd += (["-map", "[au]", "-c:a", "aac", "-b:a", "192k"] if audio else []) + _X264_IOS + [os.path.join(os.path.dirname(part), name)]
        proc = await _run_ffmpeg(cmd, 900)
        if proc.returncode != 0:
            return web.json_response({"ok": False, "error": (proc.stderr or "")[-400:]}, status=500)
        return web.json_response({"ok": True, "filename": name, "subfolder": clip.get("subfolder", "") or ""})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


async def _run_ffmpeg_probe(cmd):
    loop = asyncio.get_running_loop()
    return (await loop.run_in_executor(None, lambda: subprocess.run(cmd, capture_output=True, text=True, timeout=60, stdin=subprocess.DEVNULL))).stdout


@PromptServer.instance.routes.post("/minimax_h3_one/stitch")
async def mmh3_stitch(request):
    """Concatenate the per-clip video files into one file (stream copy, no re-encode).

    Body: {clips: [{filename, subfolder}], filename_prefix, trim_seconds (optional),
           overlap_seconds (optional)}

    overlap_seconds is for One-Take: consecutive clips share that many seconds at the
    boundary by design (the model was handed the previous clip's tail as its own head,
    see TJ_H3_LatentContinuation), so a plain concat would show that stretch twice. This
    trims the head of every clip except the first by that amount before concatenating.
    Frame-accurate trimming needs a re-encode either way (concat demuxer's inpoint/outpoint
    only cuts cleanly on a keyframe, which a freshly-generated clip has no guarantee of),
    so this path always re-encodes via filter_complex rather than stream copy.
    """
    try:
        data = await request.json()
        clips = data.get("clips") or []
        if not isinstance(clips, list) or not clips:
            return web.json_response({"ok": False, "error": "no clips supplied"}, status=400)

        ffmpeg = _ffmpeg_exe()
        if not ffmpeg:
            return web.json_response({"ok": False, "error": "ffmpeg not found (install imageio-ffmpeg)"}, status=500)

        out_dir = _get_output_dir()
        paths = []
        for c in clips:
            if not isinstance(c, dict):
                continue
            p = _safe_resolve_output_path(out_dir, c.get("subfolder", "") or "", c.get("filename", "") or "")
            if p and os.path.isfile(p):
                paths.append(p)
        if not paths:
            return web.json_response({"ok": False, "error": "none of the clip files were found"}, status=400)

        # override_audio: {filename, subfolder, type ("input"|"output"), start} — replace every
        # clip's own (generated) audio with a slice of a separate source file instead, e.g. the
        # Audio Lock track. type defaults to "input" since that's where LoadAudio reads from.
        override_audio_path = None
        override_audio_start = 0.0
        oa = data.get("override_audio")
        if isinstance(oa, dict) and oa.get("filename"):
            oa_base = folder_paths.get_output_directory() if oa.get("type") == "output" else folder_paths.get_input_directory()
            try:
                override_audio_path = _safe_resolve_path(oa_base, oa.get("subfolder", "") or "", oa.get("filename", "") or "")
            except ValueError:
                override_audio_path = None
            if override_audio_path and not os.path.isfile(override_audio_path):
                override_audio_path = None
            if override_audio_path:
                try:
                    override_audio_start = max(0.0, float(oa.get("start") or 0))
                except (TypeError, ValueError):
                    override_audio_start = 0.0

        prefix = (data.get("filename_prefix") or f"{MMH3_SUBFOLDER}/MMH3_full").replace("\\", "/")
        sub = os.path.dirname(prefix) or MMH3_SUBFOLDER
        stem = os.path.basename(prefix) or "MMH3_full"
        dest_dir = _safe_resolve_output_path(out_dir, sub, "")
        if not dest_dir:
            return web.json_response({"ok": False, "error": "invalid filename_prefix"}, status=400)
        os.makedirs(dest_dir, exist_ok=True)

        ts = time.strftime("%Y%m%d-%H%M%S")
        out_name = f"{stem}_{ts}.mp4"
        out_path = os.path.join(dest_dir, out_name)

        try:
            overlap = float(data.get("overlap_seconds") or 0)
        except (TypeError, ValueError):
            overlap = 0.0

        if overlap > 0 and len(paths) > 1:
            # When overriding audio, the per-clip audio never reaches the output, so the filter
            # graph skips it entirely (video-only concat) — some ffmpeg builds (imageio-ffmpeg's
            # bundled 7.1 included) crash outright when a -filter_complex output label is mixed
            # with a raw N:a:0 stream -map in the same command, so keeping the graph audio-free
            # avoids that combination rather than working around it.
            #
            # concat requires every input to share resolution + SAR. A continuation rendered
            # at a different size than the source (e.g. its meta was missing, so Extend fell
            # back to a default megapixel value) would otherwise produce a 0-byte file, so
            # every clip is scaled/padded to the first clip's frame here.
            ffprobe0 = _ffprobe_exe()
            base_w = base_h = 0
            base_rate = "24"
            if ffprobe0:
                try:
                    pr = await _subprocess_run(
                        [ffprobe0, "-v", "error", "-select_streams", "v:0",
                         "-show_entries", "stream=width,height,r_frame_rate", "-of", "csv=p=0:s=x", paths[0]],
                        capture_output=True, text=True, timeout=30)
                    w_h_r = (pr.stdout or "").strip().split("x")
                    base_w, base_h = int(w_h_r[0]), int(w_h_r[1])
                    base_rate = w_h_r[2]
                except Exception:
                    base_w = base_h = 0
            fit = (f"scale={base_w}:{base_h}:force_original_aspect_ratio=decrease,"
                   f"pad={base_w}:{base_h}:(ow-iw)/2:(oh-ih)/2,setsar=1,"
                   if base_w and base_h else "")
            filt = []
            labels = []
            for i, p in enumerate(paths):
                if i == 0:
                    filt.append(f"[{i}:v]{fit}setpts=PTS-STARTPTS[v{i}]")
                    if not override_audio_path:
                        filt.append(f"[{i}:a]asetpts=PTS-STARTPTS[a{i}]")
                else:
                    filt.append(f"[{i}:v]trim=start={overlap:.3f},{fit}setpts=PTS-STARTPTS[v{i}]")
                    if not override_audio_path:
                        filt.append(f"[{i}:a]atrim=start={overlap:.3f},asetpts=PTS-STARTPTS[a{i}]")
                labels.append(f"[v{i}]" if override_audio_path else f"[v{i}][a{i}]")
            if override_audio_path:
                filt.append(f"{''.join(labels)}concat=n={len(paths)}:v=1:a=0[outv]")
            else:
                filt.append(f"{''.join(labels)}concat=n={len(paths)}:v=1:a=1[outv][outa]")
            cmd = [ffmpeg, "-hide_banner", "-loglevel", "error", "-y"]
            for p in paths:
                cmd += ["-i", p]
            audio_input_idx = len(paths)
            if override_audio_path:
                cmd += ["-ss", f"{override_audio_start:.3f}", "-i", override_audio_path]
            cmd += ["-filter_complex", ";".join(filt), "-map", "[outv]"]
            if override_audio_path:
                cmd += ["-map", f"{audio_input_idx}:a:0", "-shortest"]
            else:
                cmd += ["-map", "[outa]"]
            # constant frame rate + a level iPhones decode: concat of trimmed clips otherwise ends up with odd
            # timestamps (24.08 fps) and x264 writes level 6.2, which iOS refuses to play
            cmd += ["-fps_mode", "cfr", "-r", base_rate, *_X264_IOS, "-c:a", "aac",
                    "-movflags", "+faststart", out_path]
            proc = await _run_ffmpeg(cmd, 900)
            if proc.returncode != 0 or not os.path.isfile(out_path):
                return web.json_response(
                    {"ok": False, "error": (proc.stderr or "ffmpeg failed")[:800]}, status=500)
            return web.json_response({
                "ok": True, "filename": out_name, "subfolder": sub,
                "path": out_path, "clip_count": len(paths),
            })

        # concat demuxer needs a list file; quote-escape per ffmpeg's rules
        list_path = os.path.join(dest_dir, f".concat_{ts}.txt")
        with open(list_path, "w", encoding="utf-8") as fh:
            for p in paths:
                fh.write("file '%s'\n" % p.replace("\\", "/").replace("'", "'\\''"))

        cmd = [ffmpeg, "-hide_banner", "-loglevel", "error", "-y",
               "-f", "concat", "-safe", "0", "-i", list_path]
        if override_audio_path:
            cmd += ["-ss", f"{override_audio_start:.3f}", "-i", override_audio_path]
        trim = data.get("trim_seconds")
        try:
            trim = float(trim) if trim is not None else None
        except (TypeError, ValueError):
            trim = None
        if override_audio_path:
            # swap in the separate audio source instead of each clip's own track; always
            # re-encode since we're remapping streams across inputs, not just stream-copying.
            cmd += ["-map", "0:v", "-map", "1:a:0", "-shortest", *_X264_IOS, "-c:a", "aac"]
            if trim and trim > 0:
                cmd += ["-t", f"{trim:.3f}"]
        elif trim and trim > 0:
            # re-encode when trimming so the cut lands on an exact timestamp
            cmd += ["-t", f"{trim:.3f}", *_X264_IOS, "-c:a", "aac"]
        else:
            cmd += ["-c", "copy"]
        # moov before mdat — desktop browsers seek back for it, iOS Safari refuses to
        # play the file over HTTP without it. faststart re-passes even with -c copy.
        cmd += ["-movflags", "+faststart", out_path]

        proc = await _run_ffmpeg(cmd, 600)
        try:
            os.remove(list_path)
        except OSError:
            pass

        if proc.returncode != 0 or not os.path.isfile(out_path):
            # stream copy fails on mismatched clip params — retry with a re-encode
            cmd_re = [ffmpeg, "-hide_banner", "-loglevel", "error", "-y",
                      "-f", "concat", "-safe", "0", "-i", list_path]
            with open(list_path, "w", encoding="utf-8") as fh:
                for p in paths:
                    fh.write("file '%s'\n" % p.replace("\\", "/").replace("'", "'\\''"))
            cmd_re += [*_X264_IOS, "-c:a", "aac"]
            if trim and trim > 0:
                cmd_re += ["-t", f"{trim:.3f}"]
            cmd_re += ["-movflags", "+faststart", out_path]
            proc = await _run_ffmpeg(cmd_re, 900)
            try:
                os.remove(list_path)
            except OSError:
                pass
            if proc.returncode != 0 or not os.path.isfile(out_path):
                return web.json_response(
                    {"ok": False, "error": (proc.stderr or "ffmpeg failed")[:800]}, status=500)

        return web.json_response({
            "ok": True, "filename": out_name, "subfolder": sub,
            "path": out_path, "clip_count": len(paths),
        })
    except subprocess.TimeoutExpired:
        return web.json_response({"ok": False, "error": "ffmpeg timed out"}, status=500)
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


# ── Ollama prompt enhance ─────────────────────────────────────────────────────
# Proxied server-side so the browser isn't blocked by CORS and the Ollama host stays
# configurable. Nothing here is imported at module scope, so a missing Ollama install
# just means the Enhance button reports "unreachable".


# Used when TJ_NODE isn't installed. The full brief-writing instruction lives in
# ComfyUI-TJ_NODE/nodes/llm/data/model_formats.json as "Minimax H3 (Video)".
MMH3_FALLBACK_SYSTEM_PROMPT = (
    "You are a prompt-enrichment engine for a generative video+audio model. "
    "Convert the user's request into ONE detailed production brief. Output only the brief.\n"
    "Rules: refer to media as <Picture 1>/<Video 1>/<Audio 1> in input order; [Shot 1] has no "
    "timestamp and every later shot starts with \"[Shot N] At MM:SS.mmm, the camera cuts to ...\"; "
    "spoken words go inside <d>[Language] exact words</d>; on-screen text is quoted exactly; "
    "the shots must add up to the target duration. End with short \"Ambient sound:\" and \"Music:\" lines."
)


def _mmh3_tj_node_dir():
    base = os.path.dirname(NODE_DIR)
    for folder in ("ComfyUI-TJ_NODE", "ComfyUI-TJ_NODE2", "TJ_NODE"):
        p = os.path.join(base, folder, "nodes", "llm", "data", "model_formats.json")
        if os.path.isfile(p):
            return p
    return None


@PromptServer.instance.routes.get("/minimax_h3_one/llm/system_prompt")
async def mmh3_llm_system_prompt(request):
    """The MiniMax H3 brief-writing instruction, reused from TJ_NODE when present."""
    wanted = (request.query.get("name") or "minimax").lower()
    path = _mmh3_tj_node_dir()
    if path:
        try:
            with open(path, "r", encoding="utf-8") as fh:
                formats = json.load(fh)
            for entry in formats if isinstance(formats, list) else []:
                if not isinstance(entry, dict):
                    continue
                if wanted in str(entry.get("name", "")).lower():
                    return web.json_response({
                        "ok": True, "source": "TJ_NODE",
                        "name": entry.get("name"),
                        "instruction": entry.get("instruction", ""),
                    })
        except Exception as e:
            print(f"[MMH3] system_prompt read failed: {e}")
    return web.json_response({
        "ok": True, "source": "builtin",
        "name": "Minimax H3 (Video)",
        "instruction": MMH3_FALLBACK_SYSTEM_PROMPT,
    })


# The Ollama proxy routes (llm/ollama_models, llm/enhance) were removed on 2026-08-31.
# Image -> Brief now runs natively inside ComfyUI; see analyzeImagesNative /
# writeBriefNative on the frontend and the TextGenerate graph they submit.

# Per-node record of the most recent clip/last-frame, read by TJ_H3_Output's get_output
# when the graph is run from ComfyUI's RUN button. (Was referenced but never defined.)
_mmh3_last: dict = {}


def _mmh3_drop_stale_last_frame(old, new):
    """Best-effort: delete the previous last-frame temp when it is being replaced."""
    try:
        if not isinstance(old, dict) or old.get("type") != "temp":
            return
        if old.get("filename") and old.get("filename") != (new or {}).get("filename"):
            p = _safe_resolve_path(folder_paths.get_temp_directory(),
                                   old.get("subfolder", "") or "", old["filename"])
            if os.path.isfile(p):
                os.remove(p)
    except Exception:
        pass


@PromptServer.instance.routes.post("/minimax_h3_one/set_last_image")
async def mmh3_set_last_image(request):
    data = await request.json()
    uid = str(data.get("unique_id", ""))
    if uid:
        rec = _mmh3_last.setdefault(uid, {})
        if "image" in data:
            nxt = data.get("image", {})
            _mmh3_drop_stale_last_frame(rec.get("image"), nxt)
            rec["image"] = nxt
        if "video_path" in data:
            rec["video_path"] = data.get("video_path", "")
    return web.json_response({"ok": True})


# ════════════════════════════════════════════════════════════════════════════════
# Route registration — anima_one
# ════════════════════════════════════════════════════════════════════════════════

PromptServer.instance.routes.get("/anima_one/gallery")(_make_gallery_handler(ANIMA_SUBFOLDER, "anima"))
PromptServer.instance.routes.post("/anima_one/save_meta")(_make_save_meta_handler("anima"))
PromptServer.instance.routes.post("/anima_one/update_meta")(_make_update_meta_handler("anima"))
PromptServer.instance.routes.get("/anima_one/meta")(_make_meta_get_handler())
PromptServer.instance.routes.post("/anima_one/open_folder")(_make_open_folder_handler())
PromptServer.instance.routes.post("/anima_one/delete")(_make_delete_handler("anima"))
PromptServer.instance.routes.post("/anima_one/copy_to_input")(_make_copy_to_input_handler("anima"))
PromptServer.instance.routes.get("/anima_one/lora_triggers")(_make_lora_triggers_handler())


@PromptServer.instance.routes.get("/anima_one/config")
async def anima_get_config(request):
    cfg = _load_config(ANIMA_CONFIG_PATH)
    return web.json_response({
        "selected_model":         cfg.get("selected_model",         "anima-base-v1.0.safetensors"),
        "selected_preview_model": cfg.get("selected_preview_model", "anima-preview3-base.safetensors"),
        "selected_text_encoder":  cfg.get("selected_text_encoder",  "qwen_3_06b_base.safetensors"),
        "selected_vae":           cfg.get("selected_vae",           "qwen_image_vae.safetensors"),
        "selected_turbo_lora":    cfg.get("selected_turbo_lora",    "anima-turbo-lora-v0.2.safetensors"),
        "save_subfolder":         cfg.get("save_subfolder")         or ANIMA_SUBFOLDER,
        "negative_prompt":        cfg.get("negative_prompt",        ""),
        "output_mode_visible":    cfg.get("output_mode_visible",    True),
    })


@PromptServer.instance.routes.post("/anima_one/config")
async def anima_save_config(request):
    try:
        patch = await request.json()
        if not isinstance(patch, dict):
            return web.json_response({"ok": False, "error": "invalid payload"}, status=400)
        cfg = _load_config(ANIMA_CONFIG_PATH)
        cfg.update(patch)
        _save_config(ANIMA_CONFIG_PATH, cfg)
        return web.json_response({"ok": True})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


@PromptServer.instance.routes.get("/anima_one/seedvr2_models")
async def anima_get_seedvr2_models(request):
    seedvr2_dir = os.path.join(folder_paths.models_dir, "SEEDVR2")
    models = _scan_path(seedvr2_dir)
    return web.json_response({"models": models})


@PromptServer.instance.routes.get("/anima_one/models")
async def anima_get_models(request):
    try:
        # graph_builder_anima.js now branches on .gguf same as every other tool here.
        diff = _scan("diffusion_models", [".safetensors", ".gguf", ".ckpt", ".pt", ".pth"])
    except Exception:
        diff = ["none"]
    try:
        te = _scan("text_encoders", [".safetensors", ".gguf", ".ckpt", ".pt", ".pth"])
    except Exception:
        te = ["none"]
    try:
        vaes = _scan("vae")
    except Exception:
        vaes = ["none"]
    loras = _scan("loras")
    return web.json_response({
        "diffusion_models": diff,
        "text_encoders":    te,
        "vaes":              vaes,
        "loras":             loras,
    })


_anima_last_images = _StampedDict()


@PromptServer.instance.routes.post("/anima_one/set_last_image")
async def anima_set_last_image(request):
    data = await request.json()
    uid = str(data.get("unique_id", ""))
    if uid:
        _anima_last_images[uid] = {**data.get("image", {}), "run": data.get("run") or {}}
    return web.json_response({"ok": True})


# ════════════════════════════════════════════════════════════════════════════════
# Route registration — moss_one
# ════════════════════════════════════════════════════════════════════════════════

PromptServer.instance.routes.get("/moss_one/gallery")(_make_gallery_handler(MOSS_SUBFOLDER, "moss"))
PromptServer.instance.routes.post("/moss_one/save_meta")(_make_save_meta_handler("moss"))
PromptServer.instance.routes.post("/moss_one/update_meta")(_make_update_meta_handler("moss"))
PromptServer.instance.routes.get("/moss_one/meta")(_make_meta_get_handler())
PromptServer.instance.routes.post("/moss_one/open_folder")(_make_open_folder_handler())
PromptServer.instance.routes.post("/moss_one/delete")(_make_delete_handler("moss"))
PromptServer.instance.routes.post("/moss_one/copy_to_input")(_make_copy_to_input_handler("moss"))
PromptServer.instance.routes.get("/moss_one/lora_triggers")(_make_lora_triggers_handler())


@PromptServer.instance.routes.get("/moss_one/config")
async def moss_get_config(request):
    cfg = _load_config(MOSS_CONFIG_PATH)
    return web.json_response({
        "selected_model":         cfg.get("selected_model",         ""),
        "selected_text_encoder":  cfg.get("selected_text_encoder",  ""),
        "selected_vae":           cfg.get("selected_vae",           "flux2-vae.safetensors"),
        "save_subfolder":         cfg.get("save_subfolder")         or MOSS_SUBFOLDER,
        "negative_prompt":        cfg.get("negative_prompt",        "nsfw, worst quality, bad anatomy, watermark, jpeg artifact"),
        "output_mode_visible":    cfg.get("output_mode_visible",    True),
    })


@PromptServer.instance.routes.post("/moss_one/config")
async def moss_save_config(request):
    try:
        patch = await request.json()
        if not isinstance(patch, dict):
            return web.json_response({"ok": False, "error": "invalid payload"}, status=400)
        cfg = _load_config(MOSS_CONFIG_PATH)
        cfg.update(patch)
        _save_config(MOSS_CONFIG_PATH, cfg)
        return web.json_response({"ok": True})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


@PromptServer.instance.routes.get("/moss_one/models")
async def moss_get_models(request):
    try:
        # graph_builder_moss.js branches on .gguf same as every other tool here.
        diff = _scan("diffusion_models", [".safetensors", ".gguf", ".ckpt", ".pt", ".pth"])
    except Exception:
        diff = ["none"]
    try:
        te = _scan("text_encoders", [".safetensors", ".gguf", ".ckpt", ".pt", ".pth"])
    except Exception:
        te = ["none"]
    try:
        vaes = _scan("vae")
    except Exception:
        vaes = ["none"]
    loras = _scan("loras")
    return web.json_response({
        "diffusion_models": diff,
        "text_encoders":    te,
        "vaes":              vaes,
        "loras":             loras,
    })


_moss_last_images = _StampedDict()


@PromptServer.instance.routes.post("/moss_one/set_last_image")
async def moss_set_last_image(request):
    data = await request.json()
    uid = str(data.get("unique_id", ""))
    if uid:
        _moss_last_images[uid] = {**data.get("image", {}), "run": data.get("run") or {}}
    return web.json_response({"ok": True})


# ════════════════════════════════════════════════════════════════════════════════
# Route registration — ideogram46_one
# ════════════════════════════════════════════════════════════════════════════════

PromptServer.instance.routes.get("/ideogram46_one/gallery")(_make_gallery_handler(IG46_SUBFOLDER, "ideogram46"))
PromptServer.instance.routes.post("/ideogram46_one/save_meta")(_make_save_meta_handler("ideogram46"))
PromptServer.instance.routes.post("/ideogram46_one/update_meta")(_make_update_meta_handler("ideogram46"))
PromptServer.instance.routes.get("/ideogram46_one/meta")(_make_meta_get_handler())
PromptServer.instance.routes.post("/ideogram46_one/open_folder")(_make_open_folder_handler())
PromptServer.instance.routes.post("/ideogram46_one/delete")(_make_delete_handler("ideogram46"))
PromptServer.instance.routes.post("/ideogram46_one/copy_to_input")(_make_copy_to_input_handler("ideogram46"))
PromptServer.instance.routes.get("/ideogram46_one/lora_triggers")(_make_lora_triggers_handler())


@PromptServer.instance.routes.get("/ideogram46_one/config")
async def ig46_get_config(request):
    cfg = _load_config(IG46_CONFIG_PATH)
    return web.json_response({
        "selected_model":        cfg.get("selected_model",        ""),
        "selected_text_encoder": cfg.get("selected_text_encoder", ""),
        "selected_vae":          cfg.get("selected_vae",          ""),
        "selected_magic_lora":   cfg.get("selected_magic_lora",   ""),
        "selected_turbo_lora":   cfg.get("selected_turbo_lora",   ""),
        "selected_turbo_lora_t2i": cfg.get("selected_turbo_lora_t2i", ""),
        "turbo_steps":           cfg.get("turbo_steps",           0),
        "turbo_steps_t2i":       cfg.get("turbo_steps_t2i",       0),
        "save_subfolder":        cfg.get("save_subfolder")        or IG46_SUBFOLDER,
        "output_mode_visible":   cfg.get("output_mode_visible",   True),
    })


@PromptServer.instance.routes.post("/ideogram46_one/config")
async def ig46_save_config(request):
    try:
        patch = await request.json()
        if not isinstance(patch, dict):
            return web.json_response({"ok": False, "error": "invalid payload"}, status=400)
        cfg = _load_config(IG46_CONFIG_PATH)
        cfg.update(patch)
        _save_config(IG46_CONFIG_PATH, cfg)
        return web.json_response({"ok": True})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


@PromptServer.instance.routes.get("/ideogram46_one/models")
async def ig46_get_models(request):
    try:
        diff = _scan("diffusion_models", [".safetensors", ".gguf", ".ckpt", ".pt", ".pth"])
    except Exception:
        diff = ["none"]
    try:
        te = _scan("text_encoders", [".safetensors", ".gguf", ".ckpt", ".pt", ".pth"])
    except Exception:
        te = ["none"]
    try:
        vaes = _scan("vae")
    except Exception:
        vaes = ["none"]
    loras = _scan("loras")
    return web.json_response({
        "diffusion_models": diff,
        "text_encoders":    te,
        "vaes":              vaes,
        "loras":             loras,
    })


_ig46_last_images = _StampedDict()


@PromptServer.instance.routes.post("/ideogram46_one/set_last_image")
async def ig46_set_last_image(request):
    data = await request.json()
    uid = str(data.get("unique_id", ""))
    if uid:
        _ig46_last_images[uid] = {**data.get("image", {}), "run": data.get("run") or {}}
    return web.json_response({"ok": True})


# ════════════════════════════════════════════════════════════════════════════════
# Route registration — shared prompt template pools
# ════════════════════════════════════════════════════════════════════════════════
# Decoupled from any single tool's own config file. Two pools split by prompt
# style — see SPEC_ZIMAGE_TEMPLATE_SHARING.md:
#   nl  (natural-language): Klein, Krea2, Z-Image, Qwen2511, Anima
#   tag (tag/weight syntax): SDXL
# On first read, the "nl" pool is seeded once from the union of the two legacy
# lists (config_klein.json + config_zimage.json's old, tool-local "t2i_templates")
# so nobody's existing custom templates are silently dropped by the switch.

def _seed_nl_pool_from_legacy():
    seen = set()
    merged = []
    for path in (FK_CONFIG_PATH, ZIT_CONFIG_PATH):
        cfg = _load_config(path)
        for t in cfg.get("t2i_templates", []) or []:
            key = (t.get("name", ""), t.get("prompt", ""))
            if key in seen:
                continue
            seen.add(key)
            merged.append(t)
    return merged


def _seed_prompt_pool(pool):
    """First content of a pool that has no file yet. Klein and Z-Image keep their own old
    tool-local lists, SDXL starts from the old tag pool, Qwen 2.1 takes over what is in the
    old shared pool now (only its own templates were saved there last), and the other nl
    tools get the original shared seed.
    """
    if pool == "klein":
        return _load_config(FK_CONFIG_PATH).get("t2i_templates", []) or []
    if pool == "zimage":
        return _load_config(ZIT_CONFIG_PATH).get("t2i_templates", []) or []
    if pool == "qwen21":
        return _load_config(PROMPT_TEMPLATE_POOLS["nl"]).get("templates", [])
    if pool == "sdxl":
        return _load_config(PROMPT_TEMPLATE_POOLS["tag"]).get("templates", [])
    if pool in ("nl", "krea2", "qwen2511", "anima", "moss"):
        return _seed_nl_pool_from_legacy()
    return []


@PromptServer.instance.routes.get("/shared/prompt_templates")
async def shared_get_prompt_templates(request):
    pool = request.query.get("pool", "nl")
    path = PROMPT_TEMPLATE_POOLS.get(pool)
    if not path:
        return web.json_response({"ok": False, "error": f"unknown pool '{pool}'"}, status=400)
    if not os.path.exists(path):
        _save_config(path, {"templates": _seed_prompt_pool(pool)})
    cfg = _load_config(path)
    return web.json_response({"templates": cfg.get("templates", [])})


@PromptServer.instance.routes.post("/shared/prompt_templates")
async def shared_save_prompt_templates(request):
    pool = request.query.get("pool", "nl")
    path = PROMPT_TEMPLATE_POOLS.get(pool)
    if not path:
        return web.json_response({"ok": False, "error": f"unknown pool '{pool}'"}, status=400)
    try:
        data = await request.json()
        templates = data.get("templates", [])
        if not isinstance(templates, list):
            return web.json_response({"ok": False, "error": "templates must be a list"}, status=400)
        _save_config(path, {**_load_config(path), "templates": templates})
        return web.json_response({"ok": True})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


# Per-mode tag presets (the categorized chips above "MY TEMPLATES") live in the same
# per-tool pool file under "categories": {mode: [{cat, items: [{label, prompt}]}]}.
# A mode with no entry has never been customised and shows the built-in defaults.

@PromptServer.instance.routes.get("/shared/prompt_categories")
async def shared_get_prompt_categories(request):
    path = PROMPT_TEMPLATE_POOLS.get(request.query.get("pool", "nl"))
    if not path:
        return web.json_response({"ok": False, "error": "unknown pool"}, status=400)
    return web.json_response({"categories": _load_config(path).get("categories", {})})


@PromptServer.instance.routes.post("/shared/prompt_categories")
async def shared_save_prompt_categories(request):
    path = PROMPT_TEMPLATE_POOLS.get(request.query.get("pool", "nl"))
    if not path:
        return web.json_response({"ok": False, "error": "unknown pool"}, status=400)
    data = await request.json()
    mode, cats = data.get("mode"), data.get("categories")
    if not isinstance(mode, str) or not (cats is None or isinstance(cats, list)):
        return web.json_response({"ok": False, "error": "mode and categories required"}, status=400)
    cfg = _load_config(path)
    categories = cfg.get("categories", {})
    if cats is None:
        categories.pop(mode, None)
    else:
        categories[mode] = cats
    _save_config(path, {**cfg, "categories": categories})
    return web.json_response({"ok": True})


# ════════════════════════════════════════════════════════════════════════════════
# Node classes
# ════════════════════════════════════════════════════════════════════════════════

def _run_outputs(info):
    """The positive prompt and the settings (as JSON) the last image was generated with, as the page reported them."""
    run = info.get("run") or {}
    return (str(run.get("positive_prompt", "")), json.dumps(run, ensure_ascii=False))


class Flux2KleinOneTJNode:
    DEPRECATED = True   # hidden from the node list: Image Studio ONE (TJ) hosts this model; old workflows still load
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {},
            "optional": {
                "prompt_override": ("STRING", {
                    "default": "",
                    "multiline": True,
                    "forceInput": True,
                    "tooltip": "External prompt override — replaces the node's own prompt. Takes the text of a PromptDBLoader (TJ) or any text node wired in.",
                }),
                "pipe": ("TJ_PROMPT_PIPE", {
                    "tooltip": "PromptDB pipe (TJ_NODE). At generation, fields present in the pipe override this node's settings; missing fields keep the node's own values. The node's UI is never changed.",
                }),
            },
            "hidden": {"unique_id": "UNIQUE_ID"},
        }
    RETURN_TYPES = ("IMAGE", "STRING", "STRING")
    RETURN_NAMES = ("image", "prompt", "settings")
    FUNCTION = "get_output_image"
    CATEGORY = " ✨ TJ_Node/Generator"
    OUTPUT_NODE = True

    def get_output_image(self, unique_id=None, prompt_override="", model_override="", clip_override="", vae_override="", **kwargs):
        uid = str(unique_id) if unique_id else ""
        info = _fk_last_images.get(uid, {})
        try:
            filename = info.get("filename")
            if filename:
                img_type = info.get("type", "output")
                subfolder = info.get("subfolder", "") or ""
                base = folder_paths.get_output_directory() if img_type == "output" else folder_paths.get_input_directory()
                path = _safe_resolve_path(base, subfolder, filename)
                img = Image.open(path).convert("RGB")
                arr = np.array(img).astype(np.float32) / 255.0
                return (torch.from_numpy(arr)[None,], *_run_outputs(info))
        except Exception as e:
            print(f"[FK] output slot error: {e}")
        return (torch.zeros((1, 64, 64, 3), dtype=torch.float32), *_run_outputs(info))

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        return float("nan")


class Krea2OneTJNode:
    DEPRECATED = True   # hidden from the node list: Image Studio ONE (TJ) hosts this model; old workflows still load
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {},
            "optional": {
                "prompt_override": ("STRING", {
                    "default": "",
                    "multiline": True,
                    "forceInput": True,
                    "tooltip": "External prompt override — replaces the node's own prompt. Takes the text of a PromptDBLoader (TJ) or any text node wired in.",
                }),
                "pipe": ("TJ_PROMPT_PIPE", {
                    "tooltip": "PromptDB pipe (TJ_NODE). At generation, fields present in the pipe override this node's settings; missing fields keep the node's own values. The node's UI is never changed.",
                }),
            },
            "hidden": {"unique_id": "UNIQUE_ID"},
        }
    RETURN_TYPES = ("IMAGE", "STRING", "STRING")
    RETURN_NAMES = ("image", "prompt", "settings")
    FUNCTION = "get_output_image"
    CATEGORY = " ✨ TJ_Node/Generator"
    OUTPUT_NODE = True

    def get_output_image(self, unique_id=None, prompt_override="", **kwargs):
        uid = str(unique_id) if unique_id else ""
        info = _k2_last_images.get(uid, {})
        try:
            filename = info.get("filename")
            if filename:
                img_type = info.get("type", "output")
                subfolder = info.get("subfolder", "") or ""
                base = folder_paths.get_output_directory() if img_type == "output" else folder_paths.get_input_directory()
                path = _safe_resolve_path(base, subfolder, filename)
                img = Image.open(path).convert("RGB")
                arr = np.array(img).astype(np.float32) / 255.0
                return (torch.from_numpy(arr)[None,], *_run_outputs(info))
        except Exception as e:
            print(f"[K2] output slot error: {e}")
        return (torch.zeros((1, 64, 64, 3), dtype=torch.float32), *_run_outputs(info))

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        return float("nan")


class ZImageTurboOneNode:
    DEPRECATED = True   # hidden from the node list: Image Studio ONE (TJ) hosts this model; old workflows still load
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {},
            "optional": {
                "prompt_override": ("STRING", {
                    "default": "",
                    "multiline": True,
                    "forceInput": True,
                    "tooltip": "External prompt override — replaces the node's own prompt. Takes the text of a PromptDBLoader (TJ) or any text node wired in.",
                }),
                "pipe": ("TJ_PROMPT_PIPE", {
                    "tooltip": "PromptDB pipe (TJ_NODE). At generation, fields present in the pipe override this node's settings; missing fields keep the node's own values. The node's UI is never changed.",
                }),
            },
            "hidden": {"unique_id": "UNIQUE_ID"},
        }
    RETURN_TYPES = ("IMAGE", "STRING", "STRING")
    RETURN_NAMES = ("image", "prompt", "settings")
    FUNCTION = "get_output_image"
    CATEGORY = " ✨ TJ_Node/Generator"
    OUTPUT_NODE = True

    def get_output_image(self, unique_id=None, prompt_override="", model_override="", clip_override="", vae_override="", **kwargs):
        uid = str(unique_id) if unique_id else ""
        info = _zit_last_images.get(uid, {})
        try:
            filename = info.get("filename")
            if filename:
                img_type = info.get("type", "output")
                subfolder = info.get("subfolder", "") or ""
                base = folder_paths.get_output_directory() if img_type == "output" else folder_paths.get_input_directory()
                path = _safe_resolve_path(base, subfolder, filename)
                img = Image.open(path).convert("RGB")
                arr = np.array(img).astype(np.float32) / 255.0
                return (torch.from_numpy(arr)[None,], *_run_outputs(info))
        except Exception as e:
            print(f"[ZIT] output slot error: {e}")
        return (torch.zeros((1, 64, 64, 3), dtype=torch.float32), *_run_outputs(info))

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        return float("nan")


class QwenImageEdit2511OneTJNode:
    DEPRECATED = True   # hidden from the node list: Image Studio ONE (TJ) hosts this model; old workflows still load
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {},
            "optional": {
                "prompt_override": ("STRING", {
                    "default": "",
                    "multiline": True,
                    "forceInput": True,
                    "tooltip": "External prompt override — replaces the node's own prompt. Takes the text of a PromptDBLoader (TJ) or any text node wired in.",
                }),
                "pipe": ("TJ_PROMPT_PIPE", {
                    "tooltip": "PromptDB pipe (TJ_NODE). At generation, fields present in the pipe override this node's settings; missing fields keep the node's own values. The node's UI is never changed.",
                }),
            },
            "hidden": {"unique_id": "UNIQUE_ID"},
        }
    RETURN_TYPES = ("IMAGE", "STRING", "STRING")
    RETURN_NAMES = ("image", "prompt", "settings")
    FUNCTION = "get_output_image"
    CATEGORY = " ✨ TJ_Node/Generator"
    OUTPUT_NODE = True

    def get_output_image(self, unique_id=None, prompt_override="", **kwargs):
        uid = str(unique_id) if unique_id else ""
        info = _qe_last_images.get(uid, {})
        try:
            filename = info.get("filename")
            if filename:
                img_type  = info.get("type", "output")
                subfolder = info.get("subfolder", "") or ""
                base = folder_paths.get_output_directory() if img_type == "output" else folder_paths.get_input_directory()
                path = _safe_resolve_path(base, subfolder, filename)
                img = Image.open(path).convert("RGB")
                arr = np.array(img).astype(np.float32) / 255.0
                return (torch.from_numpy(arr)[None,], *_run_outputs(info))
        except Exception as e:
            print(f"[QE2511] output slot error: {e}")
        return (torch.zeros((1, 64, 64, 3), dtype=torch.float32), *_run_outputs(info))

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        return float("nan")


class QwenImage21OneTJNode:
    DEPRECATED = True   # hidden from the node list: Image Studio ONE (TJ) hosts this model; old workflows still load
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {},
            "optional": {
                "prompt_override": ("STRING", {
                    "default": "",
                    "multiline": True,
                    "forceInput": True,
                    "tooltip": "External prompt override — replaces the node's own prompt. Takes the text of a PromptDBLoader (TJ) or any text node wired in.",
                }),
                "pipe": ("TJ_PROMPT_PIPE", {
                    "tooltip": "PromptDB pipe (TJ_NODE). At generation, fields present in the pipe override this node's settings; missing fields keep the node's own values. The node's UI is never changed.",
                }),
            },
            "hidden": {"unique_id": "UNIQUE_ID"},
        }
    RETURN_TYPES = ("IMAGE", "STRING", "STRING")
    RETURN_NAMES = ("image", "prompt", "settings")
    FUNCTION = "get_output_image"
    CATEGORY = " ✨ TJ_Node/Generator"
    OUTPUT_NODE = True

    def get_output_image(self, unique_id=None, prompt_override="", **kwargs):
        uid = str(unique_id) if unique_id else ""
        info = _q21_last_images.get(uid, {})
        try:
            filename = info.get("filename")
            if filename:
                img_type  = info.get("type", "output")
                subfolder = info.get("subfolder", "") or ""
                base = folder_paths.get_output_directory() if img_type == "output" else folder_paths.get_input_directory()
                path = _safe_resolve_path(base, subfolder, filename)
                img = Image.open(path).convert("RGB")
                arr = np.array(img).astype(np.float32) / 255.0
                return (torch.from_numpy(arr)[None,], *_run_outputs(info))
        except Exception as e:
            print(f"[Q21] output slot error: {e}")
        return (torch.zeros((1, 64, 64, 3), dtype=torch.float32), *_run_outputs(info))

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        return float("nan")


class SDXLOneTJNode:
    DEPRECATED = True   # hidden from the node list: Image Studio ONE (TJ) hosts this model; old workflows still load
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {},
            "optional": {
                "prompt_override": ("STRING", {
                    "default": "",
                    "multiline": True,
                    "forceInput": True,
                    "tooltip": "External prompt override — replaces the node's own prompt. Takes the text of a PromptDBLoader (TJ) or any text node wired in.",
                }),
                "pipe": ("TJ_PROMPT_PIPE", {
                    "tooltip": "PromptDB pipe (TJ_NODE). At generation, fields present in the pipe override this node's settings; missing fields keep the node's own values. The node's UI is never changed.",
                }),
            },
            "hidden": {"unique_id": "UNIQUE_ID"},
        }
    RETURN_TYPES = ("IMAGE", "STRING", "STRING")
    RETURN_NAMES = ("image", "prompt", "settings")
    FUNCTION = "get_output_image"
    CATEGORY = " ✨ TJ_Node/Generator"
    OUTPUT_NODE = True

    def get_output_image(self, unique_id=None, prompt_override="", **kwargs):
        uid = str(unique_id) if unique_id else ""
        info = _sdxl_last_images.get(uid, {})
        try:
            filename = info.get("filename")
            if filename:
                img_type  = info.get("type", "output")
                subfolder = info.get("subfolder", "") or ""
                base = folder_paths.get_output_directory() if img_type == "output" else folder_paths.get_input_directory()
                path = _safe_resolve_path(base, subfolder, filename)
                img = Image.open(path).convert("RGB")
                arr = np.array(img).astype(np.float32) / 255.0
                return (torch.from_numpy(arr)[None,], *_run_outputs(info))
        except Exception as e:
            print(f"[SDXL ONE] output slot error: {e}")
        return (torch.zeros((1, 64, 64, 3), dtype=torch.float32), *_run_outputs(info))

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        return float("nan")


class MiniMaxH3OneTJNode:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {},
            "optional": {
                "prompt_override": ("STRING", {
                    "default": "",
                    "multiline": True,
                    "forceInput": True,
                    "tooltip": "External prompt override — prepended before the internal prompt.",
                }),
                "pipe": ("TJ_PROMPT_PIPE", {
                    "tooltip": "PromptDB pipe (TJ_NODE). At generation, fields present in the pipe override this node's settings; missing fields keep the node's own values. The node's UI is never changed.",
                }),
            },
            "hidden": {"unique_id": "UNIQUE_ID"},
        }
    RETURN_TYPES = ("IMAGE", "STRING")
    RETURN_NAMES = ("last_frame", "video_path")
    FUNCTION = "get_output"
    CATEGORY = " ✨ TJ_Node/Generator"
    OUTPUT_NODE = True

    def get_output(self, unique_id=None, prompt_override="", **kwargs):
        uid = str(unique_id) if unique_id else ""
        rec = _mmh3_last.get(uid, {})
        video_path = rec.get("video_path", "") or ""
        info = rec.get("image", {}) or {}
        try:
            filename = info.get("filename")
            if filename:
                img_type = info.get("type", "output")
                subfolder = info.get("subfolder", "") or ""
                base = folder_paths.get_output_directory() if img_type == "output" else folder_paths.get_input_directory()
                path = _safe_resolve_path(base, subfolder, filename)
                img = Image.open(path).convert("RGB")
                arr = np.array(img).astype(np.float32) / 255.0
                return (torch.from_numpy(arr)[None,], video_path)
        except Exception as e:
            print(f"[MMH3] output slot error: {e}")
        return (torch.zeros((1, 64, 64, 3), dtype=torch.float32), video_path)

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        return float("nan")


class TJStudioOneTextOutput:
    """Bare STRING -> UI passthrough.

    The native Image->Brief pipeline (MiniMax H3 ONE STUDIO) submits a small side graph
    ending in TextGenerate, whose STRING output otherwise has nowhere to go — nothing in
    that graph consumes it, and TextGenerate itself doesn't emit a UI result. Wiring it
    through this node makes it terminal and gives it a `ui.text` payload, so the same
    `executed` websocket event / queuePrompt() machinery the video graph already uses
    picks it up: the frontend just reads byNode[thisNodeId].text[0].
    """
    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {"text": ("STRING", {"forceInput": True})}}
    RETURN_TYPES = ()
    FUNCTION = "run"
    OUTPUT_NODE = True
    CATEGORY = " ✨ TJ_Node/Generator"

    def run(self, text):
        return {"ui": {"text": [text]}}


class AnimaOneTJNode:
    DEPRECATED = True   # hidden from the node list: Image Studio ONE (TJ) hosts this model; old workflows still load
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {},
            "optional": {
                "prompt_override": ("STRING", {
                    "default": "",
                    "multiline": True,
                    "forceInput": True,
                    "tooltip": "External prompt override — replaces the node's own prompt. Takes the text of a PromptDBLoader (TJ) or any text node wired in.",
                }),
                "pipe": ("TJ_PROMPT_PIPE", {
                    "tooltip": "PromptDB pipe (TJ_NODE). At generation, fields present in the pipe override this node's settings; missing fields keep the node's own values. The node's UI is never changed.",
                }),
            },
            "hidden": {"unique_id": "UNIQUE_ID"},
        }
    RETURN_TYPES = ("IMAGE", "STRING", "STRING")
    RETURN_NAMES = ("image", "prompt", "settings")
    FUNCTION = "get_output_image"
    CATEGORY = " ✨ TJ_Node/Generator"
    OUTPUT_NODE = True

    def get_output_image(self, unique_id=None, prompt_override="", **kwargs):
        uid = str(unique_id) if unique_id else ""
        info = _anima_last_images.get(uid, {})
        try:
            filename = info.get("filename")
            if filename:
                img_type = info.get("type", "output")
                subfolder = info.get("subfolder", "") or ""
                base = folder_paths.get_output_directory() if img_type == "output" else folder_paths.get_input_directory()
                path = _safe_resolve_path(base, subfolder, filename)
                img = Image.open(path).convert("RGB")
                arr = np.array(img).astype(np.float32) / 255.0
                return (torch.from_numpy(arr)[None,], *_run_outputs(info))
        except Exception as e:
            print(f"[Anima] output slot error: {e}")
        return (torch.zeros((1, 64, 64, 3), dtype=torch.float32), *_run_outputs(info))

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        return float("nan")


class MossImageOneTJNode:
    DEPRECATED = True   # hidden from the node list: Image Studio ONE (TJ) hosts this model; old workflows still load
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {},
            "optional": {
                "prompt_override": ("STRING", {
                    "default": "",
                    "multiline": True,
                    "forceInput": True,
                    "tooltip": "External prompt override — replaces the node's own prompt. Takes the text of a PromptDBLoader (TJ) or any text node wired in.",
                }),
                "pipe": ("TJ_PROMPT_PIPE", {
                    "tooltip": "PromptDB pipe (TJ_NODE). At generation, fields present in the pipe override this node's settings; missing fields keep the node's own values. The node's UI is never changed.",
                }),
            },
            "hidden": {"unique_id": "UNIQUE_ID"},
        }
    RETURN_TYPES = ("IMAGE", "STRING", "STRING")
    RETURN_NAMES = ("image", "prompt", "settings")
    FUNCTION = "get_output_image"
    CATEGORY = " ✨ TJ_Node/Generator"
    OUTPUT_NODE = True

    def get_output_image(self, unique_id=None, prompt_override="", **kwargs):
        uid = str(unique_id) if unique_id else ""
        info = _moss_last_images.get(uid, {})
        try:
            filename = info.get("filename")
            if filename:
                img_type = info.get("type", "output")
                subfolder = info.get("subfolder", "") or ""
                base = folder_paths.get_output_directory() if img_type == "output" else folder_paths.get_input_directory()
                path = _safe_resolve_path(base, subfolder, filename)
                img = Image.open(path).convert("RGB")
                arr = np.array(img).astype(np.float32) / 255.0
                return (torch.from_numpy(arr)[None,], *_run_outputs(info))
        except Exception as e:
            print(f"[Moss] output slot error: {e}")
        return (torch.zeros((1, 64, 64, 3), dtype=torch.float32), *_run_outputs(info))

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        return float("nan")


class Ideogram46OneTJNode:
    DEPRECATED = True   # hidden from the node list: Image Studio ONE (TJ) hosts this model; old workflows still load
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {},
            "optional": {
                "prompt_override": ("STRING", {
                    "default": "",
                    "multiline": True,
                    "forceInput": True,
                    "tooltip": "External prompt override — replaces the node's own prompt. Takes the text of a PromptDBLoader (TJ) or any text node wired in.",
                }),
                "pipe": ("TJ_PROMPT_PIPE", {
                    "tooltip": "PromptDB pipe (TJ_NODE). At generation, fields present in the pipe override this node's settings; missing fields keep the node's own values. The node's UI is never changed.",
                }),
            },
            "hidden": {"unique_id": "UNIQUE_ID"},
        }
    RETURN_TYPES = ("IMAGE", "STRING", "STRING")
    RETURN_NAMES = ("image", "prompt", "settings")
    FUNCTION = "get_output_image"
    CATEGORY = " ✨ TJ_Node/Generator"
    OUTPUT_NODE = True

    def get_output_image(self, unique_id=None, prompt_override="", **kwargs):
        uid = str(unique_id) if unique_id else ""
        info = _ig46_last_images.get(uid, {})
        try:
            filename = info.get("filename")
            if filename:
                img_type = info.get("type", "output")
                subfolder = info.get("subfolder", "") or ""
                base = folder_paths.get_output_directory() if img_type == "output" else folder_paths.get_input_directory()
                path = _safe_resolve_path(base, subfolder, filename)
                img = Image.open(path).convert("RGB")
                arr = np.array(img).astype(np.float32) / 255.0
                return (torch.from_numpy(arr)[None,], *_run_outputs(info))
        except Exception as e:
            print(f"[Ideogram46] output slot error: {e}")
        return (torch.zeros((1, 64, 64, 3), dtype=torch.float32), *_run_outputs(info))

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        return float("nan")


class TJH3VideoDecode:
    """VAE Decode for MiniMax H3 video with CrispVAE (dheeai/ComfyUI-H3-CrispVAE, a separate pack) when it can be used.

    CrispVAE is a distilled decoder, 2.3-2.5x faster than the H3 video VAE. The connected VAE (the one picked as Video
    VAE) decodes instead whenever CrispVAE cannot: pack or file missing, clip too big for the VRAM, or an error.
    """
    DEPRECATED = True   # hidden from the node list: only the H3 studio's graphs use it

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {
            "samples": ("LATENT",),
            "vae": ("VAE",),
            "decoder": ("STRING", {"default": "", "tooltip": "empty = CrispVAE if it is installed, 'official' = the connected VAE, or a CrispVAE file in models/vae"}),
        }}
    RETURN_TYPES = ("IMAGE",)
    FUNCTION = "run"
    CATEGORY = " ✨ TJ_Node/Image"

    @staticmethod
    def _file(decoder):
        """The CrispVAE file to decode with, or "" for the connected VAE."""
        import nodes as comfy_nodes
        if decoder == "official" or "MiniMaxH3CrispVAELoader" not in comfy_nodes.NODE_CLASS_MAPPINGS:
            return ""
        files = [f for f in folder_paths.get_filename_list("vae") if "crispvae" in f.lower() and f.lower().endswith(".safetensors")]
        if decoder in files:
            return decoder
        # a picked file that is gone falls back like "automatic" does; INT8 first (half the size, same picture)
        return min(files, key=lambda f: ("int8" not in f.lower(), f), default="")

    @classmethod
    def IS_CHANGED(cls, samples=None, vae=None, decoder=""):
        return cls._file(decoder)   # decode again when the file was added or removed since the cached run

    def run(self, samples, vae, decoder=""):
        import comfy.model_management as mm
        import nodes as comfy_nodes
        name, latent = self._file(decoder), samples["samples"]
        if name:
            crisp = None
            try:
                video = latent.unbind()[0] if getattr(latent, "is_nested", False) else latent
                frames, rows = video.shape[2], video.shape[3] * video.shape[4]
                # the whole clip is decoded at once: token stream + the larger of the two stages, BF16, plus the weights
                stage = max(2048 * 28 * (5 * rows + 5), 684 * 256 * rows)
                need = (2048 * frames * rows + stage) * 2 * 1.1 + os.path.getsize(folder_paths.get_full_path("vae", name))
                room = mm.get_total_memory(mm.get_torch_device()) - 3 * 1024 ** 3
                if need > room:
                    print("[TJ H3] CrispVAE needs about %.1f GB for this clip, decoding with the Video VAE" % (need / 1024 ** 3))
                else:
                    started = time.time()
                    crisp = comfy_nodes.NODE_CLASS_MAPPINGS["MiniMaxH3CrispVAELoader"]().load(name)[0]
                    images = crisp.decode(latent)
                    print("[TJ H3] decoded with CrispVAE (%s) in %.1f s" % (name, time.time() - started))
                    return (images.reshape(-1, *images.shape[-3:]),)
            except Exception as e:   # Stop is a BaseException and goes through
                print("[TJ H3] CrispVAE failed (%s), decoding with the Video VAE" % e)
            del crisp
            mm.soft_empty_cache()
        return comfy_nodes.VAEDecode().decode(vae, samples)


class TJ_RTXDeblur:
    """NVIDIA VFX deblur — sharpen soft or motion-blurred footage, resolution unchanged.

    The SDK exposes deblur as a quality level of the same VideoSuperRes filter the RTX
    upscale node uses, not as a separate effect: levels 12-15 are DEBLUR_LOW..ULTRA, and
    NVIDIA documents them as "same-resolution processing" — so output width/height are set
    to the input's and never derived from a scale factor.

    This lives here rather than as a patch to comfyui_nvidia_rtx_nodes because that pack is
    a git checkout: editing it in place would leave the tree dirty, and update_all_nodes.bat
    skips dirty repos, silently freezing that pack at its current version forever.
    """
    _LEVELS = ("LOW", "MEDIUM", "HIGH", "ULTRA")

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {
            "images": ("IMAGE",),
            "strength": (list(cls._LEVELS), {
                "default": "MEDIUM",
                "tooltip": "Deblur intensity. Resolution is never changed — this sharpens, "
                           "it does not upscale.",
            }),
        }}
    RETURN_TYPES = ("IMAGE",)
    RETURN_NAMES = ("images",)
    FUNCTION = "run"
    CATEGORY = " ✨ TJ_Node/Image"

    def run(self, images, strength="MEDIUM"):
        try:
            import nvvfx
        except Exception as e:
            raise RuntimeError(
                "RTX Deblur initialization failed. Please verify that the NVIDIA VFX SDK "
                "and required runtime libraries are installed correctly. (%s)" % e
            )

        quality = getattr(nvvfx.effects.QualityLevel, "DEBLUR_%s" % strength, None)
        if quality is None:
            raise RuntimeError(
                "RTX Deblur: this NVIDIA VFX SDK build has no DEBLUR_%s level. "
                "SDK reports version %s." % (strength, nvvfx.get_sdk_version())
            )

        b, h, w, c = images.shape
        # Batching mirrors the RTX upscale node's own pixel budget so a long clip does not
        # try to stage every frame on the GPU at once.
        batch_size = max(1, (1024 * 1024 * 16) // max(1, w * h))

        out = torch.empty_like(images)
        with nvvfx.VideoSuperRes(quality) as sr:
            sr.output_width = w      # deblur is same-resolution by definition
            sr.output_height = h
            sr.load()
            for i in range(0, b, batch_size):
                chunk = images[i:i + batch_size].cuda().permute(0, 3, 1, 2).float().contiguous()
                for j in range(chunk.shape[0]):
                    dl = sr.run(chunk[j]).image
                    out[i + j:i + j + 1] = torch.from_dlpack(dl).movedim(0, -1).unsqueeze(0)
        return (out,)


# ================================================================================
# MusicMaker ONE STUDIO (TJ) -- 3rd family axis: music. One node, two engines
# (MiniMax Music 3 / Ace-Step 1.5). See SPEC_MUSICMAKER.md
# ================================================================================

MUSIC_SUBFOLDER       = "one_music"
MUSIC_CONFIG_PATH     = os.path.join(NODE_DIR, "config_music.json")
MUSIC_LYRICS_SETS_DIR = os.path.join(NODE_DIR, "music_lyrics_sets")
MUSIC_STYLE_SETS_DIR  = os.path.join(NODE_DIR, "music_style_sets")
MUSIC_LLM_PROMPT_DIR  = os.path.join(NODE_DIR, "web", "music", "llm_prompts")
MUSIC_AUDIO_EXT       = (".flac", ".mp3", ".wav", ".opus", ".m4a", ".ogg")

# Core nodes, per engine. All ship with ComfyUI 0.34.x / installed audio packs.
MUSIC_CORE_NODES = [
    "UNETLoader", "VAELoader", "VAEDecodeAudio", "SaveAudioAdvanced",
    # engine: minimax
    "CLIPLoader", "MiniMaxMusic3TextEncode", "EmptyMiniMaxMusic3LatentAudio",
    "ConditioningZeroOut", "KSampler",
    # engine: acestep
    "DualCLIPLoader", "TextEncodeAceStepAudio1.5", "EmptyAceStep1.5LatentAudio",
    "ModelSamplingAuraFlow", "KSamplerSelect", "BasicScheduler", "SamplerCustom", "CLIPTextEncode",
]
MUSIC_OPTIONAL_NODES = [
    "VAEDecodeAudioTiled",         # low-VRAM tiled decode (minimax)
    "LoraLoaderModelOnly",         # LoRA slots (both engines)
    "TJ_MultiImageLoader", "TextGenerate",   # LLM (ComfyUI-TJ_NODE)
    # engine: yue2 (B-1) — CheckpointLoaderSimple/LoadAudio/ConditioningZeroOut/KSampler
    # are already core ComfyUI nodes covered by other tools' requirements
    "YuE2GenerateMusic", "YuE2GenerateABC", "EmptyYuE2LatentAudio",
    "SheetSage2AudioToABC", "AudioEncoderLoader",
]


def _music_playlist(request):
    output_dir = _get_output_dir()
    try:
        offset = max(0, int(request.query.get("offset", 0)))
    except Exception:
        offset = 0
    try:
        limit = min(max(1, int(request.query.get("limit", 30))), 300)
    except Exception:
        limit = 30
    fav_only = request.query.get("favonly", "0") == "1"
    sort = request.query.get("sort", "newest")
    sub = (request.query.get("subfolder", "").strip()
           or _load_config(MUSIC_CONFIG_PATH).get("save_subfolder")
           or MUSIC_SUBFOLDER)
    try:
        base = _safe_resolve_output_path(output_dir, sub)
    except ValueError:
        return web.json_response({"tracks": [], "total": 0, "offset": offset, "limit": limit}, status=400)
    fav_names = _load_favorites("music")
    files = []
    if os.path.isdir(base):
        for ext in MUSIC_AUDIO_EXT:
            files += glob.glob(os.path.join(base, "**", "*" + ext), recursive=True)
    files = sorted(set(files))
    if sort == "title":
        files.sort(key=lambda f: os.path.basename(f).lower())
    else:
        files.sort(key=os.path.getmtime, reverse=(sort != "oldest"))
    rows = []
    for f in files:
        fname = os.path.basename(f)
        rel = os.path.relpath(os.path.dirname(f), output_dir)
        sub = "" if rel == "." else rel.replace(os.sep, "/")
        if fav_only and fname not in fav_names:
            continue
        meta = _read_json_meta(f) or {}
        rows.append({
            "filename": fname, "subfolder": sub, "mtime": os.path.getmtime(f),
            "has_meta": os.path.exists(_meta_path(f)), "favorite": fname in fav_names,
            "title": meta.get("title") or os.path.splitext(fname)[0],
            "seconds": meta.get("seconds"), "instrumental": bool(meta.get("instrumental")),
            "cover": meta.get("coverImage") or "", "engine": meta.get("engine") or "",
            "badge": meta.get("_badge") or "",
            "caption": meta.get("caption") or meta.get("captionBrief") or "",
        })
    return web.json_response({"tracks": rows[offset:offset + limit], "total": len(rows), "offset": offset, "limit": limit})


async def _music_delete(request):
    try:
        data = await request.json()
        names = data.get("filenames")
        if not names:
            one = data.get("filename")
            names = [one] if one else []
        sub = data.get("subfolder", "") or MUSIC_SUBFOLDER
        output_dir = _get_output_dir()
        removed = 0
        for fname in names:
            try:
                vpath = _safe_resolve_output_path(output_dir, sub, fname)
            except ValueError:
                continue
            for p in _gallery_set_paths(vpath):
                if os.path.isfile(p):
                    # On Windows a track the browser was just playing stays open for a moment
                    # after the player lets go of it, so wait that out instead of failing.
                    for attempt in range(10):
                        try:
                            os.remove(p)
                            break
                        except PermissionError:
                            if attempt == 9:
                                raise
                            await asyncio.sleep(0.3)
                    if p == vpath:
                        removed += 1
            _favorites_remove("music", fname)
        return web.json_response({"ok": True, "removed": removed})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


def _music_tag_file(vpath, meta):
    """Embed title/artist/comment/lyrics/cover art directly into the saved track (in
    place, via ffmpeg -c copy — no re-encode). Called right after generation and again
    whenever title/lyrics/cover change, so the file on disk always carries its own tags
    and /music_one/download can just serve it as-is."""
    ffmpeg = _ffmpeg_exe()
    if not ffmpeg:
        return False
    ext = os.path.splitext(vpath)[1].lower().lstrip(".")
    title = (meta.get("title") or "").strip()
    caption = (meta.get("caption") or meta.get("captionBrief") or "").strip()
    lyrics = (meta.get("lyrics") or "").strip()
    engine = {"acestep": "Ace-Step 1.5", "yue2": "YuE2", "minimax": "MiniMax Music 3"}.get(meta.get("engine"), "")

    cover = ""
    if meta.get("coverImage"):
        out_dir = _get_output_dir()
        track_sub = os.path.relpath(os.path.dirname(vpath), out_dir)   # covers live beside the track, whatever save folder is set
        try:
            c = _safe_resolve_output_path(out_dir, os.path.join(track_sub, "covers"), meta["coverImage"])
            if os.path.isfile(c):
                cover = c
        except ValueError:
            pass
    embed_cover = cover and ext in ("mp3", "flac")   # ogg/opus cover-art muxing is unreliable in ffmpeg

    tmp = vpath + ".tagtmp." + ext
    cmd = [ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", vpath]
    if embed_cover:
        cmd += ["-i", cover]
    cmd += ["-map", "0:a", "-c:a", "copy"]
    if embed_cover:
        cmd += ["-map", "1:v", "-c:v", "mjpeg", "-disposition:v", "attached_pic",
                "-metadata:s:v", "title=Album cover", "-metadata:s:v", "comment=Cover (front)"]
    if ext == "mp3":
        cmd += ["-id3v2_version", "3"]
    cmd += ["-metadata", f"title={title}",
            "-metadata", "artist=AI ONE STUDIO",
            "-metadata", "album=MusicMaker",
            "-metadata", f"comment={caption}"]
    if engine:
        cmd += ["-metadata", f"encoded_by={engine}"]
    if lyrics:
        cmd += ["-metadata", f"lyrics={lyrics}"]
    if meta.get("seed") is not None:
        cmd += ["-metadata", f"MMM_SEED={meta.get('seed')}"]
    cmd += [tmp]
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
        if proc.returncode != 0 or not os.path.isfile(tmp):
            print(f"[TJ_NODE_ONE/music] tag embed failed: {(proc.stderr or '')[-300:]}")
            return False
        os.replace(tmp, vpath)
        return True
    except Exception as e:
        print(f"[TJ_NODE_ONE/music] tag embed error: {e}")
        return False
    finally:
        if os.path.isfile(tmp):
            try:
                os.remove(tmp)
            except OSError:
                pass


async def _music_save_meta(request):
    data = await request.json()
    filename = data.get("filename", "")
    subfolder = data.get("subfolder", "") or MUSIC_SUBFOLDER
    meta = data.get("meta", {})
    if not filename:
        return web.json_response({"ok": False, "error": "no filename"})
    output_dir = _get_output_dir()
    try:
        vpath = _safe_resolve_output_path(output_dir, subfolder, filename)
    except ValueError:
        return web.json_response({"ok": False, "error": "invalid path"}, status=400)
    if not os.path.exists(vpath):
        return web.json_response({"ok": False, "error": f"not found: {vpath}"})
    ok = _write_json_meta(vpath, meta)
    _music_tag_file(vpath, meta)
    return web.json_response({"ok": ok, "filename": filename})


async def _music_update_meta(request):
    data = await request.json()
    filename = data.get("filename", "")
    subfolder = data.get("subfolder", "") or MUSIC_SUBFOLDER
    patch = data.get("patch", {})
    if not filename or not isinstance(patch, dict):
        return web.json_response({"ok": False, "error": "bad request"})
    output_dir = _get_output_dir()
    try:
        vpath = _safe_resolve_output_path(output_dir, subfolder, filename)
    except ValueError:
        return web.json_response({"ok": False, "error": "invalid path"}, status=400)
    if not os.path.exists(vpath):
        return web.json_response({"ok": False, "error": "file not found"})
    # a track with no sidecar yet: seed a recognised key, or _read_json_meta would reject a file holding only the patch
    existing = _read_json_meta(vpath) or {"v": 1}
    existing.update(patch)
    ok = _write_json_meta(vpath, existing)
    if "favorite" in patch:
        if patch["favorite"] is True:
            _favorites_add("music", filename)
        else:
            _favorites_remove("music", filename)
    if any(k in patch for k in ("title", "lyrics", "caption", "captionBrief", "coverImage")):
        _music_tag_file(vpath, existing)
    return web.json_response({"ok": ok})


async def _music_download(request):
    """Serve the track file as-is — tags are already embedded at generation/edit time
    by _music_tag_file, so no transcode happens here."""
    fname = request.query.get("filename", "")
    sub = request.query.get("subfolder", "") or MUSIC_SUBFOLDER
    output_dir = _get_output_dir()
    try:
        src = _safe_resolve_output_path(output_dir, sub, fname)
    except ValueError:
        return web.Response(status=400, text="bad filename")
    if not os.path.isfile(src):
        return web.Response(status=404, text="not found")

    meta = _read_json_meta(src) or {}
    title = (meta.get("title") or os.path.splitext(os.path.basename(fname))[0]).strip()
    ext = os.path.splitext(fname)[1] or ".flac"
    import re
    safe_title = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", title)[:120] or "track"

    return web.FileResponse(src, headers={
        "Content-Disposition": f'attachment; filename="{safe_title}{ext}"',
    })


PromptServer.instance.routes.get("/music_one/playlist")(_music_playlist)
PromptServer.instance.routes.get("/music_one/download")(_music_download)
PromptServer.instance.routes.get("/music_one/meta")(_make_meta_get_handler())
PromptServer.instance.routes.post("/music_one/save_meta")(_music_save_meta)
PromptServer.instance.routes.post("/music_one/update_meta")(_music_update_meta)
PromptServer.instance.routes.post("/music_one/open_folder")(_make_open_folder_handler())
PromptServer.instance.routes.post("/music_one/delete")(_music_delete)


def _music_env_path():
    return os.path.join(NODE_DIR, ".env")


def _env_read(name):
    """Read one KEY=value from this node's .env (quotes stripped)."""
    p = _music_env_path()
    try:
        if os.path.isfile(p):
            for line in open(p, "r", encoding="utf-8"):
                line = line.strip()
                if line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                if k.strip() == name:
                    return v.strip().strip('"').strip("'")
    except Exception:
        pass
    return ""


def _env_write(name, value):
    """Create / update one KEY=value line in this node's .env, leaving the rest intact."""
    p = _music_env_path()
    value = (value or "").strip()
    lines, found = [], False
    try:
        if os.path.isfile(p):
            lines = open(p, "r", encoding="utf-8").read().splitlines()
    except Exception:
        lines = []
    out = []
    for line in lines:
        if line.strip() and not line.strip().startswith("#") and "=" in line and line.split("=", 1)[0].strip() == name:
            out.append(f"{name}={value}")
            found = True
        else:
            out.append(line)
    if not found:
        out.append(f"{name}={value}")
    with open(p, "w", encoding="utf-8") as f:
        f.write("\n".join(out) + "\n")


def _write_openrouter_key(key):
    """Persist the key to this node's .env (OPENROUTER_API_KEY). Also mirror to the
    ComfyUI-Openrouter_node json so its own nodes keep working."""
    key = (key or "").strip()
    _env_write("OPENROUTER_API_KEY", key)
    try:
        p = os.path.join(os.path.dirname(NODE_DIR), "ComfyUI-Openrouter_node", "openrouter_api_key.json")
        if os.path.isdir(os.path.dirname(p)):
            with open(p, "w", encoding="utf-8") as f:
                json.dump({"api_key": key}, f)
    except Exception:
        pass


@PromptServer.instance.routes.get("/music_one/config")
async def music_get_config(request):
    cfg = _load_config(MUSIC_CONFIG_PATH)
    return web.json_response({
        "engine": cfg.get("engine", "acestep"),
        "dit":  cfg.get("dit",  ""),
        "clip": cfg.get("clip", ""),
        "dav":  cfg.get("dav",  ""),
        "ace_unet":  cfg.get("ace_unet",  ""),
        "ace_clip1": cfg.get("ace_clip1", ""),
        "ace_clip2": cfg.get("ace_clip2", ""),
        "ace_vae":   cfg.get("ace_vae",   ""),
        "ace_sampler_name": cfg.get("ace_sampler_name", "jkass_quality"),
        "ace_scheduler":    cfg.get("ace_scheduler", "sgm_uniform"),
        "ace_shift":        cfg.get("ace_shift", 3),
        "yue2_ckpt": cfg.get("yue2_ckpt", ""),
        "save_subfolder": cfg.get("save_subfolder") or MUSIC_SUBFOLDER,
        "steps":     cfg.get("steps", 30),
        "cfg":       cfg.get("cfg", 1.7),
        "cfg_scale": cfg.get("cfg_scale", 1.7),
        "top_k":     cfg.get("top_k", 50),
        "sampler":   cfg.get("sampler", "euler"),
        "scheduler": cfg.get("scheduler", "simple"),
        "format":    cfg.get("format", "flac"),
        "llm_backend": cfg.get("llm_backend") or _default_llm_backend(),
        "llm_model":   cfg.get("llm_model", ""),
        "llm_or_model": cfg.get("llm_or_model", ""),
        "llm_clip":    cfg.get("llm_clip", ""),
        "llm_clip_type": cfg.get("llm_clip_type", "qwen_image"),
        "llm_custom_base":  cfg.get("llm_custom_base",  ""),
        "llm_custom_model": cfg.get("llm_custom_model", ""),
        "llm_custom_ctx":   cfg.get("llm_custom_ctx",   0),
        # never return the key itself — just whether one is set + a masked hint
        # (first 2 + last 4 chars, rest asterisks) so the UI can show "a key exists"
        "openrouter_key_set": bool(_openrouter_api_key()),
        "openrouter_key_hint": _mask_secret(_openrouter_api_key()),
    })


def _mask_secret(s):
    s = (s or "").strip()
    if not s:
        return ""
    if len(s) <= 6:
        return "*" * len(s)
    return s[:2] + "*" * max(4, len(s) - 6) + s[-4:]


@PromptServer.instance.routes.post("/music_one/config")
async def music_save_config(request):
    """Batch save from the Settings 'Save All' — both engines' models + LLM + the
    OpenRouter key in one call."""
    try:
        patch = await request.json()
        if not isinstance(patch, dict):
            return web.json_response({"ok": False, "error": "invalid payload"}, status=400)
        patch = dict(patch)
        or_key = patch.pop("openrouter_key", None)
        if or_key is not None:
            _write_openrouter_key(or_key)
        cfg = _load_config(MUSIC_CONFIG_PATH)
        cfg.update(patch)
        _save_config(MUSIC_CONFIG_PATH, cfg)
        return web.json_response({"ok": True})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


@PromptServer.instance.routes.get("/music_one/models")
async def music_get_models(request):
    def _s(k):
        try:
            return _scan(k)
        except Exception:
            return ["none"]
    return web.json_response({
        "diffusion_models": _s("diffusion_models"),
        "text_encoders":    _s("text_encoders"),
        "vaes":             _s("vae"),
        "loras":            _s("loras"),
        "checkpoints":      _s("checkpoints"),
    })


@PromptServer.instance.routes.get("/music_one/node_availability")
async def music_node_availability(request):
    try:
        import nodes as comfy_nodes
        registered = comfy_nodes.NODE_CLASS_MAPPINGS
    except Exception:
        registered = {}
    avail = {n: (n in registered) for n in (MUSIC_CORE_NODES + MUSIC_OPTIONAL_NODES)}
    return web.json_response({
        "ok": True, "available": avail, "registered_count": len(registered),
        "missing_core": [n for n in MUSIC_CORE_NODES if not avail.get(n, False)],
        "missing_optional": [n for n in MUSIC_OPTIONAL_NODES if not avail.get(n, False)],
        "install_dir": NODE_DIR,
    })


def _music_set_path(base_dir, name):
    safe = _safe_prompt_set_name(name)
    os.makedirs(base_dir, exist_ok=True)
    return _safe_resolve_path(base_dir, "", f"{safe}.json")


def _music_preset_routes(kind, base_dir):
    async def _list(request):
        out = []
        try:
            os.makedirs(base_dir, exist_ok=True)
            for fn in sorted(os.listdir(base_dir)):
                if not fn.endswith(".json"):
                    continue
                try:
                    with open(os.path.join(base_dir, fn), "r", encoding="utf-8") as f:
                        d = json.load(f)
                    out.append({"name": d.get("name") or fn[:-5], "saved": d.get("saved")})
                except Exception:
                    continue
        except Exception:
            pass
        out.sort(key=lambda x: x.get("saved") or 0, reverse=True)
        return web.json_response({"sets": out})

    async def _get(request):
        try:
            path = _music_set_path(base_dir, request.query.get("name", ""))
        except ValueError:
            return web.json_response({"error": "invalid name"}, status=400)
        if not os.path.isfile(path):
            return web.json_response({"error": "not found"}, status=404)
        with open(path, "r", encoding="utf-8") as f:
            return web.json_response(json.load(f))

    async def _save(request):
        try:
            data = await request.json()
            name = data.get("name", "")
            path = _music_set_path(base_dir, name)
            payload = dict(data)
            payload["name"] = name.strip()
            payload["saved"] = int(time.time() * 1000)
            _atomic_write_json(path, payload, ensure_ascii=False, indent=2)
            return web.json_response({"ok": True})
        except ValueError:
            return web.json_response({"ok": False, "error": "invalid name"}, status=400)
        except Exception as e:
            return web.json_response({"ok": False, "error": str(e)}, status=500)

    async def _delete(request):
        try:
            data = await request.json()
            path = _music_set_path(base_dir, data.get("name", ""))
            if os.path.isfile(path):
                os.remove(path)
            return web.json_response({"ok": True})
        except ValueError:
            return web.json_response({"ok": False, "error": "invalid name"}, status=400)
        except Exception as e:
            return web.json_response({"ok": False, "error": str(e)}, status=500)

    PromptServer.instance.routes.get(f"/music_one/{kind}_presets")(_list)
    PromptServer.instance.routes.get(f"/music_one/{kind}_presets/get")(_get)
    PromptServer.instance.routes.post(f"/music_one/{kind}_presets/save")(_save)
    PromptServer.instance.routes.post(f"/music_one/{kind}_presets/delete")(_delete)


_music_preset_routes("lyrics", MUSIC_LYRICS_SETS_DIR)
_music_preset_routes("style",  MUSIC_STYLE_SETS_DIR)


@PromptServer.instance.routes.get("/music_one/llm/prompts")
async def music_llm_prompts(request):
    out = {}
    try:
        for fn in os.listdir(MUSIC_LLM_PROMPT_DIR):
            if fn.endswith(".md"):
                with open(os.path.join(MUSIC_LLM_PROMPT_DIR, fn), "r", encoding="utf-8") as f:
                    out[fn[:-3]] = f.read()
    except Exception:
        pass
    return web.json_response({"prompts": out})


def _openrouter_api_key():
    """Precedence: this node's .env (set in Settings) → ComfyUI-Openrouter_node json
    → LLM_KEY / OPENROUTER_API_KEY process env."""
    k = _env_read("OPENROUTER_API_KEY")
    if k:
        return k
    p = os.path.join(os.path.dirname(NODE_DIR), "ComfyUI-Openrouter_node", "openrouter_api_key.json")
    try:
        if os.path.isfile(p):
            k = (json.load(open(p, "r", encoding="utf-8")).get("api_key") or "").strip()
            if k:
                return k
    except Exception:
        pass
    return (os.environ.get("LLM_KEY") or os.environ.get("OPENROUTER_API_KEY") or "").strip()


def _strip_thinking(text):
    """Local/abliterated reasoning GGUFs (huihui-qwen3.5 etc.) ignore /no_think and
    dump their chain-of-thought as the answer. Remove <think> blocks; if the reply is
    a reasoning monologue that ends with a quoted final draft, keep the draft."""
    import re as _re
    t = _after_closing_think(str(text or ""))
    # 1) always drop explicit <think> blocks
    t = _re.sub(r"<think(ing)?>.*?</think(ing)?>", "", t, flags=_re.I | _re.S)
    t = _re.sub(r"^\s*<think(ing)?>.*?(?=\n\S|$)", "", t, flags=_re.I | _re.S)
    stripped = t.strip()
    # 2) only rescue a monologue that OPENS with an unmistakable reasoning tell
    opens = _re.match(
        r"(let me |okay,? (let|i'?ll|so)|first,? i|i'?ll (analyze|start|think)|i need to|"
        r"let'?s (break|think)|looking at the (input|brief)|analysis:)",
        stripped[:60], flags=_re.I)
    if opens:
        quoted = _re.findall(r'[\"“]([^\"“”]{60,})[\"”]', stripped, flags=_re.S)
        if quoted:
            return quoted[-1].strip()
        m = _re.search(
            r"\n\s*(?:final (?:caption|title|answer|version)|here'?s? the (?:final|caption|title))"
            r"\s*[:\-]?\s*\n+(.+?)(?:\n\n\*\*|$)",
            stripped, flags=_re.I | _re.S)
        if m and len(m.group(1).strip()) > 20:
            return m.group(1).strip().strip('"“”*').strip()
    return stripped


def _or_model_list(model):
    """Only what the user chose: a `:free` model never falls back to the paid one.
    `a|b|c` is accepted as an explicit fallback chain."""
    if not model:
        raise RuntimeError("No OpenRouter model is set - choose one in Settings.")
    if "|" in model:
        return [m.strip() for m in model.split("|") if m.strip()]
    return [model]


def _openrouter_post(payload, key, title, timeout):
    """Sends one chat request and returns the parsed answer. With the Thinking switch off the model is asked not to think; a model
    that cannot turn it off answers 400, and is then asked for the least thinking, then sent the request as it was.
    With it on the chosen level goes along, with more output tokens and more time for the thinking."""
    import urllib.request, urllib.error
    base = dict(payload.get("reasoning") or {})
    limit = int(payload.get("max_tokens") or 0)
    if _thinking_on():
        effort = _effort_for("openrouter", "", "", payload.get("model") or payload["models"][0])
        asked = {**base, "effort": effort} if effort else base
        more = limit + _EFFORT_ROOM.get(effort, 16000) if limit else 0
        tries = [(asked, more), (asked, limit), (base, limit)]
        timeout = max(timeout, 300)
    else:
        rest = {k: v for k, v in base.items() if k != "effort"}
        tries = [({**rest, "enabled": False}, limit), ({**rest, "effort": "low"}, limit), (rest, limit)]
    for i, (reasoning, tokens) in enumerate(tries):
        body = {**payload, "reasoning": reasoning, **({"max_tokens": tokens} if tokens else {})}
        req = urllib.request.Request(
            "https://openrouter.ai/api/v1/chat/completions", data=json.dumps(body).encode("utf-8"),
            headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json",
                     "HTTP-Referer": "https://github.com/designloves2/ComfyUI-TJ_NODE_STUDIO_ONE", "X-Title": title},
            method="POST")
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as he:
            detail = ""
            try:
                detail = json.loads(he.read().decode("utf-8")).get("error", {}).get("message", "")
            except Exception:
                pass
            about = ("reasoning", "effort") + (("token", "context") if tokens > limit else ())
            if he.code in (400, 402) and i + 1 < len(tries) and any(w in detail.lower() for w in about):
                print(f"[TJ_STUDIO_ONE] OpenRouter does not take this thinking setting ({detail}) - asking for less")
                continue
            raise RuntimeError(f"OpenRouter {he.code}: {detail or he.reason}")


def _openrouter_once(key, system_prompt, user_text, model, temperature, max_tokens, exclude_reasoning, timeout=60, effort=None):
    import urllib.request, urllib.error, socket
    _models = _or_model_list(model)
    payload = {
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_text},
        ],
        "temperature": float(temperature),
        "max_tokens": int(max_tokens),
    }
    if len(_models) > 1:
        payload["models"] = _models          # OpenRouter routes down the list on 429 / error
    else:
        payload["model"] = _models[0]
    # exclude_reasoning: drop hidden thinking from the response (first try — we want
    # only the answer). On a retry we keep it so a length-truncated reasoning dump
    # can still be salvaged via _strip_thinking.
    payload["reasoning"] = {"exclude": True} if exclude_reasoning else {}
    if effort:
        payload["reasoning"]["effort"] = effort   # how much a reasoning model may think before it answers
    try:
        d = _openrouter_post(payload, key, "MusicMaker ONE STUDIO", timeout)
    except (socket.timeout, TimeoutError, urllib.error.URLError) as te:
        # A reasoning model that thinks for minutes will blow past any front-facing
        # proxy's timeout and the browser just sees "Failed to fetch". Fail fast here
        # with an actionable message instead.
        raise RuntimeError(
            f"OpenRouter timed out after {timeout}s ({getattr(te, 'reason', te)}). "
            f"'{model}' is likely a reasoning model — switch to a non-reasoning one in "
            f"Settings.")
    if isinstance(d, dict) and d.get("error"):
        err = d["error"]
        raise RuntimeError(err.get("message") if isinstance(err, dict) else str(err))
    choices = d.get("choices") or []
    ch0 = choices[0] if choices else {}
    msg = ch0.get("message") or {}
    content = msg.get("content")
    if isinstance(content, list):   # some models return content as parts
        content = "".join(p.get("text", "") for p in content if isinstance(p, dict))
    if not content:
        content = msg.get("reasoning") or msg.get("reasoning_content") or ""
    return (content or "").strip(), (ch0.get("finish_reason") or "")


def _openrouter_chat(system_prompt, user_text, model, temperature=0.7, max_tokens=1600, effort=None):
    key = _openrouter_api_key()
    if not key:
        raise RuntimeError("OpenRouter API key 없음 — LLM_KEY 환경변수 또는 "
                           "custom_nodes/ComfyUI-Openrouter_node/openrouter_api_key.json 설정")
    # Two short attempts rather than one long one — a reasoning model that thinks for
    # minutes blows past the front-facing proxy's timeout and the browser only sees
    # "Failed to fetch". First try: a modest ceiling so a reasoning model hits
    # finish_reason=length quickly; retry once with more room + the reasoning stream
    # included, then salvage the answer out of the monologue. Total stays under ~95s.
    mt = max(int(max_tokens), 3000)
    # A long answer (several clip briefs) takes longer than a short one: the wait grows with the budget.
    wait = min(90, max(45, mt // 80))
    text, fr = _openrouter_once(key, system_prompt, user_text, model, temperature, mt, True, timeout=wait, effort=effort)
    if text:
        return text
    if fr == "length":
        text2, fr2 = _openrouter_once(key, system_prompt, user_text, model,
                                      temperature, max(mt * 3, 10000), False, timeout=wait, effort=effort)
        # A reply that was cut off while still thinking is not an answer - never hand the monologue back as one.
        salvaged = _strip_thinking(text2) if fr2 != "length" else ""
        if salvaged:
            return salvaged
    raise RuntimeError(
        f"OpenRouter returned no text (finish_reason={fr or 'unknown'}) — the model "
        f"spent its whole budget on reasoning. Pick a non-reasoning model "
        f"(a non-reasoning model).")


def _openrouter_vision(system_prompt, user_text, image_b64, model, temperature=0.7, max_tokens=1200):
    """One OpenRouter chat turn with an image attached (data URI). For Image → Prompt."""
    key = _openrouter_api_key()
    if not key:
        raise RuntimeError("OpenRouter API key 없음 — Settings에서 키를 넣어주세요.")
    b64 = image_b64 if image_b64.startswith("data:") else ("data:image/jpeg;base64," + image_b64.split(",")[-1])
    _models = _or_model_list(model)
    payload = {
        ("models" if len(_models) > 1 else "model"): _models if len(_models) > 1 else _models[0],
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": [
                {"type": "text", "text": user_text or "Describe this image."},
                {"type": "image_url", "image_url": {"url": b64}},
            ]},
        ],
        "temperature": float(temperature),
        "max_tokens": max(int(max_tokens), 1200),
        "reasoning": {"exclude": True},
    }
    d = _openrouter_post(payload, key, "ONE STUDIO", 90)
    if isinstance(d, dict) and d.get("error"):
        err = d["error"]
        raise RuntimeError(err.get("message") if isinstance(err, dict) else str(err))
    ch0 = (d.get("choices") or [{}])[0]
    msg = ch0.get("message") or {}
    content = msg.get("content")
    if isinstance(content, list):
        content = "".join(p.get("text", "") for p in content if isinstance(p, dict))
    content = (content or msg.get("reasoning") or "").strip()
    if not content:
        raise RuntimeError(f"OpenRouter model {d.get('model') or payload.get('model') or payload.get('models')} returned no text (finish_reason: {ch0.get('finish_reason')}). This is the model you set in Settings; the model may not support images, or it ran out of tokens.")
    return _strip_thinking(content)


def _openrouter_vision_multi(system_prompt, user_text, image_paths, model, temperature=0.7, max_tokens=1600):
    """OpenRouter chat with several images attached — for MiniMax H3's Image → Brief.
    image_paths are filenames in ComfyUI's input folder."""
    import base64, mimetypes
    key = _openrouter_api_key()
    if not key:
        raise RuntimeError("OpenRouter API key 없음 — Settings에서 키를 넣어주세요.")
    parts = [{"type": "text", "text": user_text or "Describe these images."}]
    in_dir = folder_paths.get_input_directory()
    for fn in (image_paths or [])[:12]:
        if not isinstance(fn, str) or os.path.basename(fn) != fn:
            continue
        p = os.path.join(in_dir, fn)
        if not os.path.isfile(p):
            continue
        mime = mimetypes.guess_type(p)[0] or "image/jpeg"
        with open(p, "rb") as f:
            b64 = base64.b64encode(f.read()).decode("ascii")
        parts.append({"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}})
    if len(parts) == 1:
        raise RuntimeError("no readable images in the input folder")
    _models = _or_model_list(model)
    payload = {
        ("models" if len(_models) > 1 else "model"): _models if len(_models) > 1 else _models[0],
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": parts},
        ],
        "temperature": float(temperature),
        "max_tokens": max(int(max_tokens), 1600),
        "reasoning": {"exclude": True},
    }
    d = _openrouter_post(payload, key, "ONE STUDIO", 110)
    if isinstance(d, dict) and d.get("error"):
        err = d["error"]
        raise RuntimeError(err.get("message") if isinstance(err, dict) else str(err))
    ch0 = (d.get("choices") or [{}])[0]
    msg = ch0.get("message") or {}
    content = msg.get("content")
    if isinstance(content, list):
        content = "".join(p.get("text", "") for p in content if isinstance(p, dict))
    content = (content or msg.get("reasoning") or "").strip()
    if not content:
        raise RuntimeError(f"OpenRouter model {d.get('model') or payload.get('model') or payload.get('models')} returned no text (finish_reason: {ch0.get('finish_reason')}). This is the model you set in Settings; the model may not support images, or it ran out of tokens.")
    return _strip_thinking(content)


def _openrouter_parts(system_prompt, parts, model, temperature=0.7, max_tokens=2000):
    """One OpenRouter chat turn whose user message is a ready list of content parts (text and
    image_url, in order). For the H3 Image R2I Write, where each picture follows its own label."""
    key = _openrouter_api_key()
    if not key:
        raise RuntimeError("OpenRouter API key 없음 — Settings에서 키를 넣어주세요.")
    _models = _or_model_list(model)
    payload = {
        ("models" if len(_models) > 1 else "model"): _models if len(_models) > 1 else _models[0],
        "messages": [{"role": "system", "content": system_prompt}, {"role": "user", "content": parts}],
        "temperature": float(temperature), "max_tokens": max(int(max_tokens), 1600),
        "reasoning": {"exclude": True},
    }
    d = _openrouter_post(payload, key, "ONE STUDIO", 150)
    if isinstance(d, dict) and d.get("error"):
        err = d["error"]
        raise RuntimeError(err.get("message") if isinstance(err, dict) else str(err))
    ch0 = (d.get("choices") or [{}])[0]
    msg = ch0.get("message") or {}
    content = msg.get("content")
    if isinstance(content, list):
        content = "".join(p.get("text", "") for p in content if isinstance(p, dict))
    content = (content or msg.get("reasoning") or "").strip()
    if not content:
        raise RuntimeError(f"OpenRouter model {d.get('model') or payload.get('model') or payload.get('models')} returned no text "
                           f"(finish_reason: {ch0.get('finish_reason')}). The model may not support images, or it ran out of tokens.")
    return _strip_thinking(content)


# ── MiniMax H3 "Connect Custom" Brief / Vision backend ───────────────────────────
# Any OpenAI-style Chat Completions server (LM Studio, Ollama, llama.cpp, a gateway, ...).
# Brief and Vision each have their own URL / model / key. The API key is sent here once,
# kept in this process's memory only, and never written to disk or sent back to the page.
# A key belongs to the server it was entered for: role -> (server, key), and a call to another address goes without it.
_H3_CUSTOM_KEYS = {}


def _h3_custom_key(role, base):
    server, key = _H3_CUSTOM_KEYS.get(role) or (None, "")
    return key if key and server == server_of(base) else ""


# Each place that offers Connect Custom has its own role (and so its own key): H3 Brief /
# Vision / LTX Upscale, the image nodes' Prompt Enhance / Image → Prompt Write, and MusicMaker.
_CUSTOM_LLM_ROLES = ("brief", "vision", "ltx", "img_enhance", "img_i2p", "music", "translate")


def _h3_custom_base(role, base_url):
    """Normalised API base URL, or raise. Public hosts must use HTTPS; plain HTTP is only
    for loopback and private-network addresses, so a key never crosses the open internet
    unencrypted."""
    if role not in _CUSTOM_LLM_ROLES:
        raise ValueError("unknown custom LLM role: " + str(role))
    url = (base_url or "").strip().rstrip("/")
    for tail in ("/chat/completions", "/chat"):
        if url.endswith(tail):
            url = url[:-len(tail)]
    return check_llm_url(url)


def _h3_custom_request(role, base, path, payload=None, timeout=60):
    from .basalt_gate import key_for
    key = key_for(base, _load_config(os.path.join(NODE_DIR, "config_basalt.json"))) or _h3_custom_key(role, base)
    headers = {"Content-Type": "application/json", "User-Agent": "Mozilla/5.0 (compatible; TJ-Studio-One)"}
    if key:
        headers["Authorization"] = f"Bearer {key}"
    req = urllib.request.Request(base + path, headers=headers,
                                 data=None if payload is None else json.dumps(payload).encode("utf-8"),
                                 method="GET" if payload is None else "POST")
    try:
        with urllib.request.build_opener(SameServerRedirect).open(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as he:
        detail = ""
        try:
            err = json.loads(he.read().decode("utf-8")).get("error", "")
            detail = err.get("message", "") if isinstance(err, dict) else str(err)
        except Exception:
            pass
        raise RuntimeError(f"HTTP {he.code}: {detail or he.reason}")
    except urllib.error.URLError as e:
        raise RuntimeError(f"cannot reach {base}: {e.reason}")


def _h3_custom_chat(role, base_url, model, system_prompt, user_content, context=0, max_tokens=2000, temperature=0.7, thinking=None, effort=None):
    base = _h3_custom_base(role, base_url)
    if not (model or "").strip():
        raise RuntimeError("No model ID set — press Connect & test and pick one.")
    mt = int(max_tokens)
    if int(context or 0) > 0:
        mt = max(256, min(mt, int(context) // 2))
    payload = {
        "model": model.strip(),
        "messages": [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_content}],
        "temperature": float(temperature), "max_tokens": mt,
    }
    # Thinking off: servers know it under different names (Ollama / OpenAI: reasoning_effort, llama.cpp / vLLM: chat_template_kwargs).
    # One that rejects a name it does not know (400 / 422) gets the request again without it.
    off, template, wait = {"reasoning_effort": "none"}, {"chat_template_kwargs": {"enable_thinking": False}}, 180
    tries = [{**off, **template}, off, {}]
    if _thinking_on() if thinking is None else thinking:
        level = _effort_for("custom", role, base, model, effort)
        ask, more = {"reasoning_effort": level} if level else {}, mt + _EFFORT_ROOM.get(level, 16000)
        if int(context or 0) > 0:
            more = max(mt, min(more, int(context) // 2))
        tries, wait = [{**ask, "max_tokens": more}, ask, {}], 600
    for i, extra in enumerate(tries):
        try:
            d = _h3_custom_request(role, base, "/chat/completions", {**payload, **extra}, timeout=wait)
            break
        except RuntimeError as e:
            if i + 1 == len(tries) or not str(e).startswith(("HTTP 400", "HTTP 422")):
                raise
            print(f"[TJ_STUDIO_ONE] {model}: the server does not take this thinking setting ({e}) - asking without it")
    if isinstance(d, dict) and d.get("error"):
        err = d["error"]
        raise RuntimeError(err.get("message") if isinstance(err, dict) else str(err))
    first = (d.get("choices") or [{}])[0]
    msg = first.get("message") or {}
    content = msg.get("content")
    if isinstance(content, list):
        content = "".join(p.get("text", "") for p in content if isinstance(p, dict))
    content = (content or "").strip()
    if not content:
        if first.get("finish_reason") == "length":
            raise RuntimeError("The model used up all its output tokens before it answered. Choose a lower Thinking level, or turn Thinking off.")
        raise RuntimeError("The custom endpoint returned no text.")
    return _strip_thinking(content)


@PromptServer.instance.routes.post("/tj_shared/custom_llm/connect")
@PromptServer.instance.routes.post("/minimax_h3_one/custom_llm/connect")
async def mmh3_custom_connect(request):
    """Remember the key (memory only) and test the endpoint: list its models, or fall back to
    a tiny chat when it has no /models. Body: {role, base_url, api_key?, model?}."""
    try:
        data = await request.json()
        role = data.get("role")
        base = _h3_custom_base(role, data.get("base_url"))
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})
    key = (data.get("api_key") or "").strip()
    if key:
        _H3_CUSTOM_KEYS[role] = (server_of(base), key)
    model = (data.get("model") or "").strip()

    def _test():
        t0 = time.time()
        try:
            d = _h3_custom_request(role, base, "/models", None, timeout=15)
            ids = [m.get("id") for m in (d.get("data") or d.get("models") or []) if isinstance(m, dict) and m.get("id")]
            return {"ok": True, "models": ids[:200], "modelFound": (model in ids) if model and ids else None,
                    "ms": int((time.time() - t0) * 1000)}
        except RuntimeError:
            if not model:
                raise
            # no /models route — a tiny chat proves the URL, key and model id work together
            d = _h3_custom_request(role, base, "/chat/completions", {
                "model": model, "messages": [{"role": "user", "content": "ping"}], "max_tokens": 8}, timeout=30)
            if not d.get("choices"):
                raise RuntimeError(f"unexpected reply: {str(d)[:120]}")
            return {"ok": True, "models": [], "modelFound": True, "ms": int((time.time() - t0) * 1000),
                    "note": "no /models list; the test chat worked"}

    try:
        res = await asyncio.get_running_loop().run_in_executor(None, _test)
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e), "keyStored": bool(_h3_custom_key(role, base))})
    res["keyStored"] = bool(_h3_custom_key(role, base))
    return web.json_response(res)


@PromptServer.instance.routes.post("/tj_shared/custom_llm/chat")
async def custom_llm_chat(request):
    """One Connect Custom call with every value from the caller, for an app server that keeps its own LLM settings: going through here
    puts the call under the GPU gate and Basalt's key file. Body: {role, base_url, model, context, system, user (text or a list of
    OpenAI content parts), max_tokens, temperature, thinking?, effort?}. Without `thinking` / `effort` the shared setting decides; an effort the model does not
    have is its default."""
    try:
        data = await request.json()
        user, thinking = data.get("user"), data.get("thinking")
        text = await asyncio.get_running_loop().run_in_executor(
            None, lambda: _h3_custom_chat(
                data.get("role"), data.get("base_url"), data.get("model"), str(data.get("system") or ""),
                user if isinstance(user, list) else str(user or ""), data.get("context"), int(data.get("max_tokens") or 2000),
                float(data["temperature"]) if data.get("temperature") is not None else 0.7,
                None if thinking is None else bool(thinking), data.get("effort")))
        return web.json_response({"ok": True, "text": text})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


@PromptServer.instance.routes.post("/minimax_h3_one/llm/custom_write_brief")
async def mmh3_custom_write_brief(request):
    """Text-only brief writing through the custom endpoint. Body: {base_url, model, context, system, user, role?}."""
    try:
        data = await request.json()
        text = await asyncio.get_running_loop().run_in_executor(
            None, _h3_custom_chat, data.get("role") or "brief", data.get("base_url"), data.get("model"),
            str(data.get("system", "")), str(data.get("user", "")), data.get("context"), int(data.get("max_tokens", 4096)))
        return web.json_response({"ok": True, "text": text})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


@PromptServer.instance.routes.post("/minimax_h3_one/llm/custom_analyze")
async def mmh3_custom_analyze(request):
    """Image summary through the custom endpoint. Body: {base_url, model, context, prompt, images:[input filenames], role?}."""
    try:
        data = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "bad request"}, status=400)

    def _run():
        import mimetypes
        parts = [{"type": "text", "text": str(data.get("prompt") or "Describe these images.")}]
        in_dir = folder_paths.get_input_directory()
        for fn in (data.get("images") or [])[:12]:
            if not isinstance(fn, str) or os.path.basename(fn) != fn:
                continue
            p = os.path.join(in_dir, fn)
            if not os.path.isfile(p):
                continue
            mime = mimetypes.guess_type(p)[0] or "image/jpeg"
            with open(p, "rb") as f:
                parts.append({"type": "image_url", "image_url": {"url": f"data:{mime};base64," + base64.b64encode(f.read()).decode("ascii")}})
        if len(parts) == 1:
            raise RuntimeError("no readable images in the input folder")
        return _h3_custom_chat(data.get("role") or "vision", data.get("base_url"), data.get("model"),
                               "You describe reference images for a video prompt writer.",
                               parts, data.get("context"), 1600, 0.5)
    try:
        text = await asyncio.get_running_loop().run_in_executor(None, _run)
        return web.json_response({"ok": True, "text": text})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


# One shared little store for the image-node LLM panel's OpenRouter model choice
# (the key itself lives in .env). Gitignored — per-machine runtime state.
_STUDIO_LLM_PATH = os.path.join(NODE_DIR, "studio_llm.json")


def _studio_llm_load():
    try:
        with open(_STUDIO_LLM_PATH, "r", encoding="utf-8") as f:
            d = json.load(f)
        return d if isinstance(d, dict) else {}
    except Exception:
        return {}


def _studio_or_models():
    """(text, vision) OpenRouter model ids for the image-node LLM panel. Text is used
    for Enhance, vision for Image → Prompt. Migrates the old single `or_model`."""
    d = _studio_llm_load()
    legacy = (d.get("or_model") or "").strip()
    text = (d.get("or_model_text") or "").strip() or legacy
    vision = (d.get("or_model_vision") or "").strip() or legacy
    return text, vision


def _h3_or_models():
    """(brief, vision) OpenRouter model ids for MiniMax H3's Image → Brief. The H3
    config overrides the shared studio pair; the old single `h3_or_model` migrates to
    brief."""
    cfg = _load_config(MMH3_CONFIG_PATH)
    base_text, base_vision = _studio_or_models()
    brief = (cfg.get("h3_or_model_brief") or cfg.get("h3_or_model") or "").strip() or base_text
    vision = (cfg.get("h3_or_model_vision") or "").strip() or base_vision
    return brief, vision


def _studio_llm_save(patch):
    d = _studio_llm_load()
    d.update({k: v for k, v in patch.items() if v is not None})
    try:
        _atomic_write_json(_STUDIO_LLM_PATH, d, ensure_ascii=False, indent=2)
    except Exception as e:
        print(f"[TJ_NODE_ONE] studio_llm save error: {e}")


# The image nodes' LLM panel settings (backend, models, Connect Custom URL/model/context,
# Vision Task, Model Format, ...) live here, not in the browser, so every browser — and the
# web twin on another origin — sees the same settings. Per-machine runtime state: gitignored.
# Never holds an API key (those stay in this process's memory).
_STUDIO_LLM_SETTINGS_PATH = os.path.join(NODE_DIR, "studio_llm_settings.json")


@PromptServer.instance.routes.get("/tj_shared/llm_settings")
async def studio_llm_settings_get(request):
    try:
        with open(_STUDIO_LLM_SETTINGS_PATH, "r", encoding="utf-8") as f:
            d = json.load(f)
    except Exception:
        d = {}
    return web.json_response({"ok": True, "settings": d if isinstance(d, dict) else {}})


@PromptServer.instance.routes.post("/tj_shared/llm_settings")
async def studio_llm_settings_set(request):
    """Merge `settings` (a flat dict of strings / numbers / bools) into the stored copy."""
    try:
        patch = (await request.json()).get("settings")
        if not isinstance(patch, dict):
            raise ValueError("settings must be an object")
        patch = {str(k): v for k, v in patch.items() if isinstance(v, (str, int, float, bool))}
        try:
            with open(_STUDIO_LLM_SETTINGS_PATH, "r", encoding="utf-8") as f:
                cur = json.load(f)
        except Exception:
            cur = {}
        cur = cur if isinstance(cur, dict) else {}
        cur.update(patch)
        _atomic_write_json(_STUDIO_LLM_SETTINGS_PATH, cur, ensure_ascii=False, indent=2)
        return web.json_response({"ok": True})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=400)


@PromptServer.instance.routes.post("/tj_studio_one/llm/config")
async def studio_llm_config(request):
    try:
        data = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "bad request"}, status=400)
    if "openrouter_key" in data and data["openrouter_key"] is not None:
        _write_openrouter_key(data["openrouter_key"])
    patch = {}
    if data.get("or_model_text"):   patch["or_model_text"] = data["or_model_text"]
    if data.get("or_model_vision"): patch["or_model_vision"] = data["or_model_vision"]
    # legacy single field: set text (the more common role), leave vision to migrate
    if data.get("or_model") and "or_model_text" not in patch:
        patch["or_model_text"] = data["or_model"]
    if patch:
        _studio_llm_save(patch)
    text, vision = _studio_or_models()
    return web.json_response({
        "ok": True,
        "openrouter_key_set": bool(_openrouter_api_key()),
        "openrouter_key_hint": _mask_secret(_openrouter_api_key()),
        "or_model": text,   # back-compat
        "or_model_text": text,
        "or_model_vision": vision,
    })


_model_format_instructions_cache = None


def _model_format_instruction(name):
    # The Local GGUF/ComfyUI Native backends already get the FULL per-format instruction
    # via TJ_PromptEnhancer's own build_layered_system_prompt() (MODEL_FORMAT_INSTRUCTIONS,
    # sourced from model_formats.json). The OpenRouter path below built its own much
    # thinner system prompt that only ever passed the format's bare NAME through as
    # "Target phrasing style: X" — for a detailed style guide like the Qwen Image 2.1
    # entries, a bare name means nothing to the model. Read the same JSON so OpenRouter
    # gets equal treatment instead of a second-class fallback.
    global _model_format_instructions_cache
    if _model_format_instructions_cache is None:
        _model_format_instructions_cache = {}
        for folder in ("ComfyUI-TJ_NODE", "ComfyUI-TJ_NODE2", "TJ_NODE"):
            p = os.path.join(os.path.dirname(NODE_DIR), folder, "nodes", "llm", "data", "model_formats.json")
            if os.path.isfile(p):
                try:
                    with open(p, "r", encoding="utf-8") as fh:
                        entries = json.load(fh)
                    _model_format_instructions_cache = {e["name"]: e.get("instruction", "") for e in entries if isinstance(e, dict) and e.get("name")}
                except Exception as e:
                    print(f"[studio_enhance] model_formats.json read failed: {e}")
                break
    return _model_format_instructions_cache.get(name, "")


def _studio_enhance_system(data):
    fmt = data.get("model_format", "Universal Natural Language")
    aes = data.get("aesthetic", "None (no aesthetic injection)")
    extra = (data.get("extra_instructions", "") or "").strip()
    purpose = data.get("purpose", "Image")
    s = ("You rewrite a short text-to-" + ("video" if "Video" in purpose else "image") +
         " prompt into a richer, more vivid one.\n"
         "- Output ONLY the rewritten prompt — no preamble, no quotes, no markdown, no explanation.\n"
         "- Keep the user's subject and intent; add concrete detail: composition, lighting, "
         "materials, mood, lens and style cues.\n"
         "- Do not invent a different scene; deepen the one given.\n"
         "- Always write the rewritten prompt in English, even if the user's input is in "
         "another language.\n")
    return s + _studio_style_lines(fmt, aes, extra)


def _studio_style_lines(fmt, aes, extra):
    s = ""
    full_instruction = _model_format_instruction(fmt)
    if full_instruction:
        s += f"- Target phrasing style ({fmt}) — follow this exactly:\n{full_instruction}\n"
    else:
        s += f"- Target phrasing style: {fmt}.\n"
    if aes and "None" not in aes:
        s += f"- Aesthetic direction: {aes}.\n"
    if extra:
        s += f"- Extra instructions: {extra}\n"
    return s


def _studio_refine_parts(data):
    """(system, user) for revising an already-written image prompt from a typed instruction."""
    system = ("You revise an existing text-to-image prompt according to a revision instruction.\n"
              "- Output ONLY the complete revised prompt — no preamble, no quotes, no markdown, no explanation.\n"
              "- Change only what the instruction asks for; keep every other detail, the structure and the wording.\n"
              "- Always write the prompt in English, even if the instruction is in another language.\n"
              + _studio_style_lines(data.get("model_format", "Universal Natural Language"),
                                    data.get("aesthetic", "None (no aesthetic injection)"),
                                    (data.get("extra_instructions", "") or "").strip()))
    user = ("Rewrite the current prompt according to the revision instruction. "
            "Return only the complete revised prompt. Do not discuss the changes.\n\n"
            f"Current prompt:\n{data.get('prompt', '')}\n\n"
            f"Revision instruction:\n{data.get('refine_instruction', '')}")
    return system, user


def _fetch_openrouter_models_blocking():
    import urllib.request
    with urllib.request.urlopen("https://openrouter.ai/api/v1/models", timeout=20) as resp:
        d = json.loads(resp.read().decode("utf-8"))
    return sorted(m.get("id") for m in d.get("data", []) if m.get("id"))


@PromptServer.instance.routes.get("/music_one/openrouter_models")
async def music_openrouter_models(request):
    # Was a synchronous urllib.request.urlopen(..., timeout=20) called directly inside
    # this async handler - aiohttp's server is single-threaded (one event loop), so a
    # slow/unreachable openrouter.ai froze the ENTIRE server (every route, every other
    # node's requests included) for up to 20 seconds per call, not just this one. Found
    # live: llm_panel.js's mountLLMSettingsSection calls this on every mount (e.g. opening
    # ITDA STUDIO's new App Settings modal), and with openrouter.ai timing out repeatedly
    # from this network, repeated mounts during testing compounded into a total server
    # hang that even a fresh POST /manager/reboot couldn't recover from (the reboot
    # request itself needs the same frozen event loop to be processed). Offloaded to a
    # thread so a slow/dead OpenRouter only blocks THIS request, never the whole server.
    import asyncio
    loop = asyncio.get_running_loop()
    try:
        ids = await loop.run_in_executor(None, _fetch_openrouter_models_blocking)
        return web.json_response({"models": ids})
    except Exception as e:
        return web.json_response({"models": [], "error": str(e)})


@PromptServer.instance.routes.post("/music_one/llm/run")
async def music_llm_run(request):
    """Run one LLM role: bundled system prompt + composed context. backend = local
    (ComfyUI-TJ_NODE prompt enhancer) or openrouter (cloud, better for the demanding
    caption / lyrics work)."""
    try:
        data = await request.json()
        role = data.get("role", "")
        user = data.get("input", "")
        extra = data.get("context", {}) or {}
        _cfg = _load_config(MUSIC_CONFIG_PATH)
        backend = data.get("backend") or _cfg.get("llm_backend") or _default_llm_backend()
        if backend == "openrouter":
            model = data.get("model") or _cfg.get("llm_or_model", "")
        elif backend == "custom":
            model = data.get("model") or _cfg.get("llm_custom_model", "")
        else:
            model = data.get("model") or _cfg.get("llm_model", "")
        sys_path = os.path.join(MUSIC_LLM_PROMPT_DIR, f"{role}.md")
        if not re.fullmatch(r"[\w-]+", str(role)) or not os.path.isfile(sys_path):
            return web.json_response({"ok": False, "error": f"unknown role: {role}"}, status=400)
        with open(sys_path, "r", encoding="utf-8") as f:
            system_prompt = f.read()
        ctx_lines = [f"{k}: {v}" for k, v in extra.items() if v]
        composed = (("\n".join(ctx_lines) + "\n\n") if ctx_lines else "") + str(user or "")
        temp = float(data.get("temperature", 0.7))
        max_toks = int(data.get("max_tokens", 1600))

        if backend == "openrouter":
            import asyncio as _aio
            text = await _aio.get_event_loop().run_in_executor(
                None, _openrouter_chat, system_prompt, composed, model, temp, max_toks)
            return web.json_response({"ok": True, "text": _strip_thinking(text), "role": role, "backend": "openrouter"})

        if backend == "custom":
            text = await asyncio.get_running_loop().run_in_executor(
                None, _h3_custom_chat, "music", data.get("custom_base") or _cfg.get("llm_custom_base", ""), model,
                system_prompt, composed, data.get("custom_ctx", _cfg.get("llm_custom_ctx", 0)), max_toks, temp)
            return web.json_response({"ok": True, "text": text, "role": role, "backend": "custom"})

        if backend == "comfy":
            clip_name = (data.get("clip") or _load_config(MUSIC_CONFIG_PATH).get("llm_clip", "")).strip()
            clip_type = (data.get("clip_type") or _load_config(MUSIC_CONFIG_PATH).get("llm_clip_type", "qwen_image")).strip()
            if not clip_name:
                return web.json_response({"ok": False, "error": "Set a CLIP/GGUF model for the ComfyUI TextGenerate backend in Settings."})
            import asyncio as _aio
            def _run_textgen():
                import nodes as cn
                ncm = cn.NODE_CLASS_MAPPINGS
                if "TextGenerate" not in ncm:
                    raise RuntimeError("TextGenerate node not available (update ComfyUI).")
                is_gguf = clip_name.lower().endswith(".gguf")
                LoaderCls = ncm.get("CLIPLoaderGGUF") if is_gguf else None
                LoaderCls = LoaderCls or ncm.get("CLIPLoader")
                if LoaderCls is None:
                    raise RuntimeError("No CLIPLoader available.")
                loader = LoaderCls()
                clip_obj = getattr(loader, LoaderCls.FUNCTION)(clip_name=clip_name, type=clip_type)[0]
                tg = ncm["TextGenerate"]()
                prompt_text = (system_prompt.strip() + "\n\n---\n\n" + composed).strip()
                kw = dict(clip=clip_obj, prompt=prompt_text, max_length=max_toks,
                          thinking=not _no_think(data), use_default_template=True)
                try:
                    res = getattr(tg, ncm["TextGenerate"].FUNCTION)(
                        sampling_mode="on", temperature=temp, top_k=64, top_p=0.95,
                        min_p=0.05, repetition_penalty=1.05, seed=int(data.get("seed", 0) or 0), **kw)
                except TypeError:
                    res = getattr(tg, ncm["TextGenerate"].FUNCTION)(sampling_mode="off", **kw)
                return res[0] if isinstance(res, (list, tuple)) else res
            try:
                text = await _aio.get_event_loop().run_in_executor(None, _run_textgen)
            except Exception as e:
                return web.json_response({"ok": False, "error": f"TextGenerate: {e}"})
            return web.json_response({"ok": True, "text": _strip_thinking(text), "role": role, "backend": "comfy"})

        TJ_PromptEnhancer, _, _ = _try_import_tj_llm()
        if TJ_PromptEnhancer is None:
            return web.json_response({
                "ok": False,
                "error": "Local LLM (ComfyUI-TJ_NODE) not installed — run install_requirements, or use the OpenRouter / ComfyUI TextGenerate backend.",
            })
        if not _llm_model_name(model):
            return web.json_response({"ok": False, "error": _NO_GGUF_MSG})
        import asyncio as _aio2
        # Reasoning GGUFs ignore /no_think — lock the output format hard, and give
        # enough tokens that the answer is not truncated mid-monologue.
        local_sys = (system_prompt.rstrip()
                     + "\n\n## OUTPUT FORMAT (strict)\n"
                     "Reply with ONLY the final result — the finished text and nothing else. "
                     "No analysis, no reasoning, no preamble, no explanation, no markdown "
                     "headings, no bullet lists, no quotation marks around the whole thing, "
                     "no 'Caption:' / 'Title:' label. First character of your reply is the "
                     "first character of the answer.")
        n_ctx, local_max = _llama_budget(
            {"n_ctx": data.get("n_ctx") or 16000, "max_tokens": max(int(max_toks), 2200)}, local_sys, composed)
        def _run_once(n_ctx):
            out = TJ_PromptEnhancer().enhance(
                get_name="(none)", set_name="music_one",
                raw_prompt=composed,
                model_backend="GGUF / llama.cpp",
                gguf_model=model,
                mmproj_file="none", text_encoder_name="", clip_loader_type="Auto",
                purpose="Text", model_format="Universal Natural Language",
                aesthetic="None (no aesthetic injection)", extra_instructions="",
                system_prompt_override=local_sys,
                append_no_think=no_think, n_gpu_layers=-1, n_ctx=n_ctx,
                max_tokens=local_max, temperature=min(float(temp), 0.4), top_p=0.9,
                repeat_penalty=1.12,
                seed=int(data.get("seed", 0) or 0), lock_in=False,
                raw_prompt_input=None, clip=None)
            return out[0] if isinstance(out, (list, tuple)) else out
        no_think = _no_think(data)
        def _run_local():
            _install_llama_stream_patch()
            _LLM_TLS.no_think = no_think
            try:
                return _llama_run_growing(n_ctx, None, _run_once)
            finally:
                _LLM_TLS.no_think = False
        try:
            text = await _aio2.get_event_loop().run_in_executor(None, _run_local)
        except Exception as e:
            return web.json_response({"ok": False, "error": f"Local LLM: {e}"})
        return web.json_response({"ok": True, "text": _strip_thinking(text), "role": role, "backend": "local"})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


_music_last_audio: dict = {}


@PromptServer.instance.routes.post("/music_one/set_last_audio")
async def music_set_last_audio(request):
    data = await request.json()
    uid = str(data.get("unique_id", ""))
    if uid:
        _music_last_audio[uid] = data.get("audio", {})
    return web.json_response({"ok": True})


# -- ITDA ONE STUDIO (TJ) -- a 3-lane video/audio stitch timeline --------------------
#
# Absorbed from the standalone ComfyUI-ITDA custom node (Korean "itda" = "to
# stitch/connect" -- the project's own name, kept on purpose) as REAL COPIED CODE,
# not a dependency on that separate node -- itda_studio_backend/ is a verbatim copy
# of itda/{media,project,export,stitch,analyze,paths}.py with only the storage
# root renamed (ITDA -> ITDA_STUDIO, own folder, own identity) and the route
# prefix changed (/itda/ -> /itda_studio_one/). Every route below (project CRUD,
# media scan/upload/delete, waveform, stitch analyze/bridge, scene/beat detect,
# export, pre-render, snapshot, send-to-comfy) is the SAME code that already works
# in the original, not a reimplementation.
try:
    from .itda_studio_backend.server import register_itda_studio_routes
    register_itda_studio_routes()
except Exception as _e:
    print(f"[ITDA_STUDIO] route registration failed, node pack continuing without it: {_e}")

# One addition beyond the copied code: importing straight from THIS app's own
# galleries (H3 video, MusicMaker playlist) instead of ITDA's local-input-folder-
# only media bin, per the user's own ask ("우리는 갤러리에서 불러오면 되는거라
# 우리가 더 편리하게 될것 같은데"). Drops the picked gallery file directly into
# the SAME per-project media folder /itda_studio_one/media/upload already uses
# (input/ITDA_STUDIO/media/<project>/), so the existing scanMedia() call in the
# ported app.js picks it up with no other glue code needed.
@PromptServer.instance.routes.post("/itda_studio_one/media/from_gallery")
async def itda_studio_media_from_gallery(request):
    from .itda_studio_backend.paths import ensure_dirs, itda_root, safe_name
    from .itda_studio_backend.media import classify, make_video_thumbnail
    try:
        data = await request.json()
        project = safe_name(data.get("project") or "itda-project-1")
        filename = data.get("filename", "")
        subfolder = data.get("subfolder", "") or ""
        src_type = data.get("type", "output")
        if src_type == "output":
            base = folder_paths.get_output_directory()
        elif src_type == "temp":
            base = folder_paths.get_temp_directory()
        else:
            base = folder_paths.get_input_directory()
        src = _safe_resolve_path(base, subfolder, filename)
        if not os.path.isfile(src):
            return web.json_response({"ok": False, "error": "source not found"}, status=404)
        ensure_dirs(project)
        dest_dir = os.path.join(str(itda_root()), "media", project)
        os.makedirs(dest_dir, exist_ok=True)
        base_name, ext = os.path.splitext(os.path.basename(filename))
        dest = os.path.join(dest_dir, f"{base_name}{ext}")
        i = 1
        while os.path.exists(dest):
            dest = os.path.join(dest_dir, f"{base_name}_{i}{ext}")
            i += 1
        shutil.copy2(src, dest)
        from pathlib import Path as _Path
        kind = classify(_Path(dest))
        if kind == "video":
            try:
                make_video_thumbnail(_Path(dest), project)
            except Exception:
                pass
        return web.json_response({"ok": True, "path": dest})
    except ValueError:
        return web.json_response({"ok": False, "error": "invalid path"}, status=400)
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


class MusicMakerOneTJNode:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {},
            "optional": {
                "pipe": ("TJ_PROMPT_PIPE", {
                    "tooltip": "PromptDB pipe (TJ_NODE). Present fields override this node's settings at generation.",
                }),
            },
            "hidden": {"unique_id": "UNIQUE_ID"},
        }
    RETURN_TYPES = ("AUDIO",)
    RETURN_NAMES = ("audio",)
    FUNCTION = "get_output_audio"
    CATEGORY = " ✨ TJ_Node/Generator"
    OUTPUT_NODE = True

    def get_output_audio(self, unique_id=None, **kwargs):
        uid = str(unique_id) if unique_id else ""
        info = _music_last_audio.get(uid, {})
        try:
            filename = info.get("filename")
            if filename:
                import torchaudio
                sub = info.get("subfolder", "") or ""
                base = _get_output_dir()
                path = _safe_resolve_path(base, sub, filename)
                wav, sr = torchaudio.load(path)
                return ({"waveform": wav.unsqueeze(0), "sample_rate": sr},)
        except Exception as e:
            print(f"[MusicMaker] output slot error: {e}")
        return ({"waveform": torch.zeros((1, 2, 1)), "sample_rate": 44100},)

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        return float("nan")


class ItdaStudioOneTJNode:
    """3-lane video/audio stitch timeline — UI-only, no ComfyUI graph execution.

    Every action (import, trim, save, export) goes through the /itda_studio_one/*
    routes above and a direct ffmpeg subprocess for export, the same way ITDA's own
    export.py/stitch.py worked — this node has no RETURN_TYPES because there is
    nothing for it to hand downstream in the graph; its output is a saved project
    JSON and, on Export, a real video file written straight to output/.
    """
    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {}, "hidden": {"unique_id": "UNIQUE_ID"}}
    RETURN_TYPES = ()
    FUNCTION = "noop"
    CATEGORY = " ✨ TJ_Node/Generator"
    OUTPUT_NODE = True

    def noop(self, unique_id=None, **kwargs):
        return ()

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        return float("nan")


# ── ONE STUDIO Node Skin: colors per node kind, and a skin library shared by every node ─────────────────────────────────
# What the user set in each node's Settings > Node Skin, kept here so every browser shows the same look. The page does the work
# (web/studio_theme.js); this only stores and returns it:
#   {"nodes": {<node kind>: {title, node, highlight, roles, saved, updated}}, "skins": [{name, title, node, highlight, roles, updated}]}
# `roles` are the colors set one by one: the real (canvas) node - frame, title text, title dot - and what is inside it - text, text field, panel,
# border ...; a skin is a named copy of the colors that any node can load.
THEME_CONFIG_PATH = os.path.join(NODE_DIR, "config_theme.json")
THEME_NODE_KEYS = ("klein", "zimage", "krea2", "qwen2511", "qwen21", "sdxl", "minimax_h3", "music", "anima", "moss", "ideogram46", "itda", "ltx25", "vertex", "image_studio")
THEME_ROLE_KEYS = ("frame", "titleText", "titleDot", "text", "tWhite", "tLight", "tGray1", "tGray2", "muted", "tBrand", "bg1", "bg2", "bg3", "border", "borderH", "ok", "warn", "err")
THEME_MAX_SKINS = 40
_THEME_HEX = re.compile(r"^#[0-9A-Fa-f]{6}$")


def _theme_hex(v, default=None):
    v = str(v or "")
    return v.upper() if _THEME_HEX.match(v) else default


def _clean_roles(data):
    data = data if isinstance(data, dict) else {}
    return {k: _theme_hex(data.get(k)) for k in THEME_ROLE_KEYS if _theme_hex(data.get(k))}


def _clean_updated(v):
    try:
        return int(v or 0) or int(time.time() * 1000)
    except (TypeError, ValueError):
        return int(time.time() * 1000)


def _clean_theme(data):
    data = data if isinstance(data, dict) else {}
    out = {"title": _theme_hex(data.get("title"), "#7612DA"), "node": _theme_hex(data.get("node"), "#0B0B0B"),
           "highlight": _theme_hex(data.get("highlight"), "#7612DA"), "roles": _clean_roles(data.get("roles"))}
    saved = data.get("saved") if isinstance(data.get("saved"), dict) else {}
    out["saved"] = {}
    for key in ("colors", "title", "node", "highlight"):
        seen, keep = set(), []
        for v in (saved.get(key) if isinstance(saved.get(key), list) else []):
            v = _theme_hex(v)
            if v and v not in seen:
                seen.add(v)
                keep.append(v)
        out["saved"][key] = keep[:24]
    out["updated"] = _clean_updated(data.get("updated"))
    return out


def _clean_skin(data):
    data = data if isinstance(data, dict) else {}
    name = str(data.get("name") or "").strip()[:40]
    if not name:
        return None
    return {"name": name, "title": _theme_hex(data.get("title"), "#7612DA"), "node": _theme_hex(data.get("node"), "#0B0B0B"),
            "highlight": _theme_hex(data.get("highlight"), "#7612DA"), "roles": _clean_roles(data.get("roles")),
            "updated": _clean_updated(data.get("updated"))}


def _theme_state():
    cfg = _load_config(THEME_CONFIG_PATH)
    cfg = cfg if isinstance(cfg, dict) else {}
    nodes = cfg.get("nodes") if isinstance(cfg.get("nodes"), dict) else {}
    skins = []
    for raw in (cfg.get("skins") if isinstance(cfg.get("skins"), list) else []):
        skin = _clean_skin(raw)
        if skin:
            skins.append(skin)
    return {"nodes": {k: _clean_theme(v) for k, v in nodes.items() if k in THEME_NODE_KEYS}, "skins": skins}


@PromptServer.instance.routes.get("/tj_studio_one/theme")
async def studio_theme_get(request):
    return web.json_response({"ok": True, **_theme_state()})


@PromptServer.instance.routes.post("/tj_studio_one/theme")
async def studio_theme_post(request):
    """One of: {key, theme} (a node kind's colors), {skin} (save or replace a skin by name), {delete_skin: name}."""
    try:
        data = await request.json()
        data = data if isinstance(data, dict) else {}
        state = _theme_state()
        if "skin" in data:
            skin = _clean_skin(data.get("skin"))
            if not skin:
                return web.json_response({"ok": False, "error": "a skin needs a name"}, status=400)
            state["skins"] = [x for x in state["skins"] if x["name"].lower() != skin["name"].lower()]
            state["skins"].insert(0, skin)
            state["skins"] = state["skins"][:THEME_MAX_SKINS]
        elif "delete_skin" in data:
            name = str(data.get("delete_skin") or "").strip().lower()
            state["skins"] = [x for x in state["skins"] if x["name"].lower() != name]
        else:
            key = str(data.get("key") or "")
            if key not in THEME_NODE_KEYS:
                return web.json_response({"ok": False, "error": "unknown node kind"}, status=400)
            state["nodes"][key] = _clean_theme(data.get("theme"))
        _save_config(THEME_CONFIG_PATH, state)
        return web.json_response({"ok": True, **state})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=400)


class ImageStudioOneTJNode:
    """One node for all image models: the model tabs live in the page, each model keeps its own settings and
    result store; this node returns the result of whichever model generated last on this node."""
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {},
            "optional": {
                "prompt_override": ("STRING", {"default": "", "multiline": True, "forceInput": True,
                    "tooltip": "External prompt override — replaces the node's own prompt. Takes the text of a PromptDBLoader (TJ) or any text node wired in."}),
                "pipe": ("TJ_PROMPT_PIPE", {"tooltip": "PromptDB pipe (TJ_NODE). At generation, fields present in the pipe override this node's settings; missing fields keep the node's own values. The node's UI is never changed."}),
            },
            "hidden": {"unique_id": "UNIQUE_ID"},
        }
    RETURN_TYPES = ("IMAGE", "STRING", "STRING")
    RETURN_NAMES = ("image", "prompt", "settings")
    FUNCTION = "get_output_image"
    CATEGORY = " ✨ TJ_Node/Generator"
    OUTPUT_NODE = True

    def get_output_image(self, unique_id=None, prompt_override="", **kwargs):
        uid = str(unique_id) if unique_id else ""
        info = {}
        newest = -1.0
        for store in (_k2_last_images, _ig46_last_images, _moss_last_images, _zit_last_images, _anima_last_images, _sdxl_last_images,
                      _q21_last_images, _qe_last_images, _fk_last_images, _up_last_images):
            if uid in store and store.stamps.get(uid, 0.0) > newest:
                newest = store.stamps.get(uid, 0.0)
                info = store[uid]
        try:
            filename = info.get("filename")
            if filename:
                img_type = info.get("type", "output")
                subfolder = info.get("subfolder", "") or ""
                base = folder_paths.get_output_directory() if img_type == "output" else folder_paths.get_input_directory()
                path = _safe_resolve_path(base, subfolder, filename)
                img = Image.open(path).convert("RGB")
                arr = np.array(img).astype(np.float32) / 255.0
                return (torch.from_numpy(arr)[None,], *_run_outputs(info))
        except Exception as e:
            print(f"[ImageStudioOne] output slot error: {e}")
        return (torch.zeros((1, 64, 64, 3), dtype=torch.float32), *_run_outputs(info))

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        return float("nan")


NODE_CLASS_MAPPINGS = {
    "TJ_RTXDeblur":                TJ_RTXDeblur,
    "TJH3VideoDecode": TJH3VideoDecode,
    "Flux2KleinOneTJNode":         Flux2KleinOneTJNode,
    "ZImageTurboOneNode":          ZImageTurboOneNode,
    "Krea2OneTJNode":              Krea2OneTJNode,
    "QwenImageEdit2511OneTJNode":  QwenImageEdit2511OneTJNode,
    "QwenImage21OneTJNode":        QwenImage21OneTJNode,
    "SDXLOneTJNode":               SDXLOneTJNode,
    "MiniMaxH3OneTJNode":          MiniMaxH3OneTJNode,
    "MusicMakerOneTJNode":         MusicMakerOneTJNode,
    "TJStudioOneTextOutput":       TJStudioOneTextOutput,
    "AnimaOneTJNode":              AnimaOneTJNode,
    "MossImageOneTJNode":          MossImageOneTJNode,
    "Ideogram46OneTJNode":         Ideogram46OneTJNode,
    "ItdaStudioOneTJNode":         ItdaStudioOneTJNode,
    "ImageStudioOneTJNode":        ImageStudioOneTJNode,
}
NODE_DISPLAY_NAME_MAPPINGS = {
    "TJH3VideoDecode": "H3 Video Decode (TJ)",
    "Flux2KleinOneTJNode":         "Flux.2 Klein ONE STUDIO (TJ)",
    "ZImageTurboOneNode":          "Z-Image ONE STUDIO (TJ)",
    "Krea2OneTJNode":              "Krea 2 ONE STUDIO (TJ)",
    "QwenImageEdit2511OneTJNode":  "Qwen Image Edit 2511 ONE STUDIO (TJ)",
    "QwenImage21OneTJNode":        "QWEN IMAGE 2.1 ONE STUDIO (TJ)",
    "SDXLOneTJNode":               "SDXL ONE STUDIO (TJ)",
    "MiniMaxH3OneTJNode":          "MiniMax H3 ONE STUDIO (TJ)",
    "MusicMakerOneTJNode":         "MusicMaker ONE STUDIO (TJ)",
    "TJ_RTXDeblur":                "RTX Deblur (TJ)",
    "TJStudioOneTextOutput":       "TJ Studio ONE — Text Output",
    "AnimaOneTJNode":              "Anima ONE STUDIO (TJ)",
    "MossImageOneTJNode":          "Moss Image ONE STUDIO (TJ)",
    "Ideogram46OneTJNode":         "Ideogram 4.6 ONE STUDIO (TJ)",
    "ItdaStudioOneTJNode":         "ITDA ONE STUDIO (TJ)",
    "ImageStudioOneTJNode":        "Image Studio ONE (TJ)",
}


# -- LTX 2.5 Director (GPL-3.0, derived from CGlide's LTX-2.5-Director) -- real copied code in
# ltx25_studio_backend/director/, node keys *TJ25. See LICENSE / THIRD_PARTY_NOTICES.md.
from .ltx25_studio_backend.director import NODE_CLASS_MAPPINGS as _LTX25_NODES, NODE_DISPLAY_NAME_MAPPINGS as _LTX25_NAMES
NODE_CLASS_MAPPINGS.update(_LTX25_NODES)
NODE_DISPLAY_NAME_MAPPINGS.update(_LTX25_NAMES)


# -- LTX 2.5 ONE STUDIO (TJ) ------------------------------------------------------
# H3-style studio for the LTX 2.5 Director nodes above. Generic routes (models, node
# availability, vram, thumbs, media/video info, stitch, LLM) are the H3 ones; only what
# is bound to this node's own output folder / config lives here.
LTX25_CONFIG_PATH = os.path.join(NODE_DIR, 'config_ltx25.json')
LTX25_SUBFOLDER = "one_ltx25"
PROMPT_TEMPLATE_POOLS["ltx25"] = os.path.join(NODE_DIR, 'templates_prompt_ltx25.json')
_ltx25_last: dict = {}

PromptServer.instance.routes.get("/ltx25_one/gallery")(_make_gallery_handler(LTX25_SUBFOLDER, "ltx25"))
PromptServer.instance.routes.get("/ltx25_one/videos")(_make_video_list_handler(LTX25_SUBFOLDER))
PromptServer.instance.routes.post("/ltx25_one/save_meta")(_make_save_meta_handler("ltx25"))
PromptServer.instance.routes.post("/ltx25_one/update_meta")(_make_update_meta_handler("ltx25"))
PromptServer.instance.routes.get("/ltx25_one/meta")(_make_meta_get_handler())
PromptServer.instance.routes.post("/ltx25_one/open_folder")(_make_open_folder_handler())
PromptServer.instance.routes.post("/ltx25_one/delete")(_make_delete_handler("ltx25"))
PromptServer.instance.routes.post("/ltx25_one/rename")(_make_rename_handler("ltx25"))
PromptServer.instance.routes.post("/ltx25_one/discard_input")(_make_discard_input_handler("ltx25"))
PromptServer.instance.routes.post("/ltx25_one/copy_to_input")(_make_copy_to_input_handler("ltx25"))
PromptServer.instance.routes.get("/ltx25_one/lora_triggers")(_make_lora_triggers_handler())

# Defaults the UI reads back. The model picks fall back to the LTX 2.5 set already saved
# for the H3 studio's LTX Upscale mode, so a machine set up for that works here at once.
LTX25_CONFIG_DEFAULTS = {
    "stage2_sigmas": "0.85, 0.7250, 0.4219, 0.0", "cfg": 1.0,
    "distilled_lora": "", "distilled_lora_strength": 0.5, "distilled_lora_on": False,
}
LTX25_H3_FALLBACK = ("ltx_unet", "ltx_clip", "ltx_vae_video", "ltx_vae_audio", "ltx_latent_upscaler", "ltx_tiny_vae")


# The LTX studio's settings file starts as a copy of the H3 studio's LLM / vision / LTX model settings, so a
# machine already set up for H3 works at once; from then on the two are independent.
LTX25_SEED_PREFIXES = ("h3_", "native_", "ltx_", "vision_source")


@PromptServer.instance.routes.get("/ltx25_one/config")
async def ltx25_get_config(request):
    if not os.path.isfile(LTX25_CONFIG_PATH):
        h3 = _load_config(MMH3_CONFIG_PATH)
        _save_config(LTX25_CONFIG_PATH, {k: v for k, v in h3.items() if k.startswith(LTX25_SEED_PREFIXES)})
    cfg = _load_config(LTX25_CONFIG_PATH)
    h3 = _load_config(MMH3_CONFIG_PATH)
    for key in LTX25_H3_FALLBACK:
        if not cfg.get(key):
            cfg[key] = h3.get(key, "")
    out = _mmh3_config_response(cfg, LTX25_SUBFOLDER, "LTX25")
    out.update({k: cfg.get(k, v) for k, v in LTX25_CONFIG_DEFAULTS.items()})
    return web.json_response(out)


LTX25_CORE_NODES = [
    "LTXDirectorTJ25", "LTXDirectorGuideTJ25", "LTXDirectorCropGuidesTJ25", "LTXVConditioning", "LTXVConcatAVLatent",
    "LTXVSeparateAVLatent", "LTXVLatentUpsampler", "LTXVAudioVAEDecode", "LatentUpscaleModelLoader", "ConditioningZeroOut",
    "SamplerCustomAdvanced", "CFGGuider", "BasicScheduler", "ManualSigmas", "RandomNoise", "KSamplerSelect",
]
LTX25_OPTIONAL_NODES = [
    "VHS_VideoCombine", "CreateVideo", "SaveVideo", "UnetLoaderGGUF", "TJ_LTX25ClipLoaderGGUF", "LTXVChunkFeedForward",
    "LTX2MemoryEfficientSageAttentionPatch", "PathchSageAttentionKJ", "ModelPreviewOverrideKJ", "ModelAttentionBackend",
    "SolAttnPatch", "TJ_FreeTextEncoderVRAM", "TJ_RTXDeblur",
    # gallery upscale / interpolate / resize and the Postprocess mode check these by name (graph_builder_ltx25.js,
    # ui_gallery_ltx25.js); with them missing here every one of those threw "... is not installed" on a machine that had them
    "RTXVideoSuperResolution", "FlashVSRInitPipe", "FlashVSRNodeAdv", "RIFEInterpolation", "TJ_VideoResize",
    "TJ_NODE_RTXVSR", "TJ_NODE_RTXDenoise", "TJ_SkinRetouch", "TJ_MotionSmooth", "TJ_FilmGrain", "GLSLShader", "SplitImageWithAlpha",
]


@PromptServer.instance.routes.get("/ltx25_one/node_availability")
async def ltx25_node_availability(request):
    import nodes as comfy_nodes
    avail = {n: (n in comfy_nodes.NODE_CLASS_MAPPINGS) for n in LTX25_CORE_NODES + LTX25_OPTIONAL_NODES}
    return web.json_response({
        "ok": True, "available": avail,
        "core_ok": all(avail[n] for n in LTX25_CORE_NODES),
        "missing_core": [n for n in LTX25_CORE_NODES if not avail[n]],
        "missing_optional": [n for n in LTX25_OPTIONAL_NODES if not avail[n]],
    })


@PromptServer.instance.routes.post("/ltx25_one/config")
async def ltx25_save_config(request):
    try:
        patch = await request.json()
        if not isinstance(patch, dict):
            return web.json_response({"ok": False, "error": "invalid payload"}, status=400)
        cfg = _load_config(LTX25_CONFIG_PATH)
        cfg.update(patch)
        _save_config(LTX25_CONFIG_PATH, cfg)
        return web.json_response({"ok": True})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)


@PromptServer.instance.routes.post("/ltx25_one/set_last_image")
async def ltx25_set_last_image(request):
    data = await request.json()
    uid = str(data.get("unique_id", ""))
    if uid:
        rec = _ltx25_last.setdefault(uid, {})
        if "image" in data:
            nxt = data.get("image", {})
            _mmh3_drop_stale_last_frame(rec.get("image"), nxt)
            rec["image"] = nxt
        if "video_path" in data:
            rec["video_path"] = data.get("video_path", "")
    return web.json_response({"ok": True})


class LTX25OneTJNode:
    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {}, "optional": {}, "hidden": {"unique_id": "UNIQUE_ID"}}
    RETURN_TYPES = ("IMAGE", "STRING")
    RETURN_NAMES = ("last_frame", "video_path")
    FUNCTION = "get_output"
    CATEGORY = " ✨ TJ_Node/Generator"
    OUTPUT_NODE = True

    def get_output(self, unique_id=None, **kwargs):
        rec = _ltx25_last.get(str(unique_id) if unique_id else "", {})
        video_path = rec.get("video_path", "") or ""
        info = rec.get("image", {}) or {}
        try:
            filename = info.get("filename")
            if filename:
                base = folder_paths.get_output_directory() if info.get("type", "output") == "output" else folder_paths.get_input_directory()
                sub = info.get("subfolder", "") or ""
                path = _safe_resolve_path(base, sub, filename)
                arr = np.array(Image.open(path).convert("RGB")).astype(np.float32) / 255.0
                return (torch.from_numpy(arr)[None,], video_path)
        except Exception as e:
            print(f"[LTX25] output slot error: {e}")
        return (torch.zeros((1, 64, 64, 3), dtype=torch.float32), video_path)

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        return float("nan")


NODE_CLASS_MAPPINGS["LTX25OneTJNode"] = LTX25OneTJNode
NODE_DISPLAY_NAME_MAPPINGS["LTX25OneTJNode"] = "LTX 2.5 ONE STUDIO (TJ)"


# The LTX studio UI is derived from the H3 one and calls the same helper routes (models, thumbs,
# media/video info, stitch, LLM, prompt sets, ...). Serve every /minimax_h3_one route that has no
# /ltx25_one counterpart of its own under the new prefix too.
_ltx25_paths = {getattr(_r, "path", "") for _r in PromptServer.instance.routes}
for _r in list(PromptServer.instance.routes):
    _p = getattr(_r, "path", "")
    if _p.startswith("/minimax_h3_one/") and "/ltx25_one/" + _p[len("/minimax_h3_one/"):] not in _ltx25_paths:
        PromptServer.instance.routes.route(_r.method, "/ltx25_one/" + _p[len("/minimax_h3_one/"):], **_r.kwargs)(_r.handler)
