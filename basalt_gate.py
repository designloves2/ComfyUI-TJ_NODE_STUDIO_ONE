"""Takes the GPU over from a local Basalt LLM server for a generation or another local LLM, and gives it back afterwards.

Only the model leaves; Basalt itself keeps taking requests, so another program (a coding agent ...) can still use it: its request
loads the model again. POST /pause would answer such a program with 503 until our /wake.
  POST /v1/unload {}  the model leaves the VRAM; 409 = an answer is still being written, nothing has changed
  POST /v1/load {}    the model is loaded again; 409 = a request is running, so it is back already

Off until it is switched on in the settings (config_basalt.json). An answer that is being written is never cut off.
The wake waits until ComfyUI has been idle for WAKE_AFTER seconds, so the clips of one job do not reload the model in between."""
import asyncio
import logging
import os
import sys
import time
from urllib.parse import urlsplit

import aiohttp

DEFAULTS = {"enabled": False, "url": "http://127.0.0.1:8080", "key_file": ""}
WAIT_FREE = 90.0        # how long a generation waits for a running answer (a proxy in front gives up at about 100 s)
WAKE_AFTER = 60.0
LOCAL = ("127.0.0.1", "localhost", "::1")
TAG = "[TJ_STUDIO_ONE] basalt:"
LINE_EVENT = "tj_local_llm_idle"      # the main pack's event: what the line at the bottom of a page says about a local LLM server


def clean_url(url):
    """The server's address without a path, or "" when it is not on this PC. The key file's text is sent there, so no other host."""
    try:
        u = urlsplit(str(url or "").strip())
        port = f":{u.port}" if u.port else ""
    except ValueError:
        return ""
    if u.scheme not in ("http", "https") or u.hostname not in LOCAL or u.username:
        return ""
    return f"{u.scheme}://{'[::1]' if u.hostname == '::1' else u.hostname}{port}"


def same_server(a, b):
    def key(x):
        try:
            u = urlsplit(clean_url(x))
            return u.port or (443 if u.scheme == "https" else 80) if u.hostname else None
        except ValueError:
            return None
    return key(a) is not None and key(a) == key(b)


def read_key(path):
    path = str(path or "").strip().strip('"')
    if not path:
        return ""
    with open(path, "r", encoding="utf-8-sig") as f:
        return f.readline(512).strip()


def key_for(base, cfg):
    """Basalt's API key for a Connect Custom call to `base`, "" when `base` is another server or no key file was given.
    The switch does not matter here: it is about the GPU, and turning it off must not lock Prompt Enhance out of Basalt."""
    if not cfg.get("key_file") or not same_server(base, cfg.get("url") or DEFAULTS["url"]):
        return ""
    try:
        return read_key(cfg.get("key_file"))
    except (OSError, ValueError):
        return ""


def core_mode():
    """The main pack's "Local LLM idle mode" (ComfyUI-TJ_NODE, core/local_llm_idle.py), None without it. It unloads the local
    LLM servers before every job of ComfyUI, whoever sent it, and loads them again 60 s after the last one."""
    for name, module in list(sys.modules.items()):
        if name.endswith("core.local_llm_idle"):
            mode = getattr(module, "idle_mode", None)
            if all(hasattr(mode, a) for a in ("held", "idle", "restore")):
                return mode
    return None


class BasaltHold:
    def __init__(self, load, save, idle, notify=lambda state: None, leave=None, wait_free=WAIT_FREE, wake_after=WAKE_AFTER, step=1.0,
                 core=core_mode, show=lambda line: None):
        self.load, self.save, self.idle, self.notify = load, save, idle, notify
        self.leave = leave          # async: ComfyUI takes its own models out of the VRAM
        self.wait_free, self.wake_after, self.step = wait_free, wake_after, step
        self.takes = 0              # counts the jobs that took the GPU, so a wake that a newer job overtook does not end the hold
        self.used = 0.0             # when a generation last came by
        self.watcher = None
        self.waking = None
        self.core, self.show = core, show
        self.now = {"state": "off"}
        self.giving_back = 0        # LLM calls that wait for the main pack to load their server again

    def config(self):
        saved = self.load() or {}
        cfg = {k: (saved[k] if isinstance(saved.get(k), type(v)) else v) for k, v in DEFAULTS.items()}
        cfg["held"] = str(saved.get("held") or "")     # the address whose model this pack unloaded: survives a restart of ComfyUI
        cfg["held_by"] = str(saved.get("held_by") or "")      # "unload"; "" with an address = paused by v1.102.6 or older, needs /wake
        return cfg

    def set(self, patch):
        cfg = self.config()
        if any(cfg.get(k) != v for k, v in patch.items()):
            cfg.update(patch)
            self.save(cfg)
        return cfg

    def _core_has(self, base):
        mode = self.core()
        return mode is not None and any(same_server(base, h.get("base")) for h in list(mode.held.values()))

    def _say(self, state, tell=True, **more):
        """The same states as the main pack: unloading, waiting, held, countdown, loading, loaded, retry, off."""
        if state == self.now["state"]:
            return
        self.now = {"state": state, "since": time.monotonic(), "server": "basalt", "label": "Basalt", **more}
        if tell:
            self.show(self._line())

    def _line(self):
        now = dict(self.now)
        return {**now, "elapsed": round(time.monotonic() - now.pop("since", time.monotonic()), 1)}

    def line(self):
        """What a page that has just been opened shows: the main pack's line while it is at work, else ours."""
        try:
            main = self.core().line()
            if main.get("state") not in ("off", "loaded"):
                return main
        except Exception:                          # no main pack, or one without a line
            pass
        return self._line()

    def _key(self, cfg):
        return read_key(cfg["key_file"])

    async def _call(self, base, path, cfg, body=None, total=30.0):
        """(status, answer); status 0 = nothing is running at the address."""
        key = self._key(cfg) if body is not None else ""
        headers = {"Authorization": f"Bearer {key}"} if key else {}
        timeout = aiohttp.ClientTimeout(total=total, sock_connect=1.0)
        try:
            async with aiohttp.ClientSession(timeout=timeout) as s:
                async with (s.get(base + path) if body is None else s.post(base + path, json=body, headers=headers)) as r:
                    try:
                        data = await r.json(content_type=None)
                    except ValueError:
                        data = None
                    return r.status, data if isinstance(data, dict) else {}
        except (aiohttp.ClientConnectorError, aiohttp.ServerTimeoutError):
            return 0, {}

    async def running(self):
        """Is a Basalt server answering at the address?"""
        cfg = self.config()
        base = clean_url(cfg["url"])
        try:
            status, d = await self._call(base, "/health", cfg, total=2.0) if base else (0, {})
        except (aiohttp.ClientError, asyncio.TimeoutError, OSError):
            return False
        return bool(status) and d.get("service") == "basalt"

    async def _health(self, base, cfg):
        """Basalt's GET /health, None when it is not running or another program has the port."""
        try:
            status, health = await self._call(base, "/health", cfg, total=5.0)
        except asyncio.TimeoutError:       # ComfyUI itself can stand still that long just after its start: ask once more
            status, health = await self._call(base, "/health", cfg, total=15.0)
        return health if status and health.get("service") == "basalt" else None

    async def acquire(self):
        """Before anything that needs the VRAM: "" when it is free of Basalt, else why the work cannot start."""
        cfg = self.config()
        base = clean_url(cfg["url"])
        if not cfg["enabled"] or not base:
            return ""
        end, told, rounds = time.monotonic() + self.wait_free, False, 0
        self.takes += 1
        self.used = time.monotonic()
        try:
            health = await self._health(base, cfg)
            if health is None:
                return ""
            tell = not self._core_has(base)        # the main pack has a line for it already
            if not (health.get("loaded") or health.get("loading") or self.waking):
                if cfg["held"]:
                    self._say("held", tell)
                return ""                          # nothing in the VRAM: whoever unloaded it also decides when it comes back
            self._say("unloading", tell)
            while True:
                self.takes += 1
                self.used = time.monotonic()
                status, d = await self._call(base, "/v1/unload", cfg, {}, total=60.0)
                if status == 0:
                    return ""
                if status in (401, 403):
                    return ("basalt가 API 키를 거부했습니다. 설정 > LLM 의 Basalt 항목에서 API 키 파일을 확인하세요. / "
                            "Basalt refused the API key - check the key file in Settings > LLM.")
                if status not in (200, 409):
                    return f"basalt의 모델을 내리지 못했습니다 (HTTP {status}). / Basalt could not unload its model (HTTP {status})."
                if status == 200:
                    if not health.get("paused") and not same_server(self.config()["held"], base):
                        self.set({"held": base, "held_by": "unload"})      # paused by someone else: they wake it themselves
                    self.watch()
                    rounds += 1
                    if d.get("status") == "unloaded" and rounds < 8 and ((await self._health(base, cfg)) or {}).get("loaded"):
                        continue                   # a server with several models at once unloads one per call
                    self._say("held" if self.config()["held"] else "off", tell)
                    return ""
                if time.monotonic() >= end:
                    return ("basalt가 아직 답변 중입니다. 답변이 끝난 뒤 다시 시도하세요. / "
                            "Basalt is still writing an answer - try again when it finishes.")
                if not told:
                    told = True
                    self.notify("waiting")
                    self._say("waiting", tell)
                await asyncio.sleep(self.step)
        except (aiohttp.ClientError, asyncio.TimeoutError) as e:      # before OSError: some of these are one too
            return f"basalt가 응답하지 않습니다 ({type(e).__name__}). / Basalt does not answer."
        except (OSError, ValueError) as e:
            return f"basalt API 키 파일을 읽지 못했습니다: {getattr(e, 'strerror', None) or type(e).__name__} / The Basalt API key file could not be read."
        finally:
            if told:
                self.notify("done")
            if self.now["state"] in ("unloading", "waiting"):      # it did not work out
                self._say("held" if self.config()["held"] else "off")

    async def wake(self):
        """Basalt gets its model back; True when nothing is held any more. One call at a time: it lasts as long as the model loads."""
        if self.waking is None:
            self.waking = asyncio.ensure_future(self._wake())
            self.waking.add_done_callback(lambda _: setattr(self, "waking", None))
        return await asyncio.shield(self.waking)

    async def _wake(self):
        cfg = self.config()
        if not cfg["held"]:
            return True
        mark, tell = self.takes, not self._core_has(cfg["held"])
        try:
            if self.leave:
                await self.leave()         # never two models at once: ours are out before Basalt loads its own
            if mark == self.takes:
                await self.core_gives_back(cfg["held"])
            if mark != self.takes:
                return False
            health, path = await self._health(cfg["held"], cfg), "/wake"
            if health is None:
                status, d = 0, {}          # it was closed: a new start loads its model by itself
            elif cfg["held_by"] == "unload" and (health.get("loaded") or health.get("paused")):
                status, d = 200, {}        # another program loaded it meanwhile, or paused it and wakes it itself
            else:
                if cfg["held_by"] == "unload":
                    path = "/v1/load"
                self._say("loading", tell)
                status, d = await self._call(cfg["held"], path, cfg, {}, total=600.0)
                if status == 409 and path == "/v1/load":
                    status = 200           # a request is running: it has loaded the model
        except (OSError, ValueError, aiohttp.ClientError, asyncio.TimeoutError) as e:
            logging.warning("%s loading the model again failed: %s", TAG, type(e).__name__)
            if mark == self.takes:
                self._say("retry")
            return False
        if mark != self.takes:
            return False                   # the next generation has taken the GPU again
        if status in (0, 200):
            self.set({"held": "", "held_by": ""})
            there = bool(status) and not (cfg["held_by"] == "unload" and health.get("paused"))
            self._say("loaded" if there else "off", tell)
            logging.info("%s %s", TAG, "has its model again" if there else "paused by another program" if status else "not running any more")
            return True
        if status != 409:                  # 409: an answer is still being written
            logging.warning("%s %s answered HTTP %s %s", TAG, path, status, d.get("status") or "")
        self._say("retry")
        return False

    def join_core(self):
        """The main pack looks at the queue only: it must not load a server again while one of our LLM calls has the GPU."""
        mode = self.core()
        if mode is not None:
            queue_idle = mode.idle
            mode.idle = lambda: queue_idle() and bool(self.giving_back or self.idle())

    async def core_gives_back(self, base):
        """A server the main pack keeps unloaded is loaded again by it, now. It does one thing at a time, so two wakes never meet
        (Basalt refuses the second one while it loads)."""
        if not self._core_has(base):
            return
        try:
            await asyncio.to_thread(self.core().restore)
        except Exception as e:                     # the call itself then tells what is wrong
            logging.warning("%s the main pack could not load it again: %s", TAG, type(e).__name__)

    async def before_llm(self, base, ours=True):
        """Before one of our own GPU LLM calls. `base` = its Connect Custom address, empty for GGUF / ComfyUI native.
        Basalt itself needs its model and the room for it; any other model on this PC needs the VRAM; a server elsewhere does not.
        `ours` = the call comes from one of this pack's nodes; Basalt leaves the GPU for those only."""
        if base:
            self.giving_back += 1                  # this call is the reason, so it does not count as using the GPU
            try:
                await self.core_gives_back(base)
            finally:
                self.giving_back -= 1
        cfg = self.config()
        if base and same_server(base, cfg["held"] or cfg["url"]):
            if cfg["held"]:
                await self.wake()
            elif cfg["enabled"] and self.leave:        # unloaded by itself (idle) or by another program: this call loads it
                try:
                    health = await self._health(clean_url(base), cfg)
                except (aiohttp.ClientError, asyncio.TimeoutError, OSError):
                    health = None
                if health and not (health.get("loaded") or health.get("loading")):
                    await self.leave()
            return ""
        return "" if not ours or (base and not clean_url(base)) else await self.acquire()

    def watch(self):
        if self.watcher is None or self.watcher.done():
            self.watcher = asyncio.ensure_future(self._watch())

    async def _watch(self):
        self.used, pause = time.monotonic(), 5 * self.step
        while True:
            await asyncio.sleep(self.step)
            cfg = self.config()
            if not cfg["held"]:
                return
            if not self.idle():
                self.used = time.monotonic()
                if self.now["state"] == "countdown":
                    self._say("held", not self._core_has(cfg["held"]))
            elif not cfg["enabled"] or time.monotonic() - self.used >= self.wake_after:
                if not await self.wake():
                    await asyncio.sleep(pause)            # a model that cannot load now is not started over and over
                    pause = min(2 * pause, 60 * self.step)
            elif self.now["state"] in ("held", "off"):
                self._say("countdown", not self._core_has(cfg["held"]), seconds=round(self.wake_after - (time.monotonic() - self.used)))


def public(cfg):
    return {k: cfg[k] for k in DEFAULTS} | {"paused": bool(cfg["held"])}


def install(server, load, save, idle):
    """The hold for the gate, its settings routes, and the wake that a restart of ComfyUI left over."""
    from aiohttp import web

    async def leave():
        import comfy.model_management as mm
        if not mm.current_loaded_models:
            return
        server.prompt_queue.set_flag("unload_models", True)       # done by ComfyUI's own worker, between jobs
        for _ in range(60):
            await asyncio.sleep(0.25)
            if not mm.current_loaded_models:
                await asyncio.sleep(0.5)                          # the worker empties the CUDA cache right after
                return

    hold = BasaltHold(load, save, idle, notify=lambda state: server.send_sync("tj_basalt", {"state": state}), leave=leave,
                      show=lambda line: server.send_sync(LINE_EVENT, line))

    @server.routes.get("/tj_shared/basalt")
    async def basalt_get(request):
        cfg = hold.config()
        return web.json_response(public(cfg) | {"running": await hold.running(), "line": hold.line()})   # the page hides the row on a PC without Basalt

    @server.routes.post("/tj_shared/basalt")
    async def basalt_set(request):
        try:
            data = await request.json()
        except ValueError:
            data = None
        if not isinstance(data, dict):
            return web.json_response({"ok": False, "error": "bad request"}, status=400)
        patch = {k: v for k, v in data.items() if k in DEFAULTS and isinstance(v, type(DEFAULTS[k]))}
        if "url" in patch:
            patch["url"] = clean_url(patch["url"])
            if not patch["url"]:
                return web.json_response({"ok": False, "error": "이 PC의 주소만 쓸 수 있습니다 (예: http://127.0.0.1:8080). / Only an address on this PC."})
        if patch.get("key_file") and not os.path.isfile(patch["key_file"].strip().strip('"')):
            return web.json_response({"ok": False, "error": "API 키 파일이 없습니다. / The API key file does not exist."})
        cfg = hold.set(patch)
        server.send_sync("tj_basalt", {"state": "config", "config": public(cfg)})
        return web.json_response({"ok": True, "config": public(cfg)})

    async def left_over(app):
        hold.join_core()
        if hold.config()["held"]:
            hold.watch()

    server.app.on_startup.append(left_over)
    return hold
