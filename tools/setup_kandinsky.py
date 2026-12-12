"""Install Kandinsky ImageSR 2.0 for the UPSCALE tab: the node pack and, if missing, the INT8 model and the FLUX VAE.
Run by install_requirements.bat / .sh:  python setup_kandinsky.py <ComfyUI dir> [--check]
--check only reports what is missing; it changes and downloads nothing."""
import os
import shutil
import subprocess
import sys
import urllib.request
from pathlib import Path

REPO = "https://github.com/PedroMarinhoDev/ComfyUI-KandinskySR"
MODELS = ["kandinsky_image_sr_2.0_int8_convrot.safetensors",   # 5.1 GB
          "kandinsky_image_sr_2.0_bf16.safetensors"]           # 9.1 GB
MODEL_URL = "https://huggingface.co/PedroMarinhoDev/Kandinsky-SR-ComfyUI/resolve/main/diffusion_models/kandinsky-sr/"
VAE = "ae.safetensors"                                      # 0.34 GB, the FLUX.1 VAE
VAE_URL = "https://huggingface.co/Comfy-Org/Lumina_Image_2.0_Repackaged/resolve/main/split_files/vae/ae.safetensors"


def model_dirs(comfy: Path):
    """ComfyUI's own folders, extra_model_paths.yaml included."""
    sys.path.insert(0, str(comfy))
    try:
        import folder_paths
        extra = comfy / "extra_model_paths.yaml"
        if extra.is_file():
            from utils.extra_config import load_extra_path_config
            load_extra_path_config(str(extra))
        return tuple([Path(p) for p in folder_paths.get_folder_paths(k)] for k in ("diffusion_models", "vae"))
    except Exception as e:
        print(f"[Kandinsky] could not read ComfyUI's model paths ({e}); using models/ only")
        return [comfy / "models" / "diffusion_models"], [comfy / "models" / "vae"]


def find(dirs, pattern):
    return next((p for d in dirs if d.is_dir() for p in d.rglob(pattern)), None)


def download(url: str, dest: Path):
    dest.parent.mkdir(parents=True, exist_ok=True)
    part = dest.with_name(dest.name + ".part")
    print(f"[Kandinsky] downloading {dest.name} -> {dest.parent}")
    shown = [-1]
    def progress(blocks, size, total):
        pct = min(100, blocks * size * 100 // total) if total > 0 else 0
        if pct // 10 != shown[0]:
            shown[0] = pct // 10
            print(f"[Kandinsky]   {pct}%", flush=True)
    urllib.request.urlretrieve(url, part, progress)
    os.replace(part, dest)


def main():
    comfy = Path(sys.argv[1]).resolve()
    check = "--check" in sys.argv
    nodes = comfy / "custom_nodes"
    node = nodes / "ComfyUI-KandinskySR"
    if node.is_dir():
        print("[Kandinsky] node: installed")
    else:
        print("[Kandinsky] node: missing")
        if not check:
            subprocess.run(["git", "clone", "--depth", "1", REPO, str(node)], check=True)
    # the earlier node pack registers an upscale node under the same name, so only one of the two can load
    for name in ("kandinsky-imagesr", "kandinsky-image-sr"):
        old = nodes / name
        if old.is_dir() and node.is_dir():
            print(f"[Kandinsky] old node pack {name}: conflicts with the new one")
            if not check:
                (nodes / ".disabled").mkdir(exist_ok=True)
                shutil.move(str(old), str(nodes / ".disabled" / name))
                print(f"[Kandinsky]   moved to custom_nodes/.disabled/{name} (nothing deleted)")
    diffusion, vae = model_dirs(comfy)
    # the first folder is the user's default one (extra_model_paths.yaml "is_default")
    wanted = [(m, diffusion, MODEL_URL + m, diffusion[0] / "kandinsky-sr" / m) for m in MODELS]
    wanted.append((VAE, vae, VAE_URL, vae[0] / VAE))
    for name, dirs, url, dest in wanted:
        have = find(dirs, name)
        print(f"[Kandinsky] {name}: {have or 'missing'}")
        if not have and not check:
            download(url, dest)


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"[Kandinsky] WARN setup failed: {e} - the other upscale methods are not affected")
