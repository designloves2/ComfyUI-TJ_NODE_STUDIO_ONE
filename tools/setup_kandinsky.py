"""Install Kandinsky ImageSR 2.0 for the UPSCALE tab: node, Python packages, dropdown patch, model files.
Run by install_requirements.bat / .sh:  python setup_kandinsky.py <ComfyUI dir> [--check]
--check only reports what is missing; it changes and downloads nothing."""
import os
import subprocess
import sys
import urllib.request
from pathlib import Path

REPO = "https://github.com/kandinskylab/kandinsky-image-sr"
HF = "https://huggingface.co/kandinskylab/{}/resolve/{}/{}"
BASE, BASE_REV = "Kandinsky-ImageSR-2.0", "44f95143faaac940723baba66e82ad01e8f0cba7"
BUNDLE_FILES = ["model_index.json", "transformer/config.json", "vae/config.json", "vae/diffusion_pytorch_model.safetensors"]
WEIGHTS = "Kandinsky-ImageSR-2.0-INT8-ConvRot.safetensors"   # 3.8 GB
PATCH = Path(__file__).resolve().parent / "kandinsky_imagesr.patch"


def model_roots(comfy: Path):
    """The same folders the patched loader looks in."""
    sys.path.insert(0, str(comfy))
    dm = [comfy / "models" / "diffusion_models"]
    try:
        import folder_paths
        extra = comfy / "extra_model_paths.yaml"
        if extra.is_file():
            from utils.extra_config import load_extra_path_config
            load_extra_path_config(str(extra))
        dm = [Path(p) for p in folder_paths.get_folder_paths("diffusion_models")]
        roots = [Path(folder_paths.models_dir) / "kandinsky_imagesr"]
        if "kandinsky_imagesr" in folder_paths.folder_names_and_paths:
            roots += [Path(p) for p in folder_paths.get_folder_paths("kandinsky_imagesr")]
    except Exception as e:
        print(f"[Kandinsky] could not read ComfyUI's model paths ({e}); using models/ only")
        roots = [comfy / "models" / "kandinsky_imagesr"]
    for d in dm:
        roots += [d.parent / "kandinsky_imagesr", d.parent / BASE]
    return [r for r in dict.fromkeys(roots) if r.is_dir()], dm


def download(url: str, dest: Path):
    dest.parent.mkdir(parents=True, exist_ok=True)
    part = dest.with_name(dest.name + ".part")
    print(f"[Kandinsky] downloading {dest.name} -> {dest.parent}")
    urllib.request.urlretrieve(url, part)
    os.replace(part, dest)


def main():
    comfy = Path(sys.argv[1]).resolve()
    check = "--check" in sys.argv
    nodes = comfy / "custom_nodes"
    node = next((nodes / n for n in ("kandinsky-imagesr", "kandinsky-image-sr") if (nodes / n).is_dir()), None)
    if node is None:
        print("[Kandinsky] node: missing")
        if not check:
            node = nodes / "kandinsky-imagesr"
            subprocess.run(["git", "clone", "--depth", "1", REPO, str(node)], check=True)
    if node is not None:
        def git(*a):
            return subprocess.run(["git", "-C", str(node), *a], capture_output=True).returncode
        if not check:
            subprocess.run([sys.executable, "-m", "pip", "install", "-e", f"{node}[gguf,convrot]", "--quiet"], check=True)
        if git("apply", "--reverse", "--check", "--ignore-whitespace", str(PATCH)) == 0:
            print("[Kandinsky] dropdown patch: applied")
        elif check:
            print("[Kandinsky] dropdown patch: missing")
        elif git("apply", "--ignore-whitespace", str(PATCH)) == 0:
            print("[Kandinsky] dropdown patch: applied now")
        else:
            print("[Kandinsky] WARN the node changed upstream and the patch no longer applies - pick models in the node by hand")

    roots, dm = model_roots(comfy)
    home = comfy / "models" / "kandinsky_imagesr"
    bundle = next((d for r in roots for d in [r, *[x for x in r.iterdir() if x.is_dir()]] if (d / "model_index.json").is_file()), None)
    target = bundle or home / BASE
    for f in BUNDLE_FILES:
        if (target / f).is_file():
            continue
        print(f"[Kandinsky] model file: missing {f}")
        if not check:
            download(HF.format(BASE, BASE_REV, f), target / f)
    have = [p for r in roots for p in [*r.glob("*.safetensors"), *r.glob("*.gguf"), *r.glob("*/*.safetensors"), *r.glob("*/*.gguf")]
            if p.parent.name not in ("vae", "transformer")]
    have += [p for d in dm if d.is_dir() for p in d.rglob("*") if "kandinsky" in p.name.lower() and p.suffix in (".safetensors", ".gguf")]
    if have:
        print(f"[Kandinsky] transformer: {have[0]}")
    else:
        print("[Kandinsky] transformer: missing")
        if not check:
            download(HF.format(BASE + "-INT8-ConvRot", "main", WEIGHTS), home / WEIGHTS)
    if bundle:
        print(f"[Kandinsky] model folder: {bundle}")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"[Kandinsky] WARN setup failed: {e} - the other upscale methods are not affected")
