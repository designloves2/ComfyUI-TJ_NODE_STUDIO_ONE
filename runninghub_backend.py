"""Run an H3 clip graph on RunningHub instead of the local GPU (test feature).

The browser builds the same graph as for a local run; this file adapts it, uploads the input files,
creates the task and downloads the results into the local output folder.
The API key stays in config_runninghub.json (git-ignored) and is never sent back to the browser."""
import asyncio
import hashlib
import io
import json
import os
import re
import sys
import time

import aiohttp
import folder_paths
import nodes as comfy_nodes
from aiohttp import web
from server import PromptServer

HOST = "https://www.runninghub.ai"
CONFIG = os.path.join(os.path.dirname(os.path.realpath(__file__)), "config_runninghub.json")
MODEL_EXT = (".safetensors", ".pth", ".pt", ".gguf", ".ckpt")
FILE_INPUTS = {"LoadImage": "image", "LoadAudio": "audio", "VHS_LoadVideo": "video", "H3FaceSelect": "video"}
# helper nodes that can be taken out of the graph: class -> the input that passes straight through
# H3MemoryOptimization only saves VRAM and RunningHub does not have it
PASS_THROUGH = {"TJ_FreeTextEncoderVRAM": "trigger", "ModelPreviewOverrideKJ": "model", "H3MemoryOptimization": "model"}
# files RunningHub keeps under another name: ours -> theirs
RH_NAMES = {"moss_image_edit_lora_rank_64_bf16.safetensors": "Moss_image_edit_adapter.safetensors",
            "moss-8step-lora.safetensors": "MOSS-Image-SFT-8steps-lora-v2.safetensors",
            # MoGe 3 is not in RunningHub's loader list: MoGe 2 there (user's choice)
            "moge_3_vitg_fp16.safetensors": "moge_2_vitl_normal_fp16.safetensors"}
UPLOAD_LIMIT = 30 * 1024 * 1024
IMAGE_SHRINK_OVER = 8 * 1024 * 1024


def _load():
    try:
        with open(CONFIG, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


def _save(cfg):
    tmp = CONFIG + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(cfg, f, ensure_ascii=False, indent=2)
    os.replace(tmp, CONFIG)


def _public(cfg):
    return {"enabled": bool(cfg.get("enabled")), "hasKey": bool(cfg.get("apiKey")),
            "workflowId": cfg.get("workflowId", ""), "instanceType": cfg.get("instanceType", ""),
            "autoStitch": cfg.get("autoStitch", True)}


def _post_nodes(g):
    """TJ post-process nodes -> nodes RunningHub has (Deno RTX VSR, core resize)."""
    def resize(source, kind, **kw):
        return {"class_type": "ResizeImageMaskNode", "inputs": {
            "input": source, "resize_type": kind, "scale_method": "lanczos", **{"resize_type." + k: v for k, v in kw.items()}}}

    for nid, node in list(g.items()):
        kind, i = node.get("class_type"), node["inputs"]
        if kind in ("TJ_RTXDeblur", "TJ_NODE_RTXDenoise"):
            g[nid] = {"class_type": "DenoRTXVFXVideoFinisher", "inputs": {
                "images": i["images"], "first_pass": "Deblur" if kind == "TJ_RTXDeblur" else "Denoise",
                "first_quality": str(i.get("strength", "MEDIUM")).title(), "upscale_pass": "Off",
                "upscale_quality": "High", "resize_type": "Same Size", "scale": 1.0, "megapixels": 4.0,
                "width": 1920, "height": 1080, "divisible_by": "1", "ratio_preset": "16:9",
                "resize_method": "Center Crop (Fill)"}}
        elif kind == "TJ_NODE_RTXVSR":
            how, edge = i.get("resize_type"), i.get("edge", 1080)
            vsr = {"images": i["images"], "mode": "VSR " + str(i.get("quality", "ULTRA")).title(),
                   "resize_type": "Scale", "scale": i.get("scale", 2.0), "megapixels": 2.0,
                   "width": i.get("width", 1920), "height": i.get("height", 1080), "divisible_by": "1",
                   "device": 0, "ratio_preset": "16:9", "resize_method": "Center Crop (Fill)"}
            if how in ("target dimensions", "target dimensions (crop to fit)"):
                vsr["resize_type"] = "Manual"
            if how in ("short edge", "long edge"):   # x2 first, then down to the asked edge
                vsr["scale"] = 2.0
                g[nid + "_vsr"] = {"class_type": "DenoRTXVFXEasyUpscale", "inputs": vsr}
                side = "shorter" if how == "short edge" else "longer"
                g[nid] = resize([nid + "_vsr", 0], "scale %s dimension" % side, **{side + "_size": edge})
            else:
                g[nid] = {"class_type": "DenoRTXVFXEasyUpscale", "inputs": vsr}
        elif kind == "TJ_VideoResize":
            mode, src = i.get("mode"), i["images"]
            if mode in ("Long side", "Short side"):
                side = "longer" if mode == "Long side" else "shorter"
                g[nid] = resize(src, "scale %s dimension" % side, **{side + "_size": i.get("target_px", 1080)})
            elif mode == "Mega Pixel":
                g[nid] = resize(src, "scale total pixels", megapixels=i.get("megapixels", 1.0))
            elif mode == "Width x Height":
                g[nid] = resize(src, "scale dimensions", width=i.get("target_width", 1280), height=i.get("target_height", 720),
                                crop="center" if i.get("crop_mode") == "crop" else "disabled")
            else:
                raise ValueError("RunningHub: Resize의 Ratio 방식은 지원하지 않습니다. Long side / Short side / Mega Pixel / Width x Height를 고르세요.")
        elif kind == "FlashVSRInitPipe":   # RunningHub's copy only knows "cuda"
            i["device"] = "cuda"
        elif kind == "TJ_FilmGrain":
            raise ValueError("RunningHub에는 Film Grain (TJ) 노드가 없습니다. 끄거나 로컬 GPU로 실행하세요.")
        elif kind == "GLSLShader":   # runs there but speckles the picture with coloured dots
            raise ValueError("RunningHub에서는 Film Grain이 색 점을 만듭니다. 끄고 실행한 뒤 로컬에서 Grain을 적용하세요.")
        elif kind == "TJ_SkinRetouch":
            raise ValueError("RunningHub에는 Skin Retouch 노드가 없습니다. 끄거나 로컬 GPU로 실행하세요.")
        elif kind == "TJ_MotionSmooth":
            raise ValueError("RunningHub에는 Motion Smooth 노드가 없습니다. 끄거나 로컬 GPU로 실행하세요.")


def _input_file(data, ext):
    """Saves bytes as input/rh_asset_<hash>.<ext> and returns the name."""
    name = "rh_asset_%s.%s" % (hashlib.sha1(data).hexdigest()[:16], ext)
    path = os.path.join(folder_paths.get_input_directory(), name)
    if not os.path.isfile(path):
        with open(path, "wb") as f:
            f.write(data)
    return name


def _png_bytes(image):
    from PIL import Image
    out = io.BytesIO()
    Image.fromarray((image[0].numpy() * 255).round().astype("uint8")).save(out, "PNG")
    return out.getvalue()


def _mp4_bytes(frames):
    """24 fps, near lossless; h264 needs even sides."""
    import av
    arr = (frames.numpy() * 255).round().astype("uint8")
    arr = arr[:, :arr.shape[1] // 2 * 2, :arr.shape[2] // 2 * 2]
    out = io.BytesIO()
    with av.open(out, "w", format="mp4") as c:
        stream = c.add_stream("libx264", rate=24, options={"crf": "12"})
        stream.height, stream.width, stream.pix_fmt = arr.shape[1], arr.shape[2], "yuv420p"
        for frame in arr:
            c.mux(stream.encode(av.VideoFrame.from_ndarray(frame.copy(), format="rgb24")))
        c.mux(stream.encode())
    return out.getvalue()


def expand_assets(graph):
    """Asset Library references -> plain files + the core reference node, so RunningHub needs no TJ node.
    The library's own resolver and loader are used, so order, @tokens, trims and sizes match a local run."""
    g = json.loads(json.dumps(graph))
    for nid, node in list(g.items()):
        if node.get("class_type") != "TJ_H3Reference":
            continue
        cls = comfy_nodes.NODE_CLASS_MAPPINGS.get("TJ_H3Reference")
        if cls is None:
            raise ValueError("ComfyUI-TJ_NODE is not loaded; Asset Library references need it")
        lib_nodes = sys.modules[cls.__module__]
        i = node["inputs"]
        report, entries = lib_nodes.resolve(i["mode"], i.get("project", ""), cls._slots(i), i["prompt"],
                                            i.get("overrides", ""), verify_hash=True)
        fatal = [e for e in report["errors"] if e["code"] in lib_nodes.ALWAYS_FATAL]
        if fatal:
            raise ValueError("%s: %s" % (fatal[0]["code"], fatal[0]["message"]))
        images, videos, video_audios, audios = lib_nodes._load_references(entries, i["length"])
        inputs = {k: i[k] for k in ("clip", "vae", "audio_vae", "width", "height", "length", "ref_image_size") if k in i}
        inputs["prompt"] = report["resolved_prompt"]

        def add(key, kind, **fields):
            g[key] = {"class_type": kind, "inputs": fields}
            return key

        for n, image in enumerate((images or {}).values()):
            inputs["ref_images.ref_image_%d" % n] = [add("%s_img%d" % (nid, n), "LoadImage",
                                                         image=_input_file(_png_bytes(image), "png")), 0]
        for key, frames in (videos or {}).items():
            n = int(key.rsplit("_", 1)[1]) - 1
            vid = add("%s_vid%d" % (nid, n), "VHS_LoadVideo", video=_input_file(_mp4_bytes(frames), "mp4"),
                      force_rate=24, custom_width=0, custom_height=0, frame_load_cap=0,
                      skip_first_frames=0, select_every_nth=1)
            inputs["ref_videos.ref_video_%d" % n] = [vid, 0]
            sound = (video_audios or {}).get("ref_video_audio_%d" % (n + 1))
            if sound:
                aud = add("%s_vaud%d" % (nid, n), "LoadAudio", audio=_input_file(lib_nodes._audio_bytes(sound), "flac"))
                inputs["ref_video_audios.ref_video_audio_%d" % n] = [aud, 0]
        for n, sound in enumerate((audios or {}).values()):
            inputs["ref_audios.ref_audio_%d" % n] = [add("%s_aud%d" % (nid, n), "LoadAudio",
                                                         audio=_input_file(lib_nodes._audio_bytes(sound), "flac")), 0]
        g[nid] = {"class_type": "MiniMaxH3ReferenceToVideo", "inputs": inputs}
    return g


def adapt_graph(graph):
    """Returns (graph with numeric ids, {numeric id: our node id}). Raises ValueError for local-only nodes."""
    g = json.loads(json.dumps(graph))
    for nid, node in list(g.items()):
        through = PASS_THROUGH.get(node.get("class_type"))
        if not through:
            continue
        source = node["inputs"].get(through)
        del g[nid]
        for other in g.values():
            for k, v in other["inputs"].items():
                if isinstance(v, list) and len(v) == 2 and v[0] == nid:
                    other["inputs"][k] = source
    for node in g.values():   # no CrispVAE there: the clip is decoded by the Video VAE it is wired to
        if node.get("class_type") == "TJH3VideoDecode":
            node["class_type"] = "VAEDecode"
            node["inputs"].pop("decoder", None)
    _post_nodes(g)
    # Face Refine: RunningHub has the base pack only, so the Plus stages become its own stitch.
    for nid, node in list(g.items()):
        inputs = node["inputs"]
        if node["class_type"] == "H3FaceStitchPlus":
            g[nid] = {"class_type": "H3FaceStitch", "inputs": {
                **{k: inputs[k] for k in ("base_images", "refined_crops", "transform", "paste_region", "blend", "undetected_frames")},
                "mask_dilation": 16, "feather": 6, "colour_match": 1.0}}
        elif node["class_type"] in ("H3FaceFlowLock", "H3FaceToneMatch"):
            source = inputs["refined_images" if node["class_type"] == "H3FaceFlowLock" else "processed_images"]
            tone_src = inputs.get("source_images")
            del g[nid]
            if tone_src and g.get(tone_src[0], {}).get("class_type") == "VHS_LoadVideoFFmpeg":
                del g[tone_src[0]]
            for other in g.values():
                for k, v in other["inputs"].items():
                    if isinstance(v, list) and len(v) == 2 and v[0] == nid:
                        other["inputs"][k] = source
    # Face Refine: RunningHub has no audio lock. The latent passes straight through and the source's own audio is saved.
    if any(n["class_type"] == "H3FaceStitch" for n in g.values()):
        for nid, node in list(g.items()):
            if node["class_type"] != "TJ_H3_AudioLock":
                continue
            sources = (node["inputs"]["av_latent"], node["inputs"]["audio"])   # outputs 0 and 1
            del g[nid]
            for other in g.values():
                for k, v in other["inputs"].items():
                    if isinstance(v, list) and len(v) == 2 and v[0] == nid:
                        other["inputs"][k] = sources[v[1]]
    # Enhanced KSampler (TJ) for Krea 2 = the original enhancer it was ported from + a plain KSampler
    for nid, node in list(g.items()):
        inputs = node["inputs"]
        if node["class_type"] != "TJ_EnhancedKSampler" or inputs.get("enhance_arch") != "krea2":
            continue
        plain = {k: v for k, v in inputs.items() if not k.startswith(("enhance_", "adv_"))}
        if inputs.get("enhance_enabled"):
            g[nid + "_enhance"] = {"class_type": "Krea2T-Enhancer-Advanced", "inputs": {
                "model": inputs["model"], "enabled": True, "strength": inputs.get("enhance_strength", 1.0),
                "text_scale": inputs.get("adv_text_scale", 1.0)}}
            plain["model"] = [nid + "_enhance", 0]
        g[nid] = {"class_type": "KSampler", "inputs": plain}
    local = sorted({n["class_type"] for n in g.values()
                    if n["class_type"].startswith(("TJ_", "MiniMaxH3RefMod", "ReCaVSR", "LTXDirector", "LTXChunk"))
                    or n["class_type"] in ("TJLatentUpscaleTiledMP", "ApplyMiniMaxH3FirstBlockCache", "H3SparseAttention")})
    if local:
        raise ValueError("RunningHub cannot run these local nodes: %s" % ", ".join(local))
    ids = {old: str(i + 1) for i, old in enumerate(g)}
    out = {}
    for old, node in g.items():
        inputs = {}
        for k, v in node["inputs"].items():
            if isinstance(v, list) and len(v) == 2 and v[0] in ids:
                v = [ids[v[0]], v[1]]
            elif isinstance(v, str) and v.lower().endswith(MODEL_EXT) and not v.startswith(("bbox/", "segm/")):
                v = v.replace("\\", "/").split("/")[-1]   # RunningHub keeps models in one flat list
                v = RH_NAMES.get(v, v)
            inputs[k] = v
        if node["class_type"] == "VHS_VideoCombine" and "nvenc" in str(inputs.get("format")):
            # NVENC can run out of GPU memory on a shared cloud card after sampling; encode on the CPU instead
            inputs.update(format="video/h264-mp4", pix_fmt="yuv420p", crf=19, save_metadata=False, trim_to_audio=False)
        out[ids[old]] = {"class_type": node["class_type"], "inputs": inputs}
    return out, {new: old for old, new in ids.items()}


async def _post(session, path, **kw):
    async with session.post(HOST + path, **kw) as r:
        try:
            return await r.json(content_type=None)
        except Exception:
            raise RuntimeError("RunningHub %s answered HTTP %s" % (path, r.status))


def _session(key, timeout=300):
    return aiohttp.ClientSession(headers={"Authorization": "Bearer " + key},
                                 timeout=aiohttp.ClientTimeout(total=timeout))


def _shrink_image(path):
    """A big reference picture is sent as a JPEG of at most 2048 px (the model scales it down anyway)."""
    from PIL import Image
    with Image.open(path) as im:
        im = im.convert("RGB")
        im.thumbnail((2048, 2048), Image.LANCZOS)
        out = io.BytesIO()
        im.save(out, "JPEG", quality=95)
    return out.getvalue()


async def _upload_inputs(session, key, graph):
    done = {}
    for node in graph.values():
        field = FILE_INPUTS.get(node["class_type"])
        name = node["inputs"].get(field) if field else None
        if not name:
            continue
        if name not in done:
            path = folder_paths.get_annotated_filepath(name)
            root = os.path.realpath(folder_paths.get_input_directory())
            if not os.path.isfile(path) or os.path.commonpath([os.path.realpath(path), root]) != root:
                raise ValueError("input file not found: %s" % name)
            filename = os.path.basename(path)
            if field == "image" and os.path.getsize(path) > IMAGE_SHRINK_OVER:
                blob = _shrink_image(path)
                filename = os.path.splitext(filename)[0] + ".jpg"
            else:
                if os.path.getsize(path) > UPLOAD_LIMIT:
                    raise ValueError("%s is over RunningHub's 30 MB upload limit" % name)
                with open(path, "rb") as f:
                    blob = f.read()
            form = aiohttp.FormData()
            form.add_field("apiKey", key)
            form.add_field("fileType", "input")
            form.add_field("file", blob, filename=filename)
            res = await _post(session, "/task/openapi/upload", data=form)
            if res.get("code") != 0:
                raise RuntimeError("upload failed: %s" % res.get("msg"))
            done[name] = res["data"]["fileName"]
        node["inputs"][field] = done[name]


def _next_path(prefix, ext):
    """output/<folder of prefix>/<stem>_00001.<ext>, never overwriting."""
    root = os.path.realpath(folder_paths.get_output_directory())
    prefix = str(prefix or "runninghub/RH").replace("\\", "/")
    subfolder, stem = os.path.split(prefix)
    folder = os.path.realpath(os.path.join(root, subfolder))
    if os.path.commonpath([folder, root]) != root:
        raise ValueError("bad output folder")
    os.makedirs(folder, exist_ok=True)
    used = [int(m.group(1)) for n in os.listdir(folder)
            for m in [re.match(re.escape(stem) + r"_(\d+)", n)] if m]
    name = "%s_%05d.%s" % (stem, max(used, default=0) + 1, ext)
    return os.path.join(folder, name), name, subfolder


@PromptServer.instance.routes.get("/tj_studio_one/runninghub/config")
async def rh_config_get(request):
    return web.json_response(_public(_load()))


@PromptServer.instance.routes.post("/tj_studio_one/runninghub/config")
async def rh_config_set(request):
    body = await request.json()
    cfg = _load()
    for k in ("enabled", "autoStitch", "workflowId", "instanceType"):
        if k in body:
            cfg[k] = bool(body[k]) if k in ("enabled", "autoStitch") else str(body[k]).strip()
    if str(body.get("apiKey") or "").strip():
        cfg["apiKey"] = str(body["apiKey"]).strip()
    if body.get("clearKey"):
        cfg.pop("apiKey", None)
    _save(cfg)
    return web.json_response(_public(cfg))


@PromptServer.instance.routes.post("/tj_studio_one/runninghub/check")
async def rh_check(request):
    """Why RunningHub cannot run this graph ("" = it can). The page then runs that job on the local GPU."""
    graph = (await request.json()).get("graph") or {}
    for node in graph.values():
        if node.get("class_type") == "TJ_H3Reference":   # turned into plain files at submit
            node["class_type"] = "MiniMaxH3ReferenceToVideo"
    try:
        adapt_graph(graph)
    except ValueError as e:
        return web.json_response({"local": str(e)})
    return web.json_response({"local": ""})


@PromptServer.instance.routes.post("/tj_studio_one/runninghub/expand")
async def rh_expand(request):
    """Asset references -> files in input/ + core nodes, nothing sent (for an app that submits with its own server)."""
    graph = (await request.json()).get("graph") or {}
    try:
        return web.json_response({"ok": True, "graph": await asyncio.to_thread(expand_assets, graph)})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


@PromptServer.instance.routes.post("/tj_studio_one/runninghub/submit")
async def rh_submit(request):
    body = await request.json()
    cfg = _load()
    key = cfg.get("apiKey")
    if not key or not cfg.get("workflowId"):
        return web.json_response({"ok": False, "error": "Set the RunningHub API key and workflow ID in the node settings."})
    try:
        graph, ids = adapt_graph(await asyncio.to_thread(expand_assets, body.get("graph") or {}))
        prefixes = {ids[n]: node["inputs"]["filename_prefix"] for n, node in graph.items()
                    if node["class_type"] in ("VHS_VideoCombine", "SaveVideo", "SaveImage",
                                              "SaveAudio", "SaveAudioMP3", "SaveAudioOpus", "SaveAudioAdvanced")}
        absent = _absent_models(graph)
        if not absent:
            absent = await _absent_seedvr2(key, cfg, graph)
        if absent:
            return web.json_response({"ok": False, "error": "RunningHub에 없는 모델입니다: %s. 모델 설정에서 🔎 RunningHub로 골라 주세요." % ", ".join(absent)})
        async with _session(key) as s:
            await _upload_inputs(s, key, graph)
            payload = {"apiKey": key, "workflowId": cfg["workflowId"], "workflow": json.dumps(graph)}
            if body.get("instanceType") == "plus":   # only H3 asks for 48GB; everything else always runs on 24GB
                payload["instanceType"] = "plus"
            res = await _post(s, "/task/openapi/create", json=payload)
        if res.get("code") != 0:
            return web.json_response({"ok": False, "error": "RunningHub: %s %s" % (res.get("code"), res.get("msg"))})
        data = res.get("data") or {}
        return web.json_response({"ok": True, "taskId": str(data.get("taskId")), "ids": ids,
                                  "prefixes": prefixes, "tips": str(data.get("promptTips") or "")[:2000]})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


@PromptServer.instance.routes.post("/tj_studio_one/runninghub/poll")
async def rh_poll(request):
    body = await request.json()
    key = _load().get("apiKey")
    if not key:
        return web.json_response({"ok": False, "error": "no API key"})
    task = {"apiKey": key, "taskId": str(body.get("taskId"))}
    ids, prefixes = body.get("ids") or {}, body.get("prefixes") or {}
    try:
        async with _session(key, 900) as s:
            status = await _post(s, "/task/openapi/status", json=task)
            state = status.get("data")
            if status.get("code") != 0 or state not in ("SUCCESS", "FAILED"):
                if status.get("code") == 0:
                    return web.json_response({"ok": True, "state": state})
                return web.json_response({"ok": True, "state": "WAIT", "code": status.get("code"), "msg": status.get("msg")})
            res = await _post(s, "/task/openapi/outputs", json=task)
            if res.get("code") != 0:
                reason = ((res.get("data") or {}) if isinstance(res.get("data"), dict) else {}).get("failedReason") or {}
                return web.json_response({"ok": True, "state": "FAILED", "error": "%s %s" % (
                    reason.get("node_name", ""), reason.get("exception_message") or res.get("msg"))})
            by_node, cost = {}, {}
            for item in res.get("data") or []:
                node = ids.get(str(item.get("nodeId")))
                prefix = prefixes.get(node)
                url = str(item.get("fileUrl") or "")
                ext = re.sub(r"[^a-z0-9]", "", str(item.get("fileType") or "").lower()) or "bin"
                cost = {k: item.get(k) for k in ("taskCostTime", "consumeCoins", "chargedPoint") if item.get(k)} or cost
                if not prefix or not url.startswith("https://") or ext not in ("mp4", "png", "jpg", "jpeg", "webp", "flac", "mp3", "opus", "wav"):
                    continue
                async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=900)) as dl:   # no API key to the file host
                    async with dl.get(url) as r:
                        r.raise_for_status()
                        data = await r.read()
                path, name, subfolder = _next_path(prefix, ext)
                with open(path, "wb") as f:
                    f.write(data)
                by_node.setdefault(node, {}).setdefault("gifs" if ext == "mp4" else "audio" if ext in ("flac", "mp3", "opus", "wav") else "images", []).append(
                    {"filename": name, "subfolder": subfolder, "type": "output"})
        return web.json_response({"ok": True, "state": "SUCCESS", "byNode": by_node, "cost": cost})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


@PromptServer.instance.routes.get("/tj_studio_one/runninghub/account")
async def rh_account(request):
    key = _load().get("apiKey")
    if not key:
        return web.json_response({"ok": False})
    try:
        async with _session(key, 30) as s:
            res = await _post(s, "/uc/openapi/accountStatus", json={"apikey": key})
        data = res.get("data") or {}
        return web.json_response({"ok": res.get("code") == 0, "coins": data.get("remainPoint", data.get("remainCoins")), "type": data.get("apiType"),
                                  "error": "%s %s" % (res.get("code"), res.get("msg"))})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


@PromptServer.instance.routes.post("/tj_studio_one/runninghub/cancel")
async def rh_cancel(request):
    body = await request.json()
    key = _load().get("apiKey")
    if not key:
        return web.json_response({"ok": False})
    try:
        async with _session(key, 60) as s:
            res = await _post(s, "/task/openapi/cancel", json={"apiKey": key, "taskId": str(body.get("taskId"))})
        return web.json_response({"ok": res.get("code") == 0, "error": res.get("msg")})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


# ── which of this PC's model files RunningHub also has ───────────────────────────────────────────────────────
# RunningHub gives no model list, but its validation says "value not in list" per file. Every graph below is
# invalid on purpose (a model wired into SaveImage), so nothing runs and nothing is charged.
MODEL_CACHE = os.path.join(os.path.dirname(CONFIG), "runninghub_models.json")
# our folder -> the loader RunningHub validates the name with (its UNETLoader does not check, this one does)
CHECK_LOADERS = {"diffusion_models": ("WanVideoModelLoader", "model"), "text_encoders": ("CLIPLoader", "clip_name"),
                 "vae": ("VAELoader", "vae_name"), "loras": ("LoraLoaderModelOnly", "lora_name"),
                 "upscale_models": ("UpscaleModelLoader", "model_name")}


async def _missing_on_rh(session, cfg, loader, field, names):
    graph = {}
    for i, name in enumerate(names):
        graph[str(2 * i + 1)] = {"class_type": loader, "inputs": {field: name}}
        graph[str(2 * i + 2)] = {"class_type": "SaveImage", "inputs": {"filename_prefix": "x", "images": [str(2 * i + 1), 0]}}
    res = await _post(session, "/task/openapi/create", json={
        "apiKey": cfg["apiKey"], "workflowId": cfg["workflowId"], "workflow": json.dumps(graph)})
    if res.get("code") == 0:   # must never happen; do not leave a task running
        await _post(session, "/task/openapi/cancel", json={"apiKey": cfg["apiKey"], "taskId": str((res.get("data") or {}).get("taskId"))})
        raise RuntimeError("RunningHub accepted the check graph (cancelled)")
    text = str(res.get("msg"))
    errors = json.loads(text[text.index("{"):]).get("node_errors") if "{" in text else None
    if not errors:
        raise RuntimeError("RunningHub: %s %s" % (res.get("code"), text[:200]))
    return {e["extra_info"].get("received_value") for node in errors.values() for e in node.get("errors", [])
            if e.get("type") == "value_not_in_list" and e.get("extra_info", {}).get("input_name") == field}


MODEL_FIELDS = ("unet_name", "model", "vae_name", "clip_name", "clip_name1", "clip_name2", "lora_name", "ckpt_name", "model_name")


def _absent_models(graph):
    """Model files in this graph that the last check found missing on RunningHub (empty when nothing is known)."""
    try:
        with open(MODEL_CACHE, encoding="utf-8") as f:
            missing = set(json.load(f).get("missing", []))
    except Exception:
        return []
    names = {str(v).replace("\\", "/").split("/")[-1] for n in graph.values() for k, v in n.get("inputs", {}).items()
             if k in MODEL_FIELDS and isinstance(v, str)}
    return sorted(names & missing)


SEEDVR2_NODES = {"SeedVR2LoadDiTModel": "dit", "SeedVR2LoadVAEModel": "vae"}
SEEDVR2_KNOWN = {"dit": ["seedvr2_ema_3b_fp8_e4m3fn.safetensors", "seedvr2_ema_3b_fp16.safetensors", "seedvr2_ema_7b_fp8_e4m3fn.safetensors",
                         "seedvr2_ema_7b_fp16.safetensors", "seedvr2_ema_7b_sharp_fp8_e4m3fn.safetensors", "seedvr2_ema_7b_sharp_fp16.safetensors",
                         "seedvr2_3b_fp16.safetensors"],
                 "vae": ["ema_vae_fp16.safetensors"]}
_seedvr2_cache = {"at": 0.0, "dit": [], "vae": []}


async def _seedvr2_missing(session, cfg, kind, names):
    """Names the SeedVR2 loader on RunningHub refuses (its own list differs from the model library search). Free check."""
    loader = "SeedVR2LoadDiTModel" if kind == "dit" else "SeedVR2LoadVAEModel"
    out, names = set(), sorted(set(names))
    for i in range(0, len(names), 100):
        out |= await _missing_on_rh(session, cfg, loader, "model", names[i:i + 100])
    return out


async def _absent_seedvr2(key, cfg, graph):
    """SeedVR2 model names in this graph that RunningHub's SeedVR2 loaders would refuse (checked live, nothing runs)."""
    want = {"dit": set(), "vae": set()}
    for n in graph.values():
        kind = SEEDVR2_NODES.get(n.get("class_type"))
        v = (n.get("inputs") or {}).get("model")
        if kind and isinstance(v, str):
            want[kind].add(v)
    if not want["dit"] and not want["vae"]:
        return []
    async with _session(key, 60) as s:
        bad = []
        for kind, names in want.items():
            if names:
                bad += sorted(await _seedvr2_missing(s, cfg, kind, names))
    return bad


@PromptServer.instance.routes.get("/tj_studio_one/runninghub/seedvr2")
async def rh_seedvr2(request):
    """SeedVR2 model names RunningHub's SeedVR2 loaders accept (search results can include names they refuse)."""
    cfg = _load()
    if not cfg.get("apiKey") or not cfg.get("workflowId"):
        return web.json_response({"ok": False, "error": "Set the RunningHub API key and workflow ID first."})
    if time.time() - _seedvr2_cache["at"] < 86400 and _seedvr2_cache["dit"] and not request.query.get("refresh"):
        return web.json_response({"ok": True, "dit": _seedvr2_cache["dit"], "vae": _seedvr2_cache["vae"]})
    try:
        cand = {"dit": set(SEEDVR2_KNOWN["dit"]), "vae": set(SEEDVR2_KNOWN["vae"])}
        async with _session(cfg["apiKey"], 60) as s:
            for page in (1, 2):
                async with s.post(HOST + "/openapi/v2/resource/list", json={"resourceType": "UNET", "resourceName": "seedvr", "current": page, "size": 30}) as r:
                    res = await r.json(content_type=None)
                for x in ((res.get("data") or {}).get("records") or []):
                    if x.get("nodeModelName"):
                        cand["dit"].add(x["nodeModelName"])
            try:
                d = os.path.join(folder_paths.models_dir, "SEEDVR2")
                for f in os.listdir(d):
                    cand["vae" if "vae" in f.lower() else "dit"].add(f)
            except Exception:
                pass
            out = {}
            for kind in ("dit", "vae"):
                names = {c for c in cand[kind] if c.lower().endswith((".safetensors", ".pth", ".gguf"))}
                out[kind] = sorted(names - await _seedvr2_missing(s, cfg, kind, names))
        _seedvr2_cache.update(at=time.time(), **out)
        return web.json_response({"ok": True, **out})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


# ── search RunningHub's own model library (UNet / LoRA / checkpoint / GGUF): lookups, no points ────────────────────
SEARCH_TYPES = ("UNET", "LORA", "CHECKPOINT", "GGUF")


@PromptServer.instance.routes.get("/tj_studio_one/runninghub/search")
async def rh_search(request):
    kind = request.query.get("type", "")
    key = _load().get("apiKey")
    if kind not in SEARCH_TYPES:
        return web.json_response({"ok": False, "error": "not a model type"}, status=400)
    if not key:
        return web.json_response({"ok": False, "error": "Set the RunningHub API key first."})
    body = {"resourceType": kind, "resourceName": request.query.get("q", "").strip(),
            "current": max(1, int(request.query.get("page") or 1)), "size": 30}
    try:
        async with _session(key, 30) as s:
            async with s.post(HOST + "/openapi/v2/resource/list", json=body) as r:
                if r.status == 429:
                    return web.json_response({"ok": False, "error": "검색이 너무 잦습니다. 1분 뒤에 다시 해 주세요."})
                res = await r.json(content_type=None)
        if res.get("code") != 0:
            return web.json_response({"ok": False, "error": "RunningHub %s %s" % (res.get("code"), res.get("msg"))})
        data = res.get("data") or {}
        items = [{"name": x.get("resourceName") or "", "file": x.get("nodeModelName") or "",
                  "base": ((x.get("versions") or [{}])[0] or {}).get("baseModel") or "",
                  "words": ((x.get("versions") or [{}])[0] or {}).get("triggerWords") or "",
                  "thumb": x.get("thumbnailUrl") or x.get("posterUrl") or ""} for x in data.get("records") or []]
        return web.json_response({"ok": True, "total": data.get("total"), "hasNext": bool(data.get("hasNext")), "items": items})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


@PromptServer.instance.routes.get("/tj_studio_one/runninghub/exists")
async def rh_exists(request):
    """Does RunningHub have a text encoder / VAE with this file name? (free check, nothing runs)"""
    name = os.path.basename(request.query.get("name", "").replace("\\", "/")).strip()
    cfg = _load()
    if not name or not cfg.get("apiKey") or not cfg.get("workflowId"):
        return web.json_response({"ok": False, "error": "Set the RunningHub API key and workflow ID first."})
    try:
        async with _session(cfg["apiKey"], 60) as s:
            for loader, field in (CHECK_LOADERS["text_encoders"], CHECK_LOADERS["vae"]):
                if name not in await _missing_on_rh(s, cfg, loader, field, [name]):
                    return web.json_response({"ok": True, "exists": True, "name": name})
        return web.json_response({"ok": True, "exists": False, "name": name})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)})


@PromptServer.instance.routes.get("/tj_studio_one/runninghub/models")
async def rh_models(request):
    try:
        with open(MODEL_CACHE, encoding="utf-8") as f:
            cache = json.load(f)
    except Exception:
        cache = {}
    cfg = _load()
    if not cfg.get("apiKey") or not cfg.get("workflowId"):
        return web.json_response({"ok": False, "missing": []})
    checked, missing = set(cache.get("checked", [])), set(cache.get("missing", []))
    # RunningHub adds models all the time: ask about everything again after a day (or with ?refresh=1)
    full = float(cache.get("full", 0))
    if request.query.get("refresh") or time.time() - full > 86400:
        checked, missing, full = set(), set(), time.time()
    try:
        async with _session(cfg["apiKey"]) as s:
            for folder, (loader, field) in CHECK_LOADERS.items():
                try:
                    files = folder_paths.get_filename_list(folder)
                except Exception:
                    continue
                # only files not asked about yet, so a newly added model is picked up cheaply
                new = sorted({n.replace("\\", "/").split("/")[-1] for n in files
                              if n.lower().endswith((".safetensors", ".pth", ".pt", ".ckpt"))} - checked)
                for i in range(0, len(new), 250):
                    part = new[i:i + 250]
                    missing |= await _missing_on_rh(s, cfg, loader, field, part)
                    checked |= set(part)
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e), "missing": sorted(missing)})
    with open(MODEL_CACHE, "w", encoding="utf-8") as f:
        json.dump({"full": full, "checked": sorted(checked), "missing": sorted(missing)}, f, ensure_ascii=False)
    return web.json_response({"ok": True, "checked": len(checked), "missing": sorted(missing)})
