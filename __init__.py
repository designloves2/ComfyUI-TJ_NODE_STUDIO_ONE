"""TJ Node ONE - flux2 klein One (TJ) + Z-Image ONE (TJ) combined package."""
from .nodes import NODE_CLASS_MAPPINGS, NODE_DISPLAY_NAME_MAPPINGS
from .vertex_studio_backend import NODE_CLASS_MAPPINGS as _VX_NODES, NODE_DISPLAY_NAME_MAPPINGS as _VX_NAMES

NODE_CLASS_MAPPINGS = {**NODE_CLASS_MAPPINGS, **_VX_NODES}
NODE_DISPLAY_NAME_MAPPINGS = {**NODE_DISPLAY_NAME_MAPPINGS, **_VX_NAMES}

WEB_DIRECTORY = "./web"

from .ltx25_studio_backend.director import LTX25DirectorExtension


async def comfy_entrypoint() -> LTX25DirectorExtension:
    return LTX25DirectorExtension()

try:
    from .dependency_check import check_dependencies
    check_dependencies()
except Exception:
    pass

# Other web sites open in the browser may not use this pack's routes (request_guard.py).
from .request_guard import install as _install_request_guard
_install_request_guard(__name__)

# Prompt history files (history/<node>.json) and their routes.
try:
    from . import prompt_history_backend  # noqa: F401
except Exception as _e:
    import logging
    logging.warning("[TJ_STUDIO_ONE] prompt history routes not installed: %s", _e)

# RefMod (ComfyUI-MiniMaxH3Mod) delete helper for the Asset tab.
try:
    from . import refmod_backend  # noqa: F401
except Exception as _e:
    import logging
    logging.warning("[TJ_STUDIO_ONE] RefMod routes not installed: %s", _e)

# Run H3 clips on RunningHub (optional, test).
try:
    from . import runninghub_backend  # noqa: F401
except Exception as _e:
    import logging
    logging.warning("[TJ_STUDIO_ONE] RunningHub routes not installed: %s", _e)

# A local LLM and a generation never share the GPU (llm_gpu_gate.py).
try:
    from .llm_gpu_gate import install as _install_llm_gpu_gate
    _install_llm_gpu_gate()
except Exception as _e:
    import logging
    logging.warning("[TJ_STUDIO_ONE] LLM / generation GPU gate not installed: %s", _e)

__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS", "WEB_DIRECTORY"]
