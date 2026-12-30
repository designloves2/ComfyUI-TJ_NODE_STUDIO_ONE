"""Keeps a local LLM and image / video generation off the GPU at the same time (16 GB cards hang on both).

One aiohttp middleware on the ComfyUI server, so it covers this pack's nodes, the web app and Canvers alike:
  - LLM request while another LLM runs, or while ComfyUI is generating  -> refused
  - translation in the same situation                                    -> waits its turn
  - POST /prompt while an LLM runs                                       -> refused (waits if only translations run)
  - generation on top of generation                                      -> queued as always
Only Open Router and the Vertex proxy are not limited (user's rule); every other backend, any Connect Custom
address included, counts as GPU.
A Basalt LLM server on this PC is told to leave the GPU before a generation or a local LLM starts from
one of this pack's nodes or its web apps (basalt_gate.py, when switched on). Their pages mark those requests with the header
X-TJ-Node, or with ?tj_node=1 where the page is on another address (ComfyUI's CORS answer does not allow a new header)."""
import asyncio
import logging
import os
import threading
import time

from aiohttp import web

IDLE_GRACE = 15.0       # a finished render leaves the queue a moment after the page hears about it
TRANSLATE_WAIT = 1800.0
BUSY_LLM = ("LLM이 실행 중입니다. 끝난 뒤 다시 시도하세요. / An LLM is running - try again when it finishes.")
BUSY_GEN = ("생성이 진행 중입니다. 끝난 뒤 LLM을 실행하세요. / A generation is running - run the LLM when it finishes.")

# path suffix -> which body field carries the Connect Custom address
_BACKEND_ROUTES = {          # backend chosen by body["backend"]
    "/tj_studio_one/llm/enhance": "custom_base",
    "/tj_studio_one/llm/image_to_prompt": "custom_base",
    "/tj_studio_one/llm/h3_image_write": "custom_base",
}
_CUSTOM_SUFFIXES = ("/llm/custom_write_brief", "/llm/custom_analyze")   # always Connect Custom: body["base_url"]
_CHAT = "/tj_shared/custom_llm/chat"                                    # the same for an app server; role "translate" waits its turn
_MUSIC = "/music_one/llm/run"
_TRANSLATE = "/tj_shared/translate_llm"


def ours(request):
    return bool(request.headers.get("X-TJ-Node") or request.query.get("tj_node"))


class WorkerHold:
    """Keeps ComfyUI's prompt worker from cleaning the VRAM while an LLM runs inside this process (GGUF, ComfyUI native).

    Between jobs that thread unloads models (/free) and empties the CUDA cache, up to 10 s after the last job. An LLM route
    works in another thread; the clean-up falling into it broke CUDA graph capture until the next restart, or closed ComfyUI.
    The worker asks the queue for its flags right before every clean-up, so it is held there and cleans up afterwards."""

    def __init__(self):
        self.cond = threading.Condition()
        self.holders = 0
        self.cleaning = False

    def attach(self, queue):
        get, get_flags = queue.get, queue.get_flags

        def held_get_flags(reset=True):
            if not reset:
                return get_flags(reset)
            with self.cond:
                while self.holders:
                    self.cond.wait(1.0)
                self.cleaning = True
            try:
                asyncio.get_running_loop().call_soon(self._cleaned)      # runs when the worker waits again: the clean-up is over
            except RuntimeError:
                pass                                                     # an older ComfyUI without that loop: its next get()
            return get_flags(reset)

        def next_job(*args, **kwargs):
            self._cleaned()
            return get(*args, **kwargs)

        queue.get, queue.get_flags = next_job, held_get_flags

    def _cleaned(self):
        self.cleaning = False

    async def __aenter__(self):
        with self.cond:
            self.holders += 1
        end = time.monotonic() + 30.0
        while self.cleaning and time.monotonic() < end:
            await asyncio.sleep(0.05)

    async def __aexit__(self, *exc):
        with self.cond:
            self.holders -= 1
            self.cond.notify_all()


class LlmGpuGate:
    def __init__(self, queue_busy, music_config=lambda: {}, default_backend=lambda: "custom",
                 translate_config=lambda: {}, remote_bases=lambda: (), idle_grace=IDLE_GRACE):
        self.in_queue = queue_busy
        self.starting = 0         # generations on their way into the queue (waiting for Basalt to leave the GPU)
        self.basalt = None        # basalt_gate.BasaltHold
        self.worker = WorkerHold()
        self.music_config, self.default_backend = music_config, default_backend
        self.translate_config, self.remote_bases = translate_config, remote_bases
        self.idle_grace = idle_grace
        self.running = 0          # GPU LLM calls in progress
        self.translating = 0      # how many of them are translations

    def queue_busy(self):
        return bool(self.starting or self.in_queue())

    def idle(self):
        return not (self.running or self.queue_busy())

    def _uses_gpu(self, backend, custom_base):
        backend = (backend or "").lower()
        if backend == "openrouter":
            return False
        if backend == "custom":
            base = str(custom_base or "").strip()
            if not base:
                return False          # nothing to call: the route reports it
            remote = tuple(self.remote_bases())
            return not (remote and base.rstrip("/").startswith(remote))
        return True               # GGUF / llama.cpp, ComfyUI native

    async def classify(self, request, path):
        """None = not a GPU LLM call, else "llm" or "translate"."""
        if path == _TRANSLATE:
            cfg = self.translate_config()
            backend = cfg.get("backend")
            if backend == "native":        # runs in the page through /prompt
                return None
            if backend == "custom":
                request["tj_llm_base"] = cfg.get("custom_base")
            return "translate" if self._uses_gpu(backend, cfg.get("custom_base")) else None
        suffix = next((s for s in _BACKEND_ROUTES if path == s), None)
        custom = path == _CHAT or path.endswith(_CUSTOM_SUFFIXES)
        if not (suffix or custom or path == _MUSIC):
            return None
        try:
            body = await request.json()
        except Exception:
            return None               # let the route report the bad request
        if custom:
            request["tj_llm_base"] = body.get("base_url")
            if not self._uses_gpu("custom", body.get("base_url")):
                return None
            return "translate" if path == _CHAT and body.get("role") == "translate" else "llm"
        if path == _MUSIC:
            cfg = self.music_config()
            backend = body.get("backend") or cfg.get("llm_backend") or self.default_backend()
            base = body.get("custom_base") or cfg.get("llm_custom_base")
            if str(backend).lower() == "custom":
                request["tj_llm_base"] = base
            return "llm" if self._uses_gpu(backend, base) else None
        if str(body.get("backend")).lower() == "custom":
            request["tj_llm_base"] = body.get(_BACKEND_ROUTES[suffix])
        return "llm" if self._uses_gpu(body.get("backend"), body.get(_BACKEND_ROUTES[suffix])) else None

    async def _wait(self, blocked, seconds):
        end = time.monotonic() + seconds
        while blocked():
            if time.monotonic() >= end:
                return False
            await asyncio.sleep(0.25)
        return True

    async def handle(self, request, handler):
        if request.method != "POST":
            return await handler(request)
        path = request.path[4:] if request.path.startswith("/api/") else request.path
        if path == "/prompt":
            # a background translation is short: let it finish instead of failing the Generate behind it
            await self._wait(lambda: self.running and self.running == self.translating, TRANSLATE_WAIT)
            if self.running:
                return web.json_response({"error": {"type": "llm_busy", "message": BUSY_LLM, "details": ""},
                                          "node_errors": {}}, status=400)
            self.starting += 1
            try:
                refused = await self.basalt.acquire() if self.basalt and ours(request) else ""
                if refused:
                    return web.json_response({"error": {"type": "basalt_busy", "message": refused, "details": ""},
                                              "node_errors": {}}, status=400)
                return await handler(request)
            finally:
                self.starting -= 1
        kind = await self.classify(request, path)
        if kind is None:
            return await handler(request)
        if kind == "translate":
            gone = lambda: request.transport is None      # page closed or reloaded, or the caller gave up: nobody reads the answer
            free = await self._wait(lambda: not gone() and (self.running or self.queue_busy()), TRANSLATE_WAIT)
            if gone():
                return web.Response(status=499)
            if not free:
                return web.json_response({"ok": False, "error": BUSY_GEN})
        else:
            if self.running:
                return web.json_response({"ok": False, "error": BUSY_LLM})
            if not await self._wait(self.queue_busy, self.idle_grace):
                return web.json_response({"ok": False, "error": BUSY_GEN})
            if self.running:          # someone else started while we waited
                return web.json_response({"ok": False, "error": BUSY_LLM})
        translate = 1 if kind == "translate" else 0
        self.running += 1
        self.translating += translate
        try:
            refused = (await self.basalt.before_llm(request.get("tj_llm_base"), ours(request))
                       if self.basalt else "")
            if refused:
                return web.json_response({"ok": False, "error": refused})
            if request.get("tj_llm_base") is not None:      # Connect Custom: the model is in another program
                return await handler(request)
            async with self.worker:
                return await handler(request)
        finally:
            self.running -= 1
            self.translating -= translate


def install():
    """Adds the gate to the running ComfyUI server (call at import, before the server starts)."""
    from server import PromptServer
    from . import nodes

    def queue_busy():
        running, pending = PromptServer.instance.prompt_queue.get_current_queue_volatile()
        return bool(running or pending)

    def remote_bases():
        try:
            from .vertex_studio_backend import load_config
            url = str(load_config().get("proxyUrl") or "").rstrip("/")
            return (url,) if url else ()
        except Exception:
            return ()

    gate = LlmGpuGate(queue_busy, music_config=lambda: nodes._load_config(nodes.MUSIC_CONFIG_PATH),
                      default_backend=nodes._default_llm_backend, translate_config=nodes._translate_config,
                      remote_bases=remote_bases)
    try:
        gate.worker.attach(PromptServer.instance.prompt_queue)
    except Exception as e:
        logging.warning("[TJ_STUDIO_ONE] prompt worker hold not installed: %s", e)

    try:
        from .basalt_gate import install as install_basalt
        path = os.path.join(nodes.NODE_DIR, "config_basalt.json")
        gate.basalt = install_basalt(PromptServer.instance, lambda: nodes._load_config(path),
                                     lambda cfg: nodes._save_config(path, cfg), gate.idle)
    except Exception as e:
        logging.warning("[TJ_STUDIO_ONE] basalt hold not installed: %s", e)

    @web.middleware
    async def llm_gpu_gate(request, handler):
        return await gate.handle(request, handler)

    PromptServer.instance.app.middlewares.append(llm_gpu_gate)
    logging.info("[TJ_STUDIO_ONE] LLM / generation GPU gate on")
