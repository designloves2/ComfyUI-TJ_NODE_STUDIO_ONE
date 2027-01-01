@echo off
setlocal EnableDelayedExpansion

rem Force Python's text I/O to UTF-8 regardless of the OS code page. Without this,
rem some packages' setup.py read a non-ASCII file with the system default (cp949 on
rem Korean Windows) and crash with UnicodeDecodeError - groundingdino-py, pulled in by
rem ComfyUI-RMBG, is the one that hits it here.
set "PYTHONUTF8=1"
set "PACK_DIR=%~dp0"

echo ========================================================
echo  TJ NODE ONE - Custom Nodes Installer / Updater
echo  (Z-Image / Klein / QE2511 / Krea2 / SDXL / Anima / MiniMax H3)
echo ========================================================
echo.
echo  Installs every node pack the ONE STUDIO nodes need, and updates
echo  the ones already present. Models are NOT downloaded - they are
echo  listed at the end and go in by hand.
echo.

:: ComfyUI folder. First argument wins ("install_requirements.bat C:\path\to\ComfyUI");
:: otherwise it is derived from where this script sits (custom_nodes\<this pack>\ -> up 2).
:: Passing the path lets you run this from anywhere and covers unusual install layouts.
if not "%~1"=="" (
    for %%D in ("%~1") do set "COMFY_DIR=%%~fD"
) else (
    for %%D in ("%~dp0..\..") do set "COMFY_DIR=%%~fD"
)
if not exist "!COMFY_DIR!\" (
    echo [FATAL] ComfyUI folder not found: !COMFY_DIR!
    echo         Pass it as the first argument, e.g.  install_requirements.bat "C:\ComfyUI"
    pause
    exit /b 1
)
if not exist "!COMFY_DIR!\main.py" (
    echo [FATAL] "!COMFY_DIR!" does not look like a ComfyUI folder ^(no main.py^).
    echo         Pass the ComfyUI folder itself, e.g.  install_requirements.bat "C:\ComfyUI"
    pause
    exit /b 1
)
:: BASE_DIR = the folder above ComfyUI (portable root / Desktop base dir).
for %%D in ("!COMFY_DIR!\..") do set "BASE_DIR=%%~fD"

set "CUSTOM_NODES=!COMFY_DIR!\custom_nodes"
if not exist "!CUSTOM_NODES!\" md "!CUSTOM_NODES!"
cd /d "!CUSTOM_NODES!"
echo [INFO] ComfyUI folder     : !COMFY_DIR!
echo [INFO] Custom nodes folder : !CUSTOM_NODES!
echo.

:: Python discovery. A real venv wins over any base interpreter: ComfyUI Desktop runs
:: from <ComfyUI>\.venv (a uv venv whose home points at ..\standalone-env), and that is
:: where its packages must land - installing straight into standalone-env would leave
:: ComfyUI unable to see them, same as using the system Python.
::   <ComfyUI>\venv | .venv \Scripts\python.exe   - manual venv / ComfyUI Desktop
::   <base>\venv | .venv \Scripts\python.exe       - venv beside ComfyUI
::   <base>\standalone-env\python.exe              - Desktop base interpreter (only if no .venv)
::   <ComfyUI>\python_env\python.exe                - ROCm (AMD) builds, e.g. comfyui-rocm-master
::   <ComfyUI>\python_embeded\python.exe           - embedded python inside ComfyUI
::   <base>\python_embeded\python.exe              - portable build (python_embeded beside ComfyUI)
:: Only if none of those exist do we touch "where python" (system Python) - and warn.
set "PYTHON="
REM Added comfyui-rocm-master path for AMD GPUs -ELS
for %%P in (
    "!COMFY_DIR!\python_env\python.exe"
    "!COMFY_DIR!\venv\Scripts\python.exe"
    "!COMFY_DIR!\.venv\Scripts\python.exe"
    "!BASE_DIR!\venv\Scripts\python.exe"
    "!BASE_DIR!\.venv\Scripts\python.exe"
    "!BASE_DIR!\standalone-env\python.exe"
    "!COMFY_DIR!\python_embeded\python.exe"
    "!BASE_DIR!\python_embeded\python.exe"
) do if not defined PYTHON if exist "%%~P" set "PYTHON=%%~P"

if not defined PYTHON (
    where python >nul 2>&1 && set "PYTHON=python"
    if defined PYTHON (
        echo.
        echo [WARNING] No ComfyUI Python environment found for:
        echo             !COMFY_DIR!
        echo           Falling back to the system Python on PATH - dependencies would be
        echo           installed there, NOT into ComfyUI, and ComfyUI will not see them.
        echo           Pass the ComfyUI folder as the first argument, e.g.
        echo             install_requirements.bat "D:\ComfyUI-Desktop\ComfyUI"
        echo           (ComfyUI Desktop: inside the base folder you chose at install,
        echo            the one that also holds "standalone-env\")
        echo.
        choice /c YN /m "Continue with the system Python anyway"
        if errorlevel 2 (
            set "PYTHON="
            echo [INFO] Skipping all dependency installs - no ComfyUI Python to use.
            goto SKIP_PIP
        )
    )
)

if not defined PYTHON goto SKIP_PIP
echo [INFO] Python: !PYTHON!
rem An outdated pip is the most common cause of "it only fails on my machine": it
rem predates current wheel tags/metadata, quietly falls back to a source build, and
rem then dies for want of a compiler. Update it first.
echo [PIP] Updating pip / setuptools / wheel...
"%PYTHON%" -m pip install --upgrade pip --quiet
"%PYTHON%" -m pip install --upgrade setuptools wheel --quiet
rem wheel-stub (imported as wheel_stub) is a separate NVIDIA-published build backend,
rem unrelated to the ordinary "wheel" package. The RTX nodes' dependency declares it as
rem its build-backend, and pip does not always fetch a declared backend on its own,
rem which is what produces "Cannot import 'wheel_stub.buildapi'". Installing it up front
rem is the actual fix.
"%PYTHON%" -m pip install wheel-stub --quiet
rem soundfile: ComfyUI-TJ_NODE imports it unguarded (nodes\reflib\nodes.py) but neither ComfyUI nor that
rem pack lists it, so on a fresh PC the whole TJ_NODE pack fails to load. Installed here once for every pack.
"%PYTHON%" -m pip install soundfile --quiet
echo [PIP] Done.
:SKIP_PIP

rem Some packs (insightface, onnx, older RTX deps) move numpy. ComfyUI and many nodes
rem still need numpy 1.x - record it now and restore it at the end if it changed.
call :GET_NUMPY_VER
set "NUMPY_BEFORE=!_NPVER!"
echo.

:: -- node repositories ------------------------------------------------------
set REPOS[0]=https://github.com/ltdrdata/ComfyUI-Impact-Pack
set REPOS[1]=https://github.com/ltdrdata/ComfyUI-Impact-Subpack
set REPOS[2]=https://github.com/kijai/ComfyUI-KJNodes
set REPOS[3]=https://github.com/numz/ComfyUI-SeedVR2_VideoUpscaler
set REPOS[4]=https://github.com/cubiq/ComfyUI_FaceAnalysis
set REPOS[5]=https://github.com/1038lab/ComfyUI-RMBG
set REPOS[6]=https://github.com/Fannovel16/comfyui_controlnet_aux
set REPOS[7]=https://github.com/city96/ComfyUI-GGUF
set REPOS[8]=https://github.com/facok/comfyui-krea2-controlnet
:: Experimental - Krea2 IDENTITY / ControlNet(canny). May produce errors.
set REPOS[9]=https://github.com/lbouaraba/comfyui-krea2edit
set REPOS[10]=https://github.com/Nynxz/ComfyUI-NK2E
:: Experimental - MiniMax H3 ONE STUDIO (video). Optional accelerators/preview.
:: PDD Acc (8-step) is now core-native as a plain LoRA - use the ComfyUI-converted
:: file (...pruned_comfy.safetensors); no separate pack. H3 Cache (lihaoyun6) is
:: dropped - it global-patches an older core _forward and breaks H3 on ComfyUI 0.35+.
set REPOS[11]=https://github.com/Larryvrh/ComfyUI-MiniMax-H3-Turbo
set REPOS[12]=https://github.com/kijai/ComfyUI-SolAttn_triton
set REPOS[13]=https://github.com/Comfy-Org/Nvidia_RTX_Nodes_ComfyUI
:: MiniMax H3 reference videos (VHS_LoadVideo) and the Spectrum accelerator
set REPOS[14]=https://github.com/Kosinkadink/ComfyUI-VideoHelperSuite
set REPOS[15]=https://github.com/xmarre/ComfyUI-Spectrum-MiniMax-H3
set REPOS[16]=https://github.com/duckyshell/ComfyUI-MiniMaxH3-FirstBlockCache
set REPOS[17]=https://github.com/PlagueKind/ComfyUI-PlagueKind-Nodes
set REPOS[18]=https://github.com/designloves2/ComfyUI-sol-attn
rem Sibling pack. Ships TJ_FreeTextEncoderVRAM, TJ_RTXDeblur, the H3 Audio Lock and
rem One-Take latent-continuation nodes, TJ_MultiImageLoader, and the LLM / vision utils.
set REPOS[19]=https://github.com/designloves2/ComfyUI-TJ_NODE
rem RIFEInterpolation - the gallery's "Interpolate a finished clip" post-process.
set REPOS[20]=https://github.com/GACLove/ComfyUI-VFI
rem H3-Optimizations (Zironic) - backend-preserving VRAM optimizer + H3 Sparse Attention.
set REPOS[21]=https://github.com/Zironic/H3-Optimizations
rem OpenRouter LLM node - cloud LLM backend shared by MusicMaker (lyrics / style),
rem the image nodes' Enhance / Image-to-Prompt panel, and MiniMax H3 Image-to-Brief.
set REPOS[22]=https://github.com/gabe-init/ComfyUI-Openrouter_node
rem MusicMaker ONE STUDIO (music). Ace-Step 1.5 + MiniMax Music 3 encode/sampler nodes
rem ship with ComfyUI core; JK-AceStep-Nodes adds the JKASS quality sampler that the
rem Ace-Step engine's KSamplerSelect defaults to (sampler_name "jkass_quality").
set REPOS[23]=https://github.com/jeankassio/JK-AceStep-Nodes
rem FlashVSR VSR - MiniMax H3's 4th Upscale option (FlashVSRInitPipe/FlashVSRNodeAdv),
rem tiled diffusion video super-resolution. Model weights are NOT installed by this
rem script - download the whole "FlashVSR" folder from
rem https://huggingface.co/JunhaoZhuang/FlashVSR into ComfyUI/models/ (the node's own
rem description names this path).
set REPOS[24]=https://github.com/lihaoyun6/ComfyUI-FlashVSR_Ultra_Fast
rem Fizgig H3 Still - MiniMax H3 Image Generator's "Use Fizgig Latent" option (a true
rem one-frame latent + a decode that does not band a lone frame). No extra dependencies.
set REPOS[25]=https://github.com/shootthesound/ComfyUI-Fizgig-H3-Still
rem VOSR2 - one-step image super-resolution, the UPSCALE tab next to SeedVR2 in every image
rem node. The model bundle (~7 GB) downloads itself into models/vosr2 on its first run.
set REPOS[26]=https://github.com/ylchen333/ComfyUI-VOSR2
rem H3 Face Refine (face track / crop / per-frame denoise / stitch) - MiniMax H3 Face Refine MMH3 tab.
set REPOS[27]=https://github.com/Carasibana/ComfyUI-H3-FaceRefine
rem H3 3D latent upscaler - MiniMax H3 7+1 hi-res finish and Image Generator.
set REPOS[28]=https://github.com/LBH-123-AI/Comfyui_Minimax_h3_latent_Upscaler
rem H3 Latent Upscale Tiled (TJ) - MiniMax H3 7+1 hi-res finish, Upscaler B (TJLatentUpscaleTiledMP). Apache-2.0, external pack.
set REPOS[29]=https://github.com/designloves2/H3-Latent-Upscale-Tiled-TJ-
rem ReCaVSR - MiniMax H3's Upscale / Postprocess "ReCaVSR" method (ReCaVSRLoader / ReCaVSRUpscale), one-step streaming
rem video super-resolution on Wan2.2. Model weights are NOT installed by this script - put the transformer (int8 ConvRot
rem from https://huggingface.co/PedroMarinhoDev/ReCaVSR-ComfyUI or bf16 from https://huggingface.co/kopper/ReCaVSR) plus
rem prompt.safetensors and flashdecoder.safetensors (kopper/ReCaVSR) into ComfyUI/models/recavsr. Its requirements.txt
rem (triton, opencv-python-headless) are installed with the pack. RelayVSR (the other new method) is ComfyUI core: its model
rem (Comfy-Org/RelayVSR, diffusion_models + vae) needs no pack.
set REPOS[30]=https://github.com/PedroMarinhoDev/ComfyUI-ReCaVSR
rem MiniMaxH3Mod (RefMod) - saved image / video / audio references that ride the H3 reference path. The H3 node
rem uses it as an ON/OFF layer in Reference mode, and the Asset tab (Mods) creates / deletes the mods.
set REPOS[31]=https://github.com/Luisacaotica/ComfyUI-MiniMaxH3Mod

rem AnyFlow2 (NVIDIA, Apache-2.0) - the H3 Turbo menu's "AnyFlow2" (AnyFlow2LoraLoader / AnyFlow2Sigmas). The node
rem lives on a branch of the AnyFlow repo and goes into a folder named AnyFlow2. Its 4-step LoRA .pt files are NOT
rem downloaded here - put them in models\loras and pick them in the node's Turbo panel.
set REPOS[32]=https://github.com/NVlabs/AnyFlow
set "DIR[32]=AnyFlow2"
set "BRANCH[32]=anyflow2-comfyui"

rem Krea2 Efficient Edit (Apache-2.0) - the Krea2 EDIT tab; needs comfyui-krea2edit above.
set REPOS[33]=https://github.com/BenDLH/comfyui-krea2-efficient-edit

rem TaoMate-RefVSR (Apache-2.0) - MiniMax H3's Upscale / Postprocess "TaoMate-RefVSR". The LoRA and latent upsampler are
rem NOT downloaded here - https://huggingface.co/Denoche/ComfyUI-TaoMate-RefVSR (models\loras, models\latent_upscale_models).
set REPOS[34]=https://github.com/1Kynx/ComfyUI-TaoMate-RefVSR

rem H3 Face Refine Plus (MIT) - Face Refine's stitch-back stage (colour, wobble, detail). Needs ComfyUI-H3-FaceRefine above.
set REPOS[35]=https://github.com/AnniCodex/ComfyUI-H3-FaceRefine-Plus

rem H3 CrispVAE (GPL-3.0) - the fast video decoder MiniMax H3 uses by default. Without it the normal Video VAE decodes.
rem The model is NOT downloaded here - put minimax_h3_crispvae_int8_convrot.safetensors (1.6 GB) in models\vae:
rem https://huggingface.co/indhic-ai/MiniMax-H3-CrispVAE
set REPOS[36]=https://github.com/dheeai/ComfyUI-H3-CrispVAE

set COUNT=37
set /a LAST=COUNT-1

:: ComfyUI Manager names a folder after the pack's pyproject "name", not the repo name.
:: Cloning under the repo name next to a Manager install would register the same nodes
:: twice and break the pack. Only the packs whose two names differ are listed here, and
:: checked alongside the repo name before installing.
set "ALT[3]=seedvr2_videoupscaler"
set "ALT[13]=comfyui_nvidia_rtx_nodes"
set "ALT[16]=minimax-h3-firstblockcache"
set "ALT[20]=rife_comfyui_wrapper"
set "ALT[21]=h3-optimizations"
set "ALT[23]=comfyui-ace-step-ksampler"
set "ALT[26]=comfyui-vosr2"
set "ALT[27]=comfyui-h3-facerefine"
set "ALT[29]=comfyui-tj_latent_upscale_tiled"
set "ALT[30]=comfyui-recavsr"
set "ALT[35]=comfyui-h3-facerefine-plus"
set "ALT[36]=comfyui-h3-crispvae"

set /a N_NEW=0, N_UPD=0, N_CUR=0, N_FAIL=0

:: -- install / update loop --------------------------------------------------
:: The upper bound is computed from the list length - it used to be a literal number,
:: so adding an entry left the last repos silently uninstalled.
for /L %%i in (0,1,!LAST!) do (
    set "URL=!REPOS[%%i]!"
    set "ALTNAME=!ALT[%%i]!"
    for %%F in (!URL!) do set "FOLDER=%%~nxF"
    if defined DIR[%%i] set "FOLDER=!DIR[%%i]!"

    set /a DISP=%%i+1
    echo --------------------------------------------------------
    echo [!DISP!/%COUNT%] !FOLDER!

    set "FOUND="
    if exist "!FOLDER!\" set "FOUND=!FOLDER!"
    if not defined FOUND if defined ALTNAME if exist "!ALTNAME!\" set "FOUND=!ALTNAME!"

    if defined FOUND (
        call :UPDATE_ONE "!FOUND!"
    ) else (
        call :INSTALL_ONE "!URL!" "!FOLDER!" "!BRANCH[%%i]!"
    )
    echo.
)

echo ========================================================
echo  Summary
echo ========================================================
echo   newly installed : !N_NEW!
echo   updated         : !N_UPD!
echo   already current : !N_CUR!
echo   failed          : !N_FAIL!
echo.

rem Kandinsky ImageSR (UPSCALE tab): node pack, and the 5 GB INT8 model + FLUX VAE if missing.
if not "%PYTHON%"=="" "%PYTHON%" "!PACK_DIR!tools\setup_kandinsky.py" "!COMFY_DIR!"
echo.

rem Restore numpy if a pack moved it.
rem Changed if to  if defined to stop exit error -ELS
if not "!NUMPY_BEFORE!"=="" if not "%PYTHON%"=="" (
    call :GET_NUMPY_VER
    if defined _NPVER if not "!_NPVER!"=="!NUMPY_BEFORE!" (
        echo   [numpy] a dependency changed numpy !NUMPY_BEFORE! -^> !_NPVER! - restoring !NUMPY_BEFORE!
        "%PYTHON%" -m pip install "numpy==!NUMPY_BEFORE!" --quiet || echo   [numpy] could not restore - run: "%PYTHON%" -m pip install numpy==!NUMPY_BEFORE!
    )
)
echo.
echo  Restart ComfyUI to load the changes.
echo ========================================================
echo.
echo  [Krea2 EXPERIMENTAL - IDENTITY / ControlNet depth^&canny]
echo  These are experimental and may produce errors.
echo  Place the LoRA files below into: models\loras\
echo    - IDENTITY : krea2_identity_edit_v1_2.safetensors
echo                 https://huggingface.co/conradlocke/krea2-identity-edit
echo    - Depth    : depth control LoRA
echo                 https://huggingface.co/Patil/Krea-2-depth-controlnet
echo    - Canny    : NK2E canny LoRA
echo                 https://huggingface.co/nynxz/NK2E
echo  Depth preprocessor (depth_anything_v2_vitl.pth) auto-downloads on first use
echo  into: comfyui_controlnet_aux\ckpts\depth-anything\  (vitg/Giant NOT supported)
echo  Register the LoRA FILES in Settings; adjust values in the side-menu panel.
echo ========================================================
echo.
echo  [MiniMax H3 ONE STUDIO - EXPERIMENTAL video node]
echo  Models ^(https://huggingface.co/Comfy-Org/MiniMax-H3^):
echo    models\diffusion_models\ : minimax_h3_fl2va_*  ^(text / first-last^)
echo                               minimax_h3_ref2va_* ^(reference mode^)
echo    models\text_encoders\    : qwen3vl_*_minimax_h3_*   ^(CLIPLoader type=minimax^)
echo    models\vae\              : minimax_h3_video_vae_*  +  minimax_h3_audio_vae_*
echo                               minimax_h3_crispvae_int8_convrot ^(optional, 2x faster decoding^)
echo                               https://huggingface.co/indhic-ai/MiniMax-H3-CrispVAE
echo    models\loras\            : minimax_h3 turbo LoRA ^(optional, for Turbo^)
echo  Select them once in the node's Settings ^> Models tab.
echo ========================================================
pause
exit /b 0


:: -- read the installed numpy version into _NPVER (empty if none) -----------
:: A temp file, not  for /f ('"%PYTHON%" ... ^| findstr ...')  -- cmd /c mangles
:: a piped command whose FIRST token is a quoted path (a .venv python.exe), and
:: fails with "The filename, directory name, or volume label syntax is incorrect".
:GET_NUMPY_VER
set "_NPVER="
if "%PYTHON%"=="" exit /b 0
set "_NPTMP=%TEMP%\tj_numpy_%RANDOM%.txt"
"%PYTHON%" -m pip show numpy > "!_NPTMP!" 2>nul
for /f "tokens=2" %%v in ('findstr /b /c:"Version:" "!_NPTMP!" 2^>nul') do set "_NPVER=%%v"
del "!_NPTMP!" >nul 2>&1
exit /b 0


:: -- fresh install ----------------------------------------------------------
:INSTALL_ONE
set "U=%~1"
set "F=%~2"
echo [INSTALL] Cloning %U%
set "B=%~3"
if defined B (git clone --depth 1 --branch "%B%" "%U%" "%F%") else (git clone --depth 1 "%U%" "%F%")
if errorlevel 1 (
    echo [ERROR] git clone failed. Check your internet connection, then re-run.
    set /a N_FAIL+=1
    exit /b 0
)
echo [OK] Cloned.
set /a N_NEW+=1
call :INSTALL_REQS "%F%"
exit /b 0


:: -- update an existing install ---------------------------------------------
:UPDATE_ONE
set "F=%~1"
if not exist "%F%\.git\" (
    echo [SKIP] Present as "%F%" but not a git checkout - left untouched.
    set /a N_CUR+=1
    call :INSTALL_REQS "%F%"
    exit /b 0
)
echo [UPDATE] %F%
rem Saganaki22/ComfyUI-sol-attn was deleted from GitHub. Existing checkouts still point
rem at it, so their pull fails - repoint them at the mirror before pulling.
set "ORIGIN="
for /f "delims=" %%U in ('git -C "%F%" remote get-url origin 2^>nul') do set "ORIGIN=%%U"
echo !ORIGIN! | findstr /i "Saganaki22/ComfyUI-sol-attn" >nul && (
    echo [FIX] origin was the deleted Saganaki22 repo - now https://github.com/designloves2/ComfyUI-sol-attn
    git -C "%F%" remote set-url origin https://github.com/designloves2/ComfyUI-sol-attn
)
set "BEFORE=?"
set "AFTER=?"
for /f "delims=" %%H in ('git -C "%F%" rev-parse --short HEAD 2^>nul') do set "BEFORE=%%H"
git -C "%F%" pull --ff-only
if errorlevel 1 (
    echo [WARN] Could not fast-forward ^(local edits, or a pinned version^). Left untouched.
    set /a N_CUR+=1
    call :INSTALL_REQS "%F%"
    exit /b 0
)
for /f "delims=" %%H in ('git -C "%F%" rev-parse --short HEAD 2^>nul') do set "AFTER=%%H"
if "!BEFORE!"=="!AFTER!" (
    echo [OK] Already up to date ^(!AFTER!^).
    set /a N_CUR+=1
) else (
    echo [OK] Updated !BEFORE! -^> !AFTER!
    set /a N_UPD+=1
)
call :INSTALL_REQS "%F%"
exit /b 0


:: -- requirements for one pack ----------------------------------------------
:INSTALL_REQS
set "F=%~1"
if "%PYTHON%"=="" exit /b 0
if not exist "%F%\requirements.txt" exit /b 0

echo [PIP] Checking requirements...
set "REQ_FILE=%F%\requirements.txt"
set "REQ_FILTERED=%TEMP%\tj_req_%RANDOM%.txt"

rem dlib builds from source and needs cmake plus a C++ toolchain - the usual reason
rem this script "fails" for people. Filter it out and install the prebuilt wheel
rem (dlib-bin) below instead.
findstr /v /i /r "^dlib" "%REQ_FILE%" > "%REQ_FILTERED%"

for %%A in ("%REQ_FILTERED%") do set "REQSIZE=%%~zA"
if not "%REQSIZE%"=="0" (
    "%PYTHON%" -m pip install -r "%REQ_FILTERED%" --quiet
    if errorlevel 1 (
        rem pip builds each package in an isolated environment that does NOT inherit the
        rem build tools installed above, so a package needing wheel_stub fails there even
        rem though it is present globally. Dropping the isolation lets it use them - this
        rem is what makes the RTX nodes install.
        echo [PIP] Retrying with --no-build-isolation...
        "%PYTHON%" -m pip install -r "%REQ_FILTERED%" --no-build-isolation --quiet
        if errorlevel 1 (
            echo [WARN] Some requirements failed - this pack may not load.
        ) else (
            echo [PIP] Done ^(retried with --no-build-isolation^).
        )
    ) else (
        echo [PIP] Done.
    )
)

findstr /i /r "^dlib" "%REQ_FILE%" >nul
if not errorlevel 1 (
    echo [PIP] Installing dlib ^(prebuilt wheel, no cmake needed^)...
    "%PYTHON%" -m pip install dlib-bin --quiet
    if errorlevel 1 (
        echo [WARN] dlib skipped - face-analysis features needing it will not work.
        echo        ^(Optional: install CMake + Visual Studio Build Tools, then run:
        echo         "%PYTHON%" -m pip install dlib^)
    ) else (
        echo [PIP] dlib installed.
    )
)

del "%REQ_FILTERED%" >nul 2>&1
exit /b 0
