# RunningHub 커스텀 노드 등록 요청문 (초안, 아직 보내지 않음)

## 중문 (보낼 때 이쪽 권장)

您好！我是以下自定义节点包的开发者，希望申请在 RunningHub 上安装这些节点包的**全部节点**：

- https://github.com/designloves2/ComfyUI-TJ_NODE (86 nodes)
- https://github.com/designloves2/H3-Latent-Upscale-Tiled-TJ- (3 nodes)
- https://github.com/designloves2/ComfyUI-TJ_NODE_STUDIO_ONE (21 nodes)

我的工作流会用到这些包里的大部分节点，所以请尽量安装整个包。如果有些节点无法通过审核或存在问题，请告诉我是哪些节点、什么原因，我可以修改后重新发布到 GitHub，或直接以文件形式提供给您。其余没有问题的节点希望能先安装。

目前最急需的是：`TJLatentUpscaleTiledMP`、`TJ_H3_AudioLock`、`TJ_H3_LatentContinuation`、`TJ_H3Reference`、`TJ_SkinRetouch`。

另外：模型库里有 `moge_3_vitg_fp16.safetensors`，但 `Load MoGe Model` 节点的下拉列表里没有（只有 `moge_2_vitl_normal_fp16.safetensors`）。请帮忙把它加到该节点的列表中。

谢谢！

## English

Hello, I am the developer of the node packs below and would like to request **all nodes** of these packs on RunningHub:

- https://github.com/designloves2/ComfyUI-TJ_NODE (86 nodes)
- https://github.com/designloves2/H3-Latent-Upscale-Tiled-TJ- (3 nodes)
- https://github.com/designloves2/ComfyUI-TJ_NODE_STUDIO_ONE (21 nodes)

My workflows use most of these nodes, so please install the whole packs if possible. If some nodes cannot pass review or have problems, please tell me which ones and why. I can fix them and publish again on GitHub, or send you the files. I would appreciate having the other nodes installed first.

Most urgent: `TJLatentUpscaleTiledMP`, `TJ_H3_AudioLock`, `TJ_H3_LatentContinuation`, `TJ_H3Reference`, `TJ_SkinRetouch`.

Also: `moge_3_vitg_fp16.safetensors` is in the model library, but the `Load MoGe Model` node does not list it (only `moge_2_vitl_normal_fp16.safetensors`). Please add it to that node's list.

Thank you.

## 附录 / Appendix — 全部节点 / all nodes

### ComfyUI-TJ_NODE (86)

- `DynamicImageBatch` — Dynamic Image Batch(TJ)
- `DynamicImageBatchEclipse` — Dynamic Image Batch(Eclipse-TJ)
- `Klein4BLoRAAnalyzer` — Klein 4B LoRA Analyzer (TJ)
- `Klein9BLoRAAnalyzer` — Klein 9B LoRA Analyzer (TJ)
- `Krea2LoRAAnalyzer` — Krea2 LoRA Analyzer (TJ)
- `TJShortcutLauncher` — Shortcut Launcher (TJ)
- `TJ_BatchToMinimaxH3` — Batch to MinimaxH3 (TJ)
- `TJ_BatchToMultiOutput` — Batch to Multi Image Output(TJ)
- `TJ_CameraPanel` — Camera Control (TJ)
- `TJ_CustomLLM` — LLM (TJ)
- `TJ_EnhancedKSampler` — Enhanced KSampler (TJ)
- `TJ_Flux2Klein` — Flux2 Klein 4B/9B (TJ)
- `TJ_FreeTextEncoderVRAM` — Free Text Encoder VRAM (TJ)
- `TJ_GetNode` — Get Node (TJ)
- `TJ_GoStop` — Go & Stop (TJ)
- `TJ_H3ImageToVideo` — MiniMax H3 Image to Video (TJ)
- `TJ_H3Reference` — MiniMax H3 Reference to Video (TJ)
- `TJ_H3_AudioLock` — MiniMax H3 Audio Lock (TJ)
- `TJ_H3_LatentContinuation` — MiniMax H3 Latent Continuation (TJ)
- `TJ_H3_LoadLatentCheckpoint` — MiniMax H3 Load Latent Checkpoint (TJ)
- `TJ_H3_OneTakeSampler` — MiniMax H3 One-Take Sampler (TJ)
- `TJ_H3_Output` — MiniMax H3 Output (TJ)
- `TJ_H3_SaveLatentCheckpoint` — MiniMax H3 Save Latent Checkpoint (TJ)
- `TJ_H3_Sequencer` — MiniMax H3 Sequencer (TJ)
- `TJ_ImageToPrompt` — Image to Prompt (TJ)
- `TJ_ImagesCompareSheetQueueLoop` — Images Compare Sheet - Queue Loop (TJ)
- `TJ_IndexLoRALoader` — Index LoRA Loader (TJ)
- `TJ_IndexLoRALoaderCounter` — Index LoRA Loader Counter (TJ)
- `TJ_LEDDisplay` — LED Display (TJ)
- `TJ_LLMContentQualityController` — LLM Content Quality Controller (TJ)
- `TJ_LTX25ClipLoaderGGUF` — LTX25 CLIP GGUF LOADER (TJ)
- `TJ_LTX2Sampler` — LTX2. TJ Sampler
- `TJ_MaskColorFill` — Mask Color Fill (TJ)
- `TJ_ModelSetLoader` — Model Set Loader (TJ)
- `TJ_MultiGetNode` — Multi Get Node (TJ)
- `TJ_MultiImageLoader` — Multi Image Loader (TJ)
- `TJ_MultiModelSelecter` — Multi Model Selecter (TJ)
- `TJ_MultiRouter` — Multi Router(TJ)
- `TJ_MultiSwitch` — Multi Switch (TJ)
- `TJ_NODE_Krea2ClipLoaderGGUF` — KREA2 CLIP GGUF LOADER (TJ)
- `TJ_NODE_Krea2UnetLoaderGGUF` — KREA2 UNET GGUF LOADER (TJ)
- `TJ_NODE_RTXDeblur` — RTX Deblur (TJ)
- `TJ_NODE_RTXDenoise` — RTX Denoise (TJ)
- `TJ_NODE_RTXVSR` — RTX VSR (TJ)
- `TJ_OllamaLLMLoader` — Ollama LLM Loader (TJ)
- `TJ_PromptDBBridge` — PromptDBBridge(TJ)
- `TJ_PromptDBLoader` — PromptDBLoader(TJ)
- `TJ_PromptDBSave` — PromptDBSave(TJ)
- `TJ_PromptEnhancer` — Prompt Enhancer (TJ)
- `TJ_PromptQueue` — MiniMax H3 Prompt Queue (TJ)
- `TJ_PromptShowLocker` — Prompt Show & Locker (TJ)
- `TJ_PromptStudio` — Prompt Studio (TJ)
- `TJ_PromptText` — Prompt Text (TJ)
- `TJ_QueueLoop` — Queue Loop (TJ)
- `TJ_RefAssetBrowser` — Reference Asset Browser (TJ)
- `TJ_RefAssetRegister` — Reference Asset Register (TJ)
- `TJ_RefProjectSave` — Reference Project Save (TJ)
- `TJ_Resolution` — Resolution (TJ)
- `TJ_SCAIL2ColoredMask` — Create SCAIL-2 Colored Mask (TJ)
- `TJ_SaveAndPreviewImage` — Save & Preview Image (TJ)
- `TJ_SaveAndPreviewVideo` — Save & Preview Video (TJ)
- `TJ_SaveImage_EclipseSubsequent` — Save Image(Eclipse Suffix-TJ)
- `TJ_SaveImage_Primary` — Save Image(Primary-TJ)
- `TJ_SaveImage_Subsequent` — Save Image(Suffix-TJ)
- `TJ_SaveTextFile` — Save Text File (TJ)
- `TJ_SaveWithOriginalNames` — Save With Original Names (TJ)
- `TJ_SceneMaker` — Scene Maker (TJ)
- `TJ_SceneMakerResultPipe` — Scene Maker Result - pipe(TJ)
- `TJ_Send` — Send (TJ)
- `TJ_SendPoint` — Send Point (TJ)
- `TJ_SetNode` — Set Node (TJ)
- `TJ_ShowAny` — Show Any (TJ)
- `TJ_SkinRetouch` — Skin Retouch (TJ)
- `TJ_SmartConverter` — Smart Converter (TJ)
- `TJ_SmartShow` — Smart show (TJ)
- `TJ_TQDScoreEstimate` — TQD Score Estimate (TJ)
- `TJ_TextConcatenate` — Text Concatenate (TJ)
- `TJ_TextEncodeQwenImage21` — Text Encode Qwen Image 2.1 (TJ)
- `TJ_UniversalCalculator` — Universal Calculator (TJ)
- `TJ_VideoGridComparer` — Video Grid Comparer (TJ)
- `TJ_VideoResize` — Video Resize (TJ)
- `TJ_ZITControlNet` — ZIT ControlNet (TJ)
- `TJ_ZImageTurbo` — Z-Image Turbo (TJ)
- `TimeSegmentListNode` — Time Segment List (TJ)
- `WanSCAILExtendSampler` — Wan SCAIL Extend Sampler (TJ)
- `ZImageLoRAAnalyzer` — Z-Image LoRA Analyzer (TJ)

### ComfyUI-TJ_LATENT_UPSCALE_TILED (3)

- `TJH3DualScheduler` — H3 Dual Scheduler (TJ)
- `TJLatentUpscaleTiledMP` — H3 Latent Upscale Tiled (TJ)
- `TJLatentUpscaleV2` — H3 Latent Upscale V2 (TJ)

### ComfyUI-TJ_NODE_STUDIO_ONE (21)

- `AnimaOneTJNode` — Anima ONE STUDIO (TJ)
- `CleanLatentSliceTJ25` — Clean Latent Slice (TJ 2.5)
- `Flux2KleinOneTJNode` — Flux.2 Klein ONE STUDIO (TJ)
- `ItdaStudioOneTJNode` — ITDA ONE STUDIO (TJ)
- `Krea2OneTJNode` — Krea 2 ONE STUDIO (TJ)
- `LTX25OneTJNode` — LTX 2.5 ONE STUDIO (TJ)
- `LTXChunkAssemblerTJ25` — LTX Chunk Assembler (TJ 2.5)
- `LTXChunkWriterTJ25` — LTX Chunk Writer (TJ 2.5)
- `LTXDirectorCropGuidesTJ25` — LTX Director Crop Guides (TJ 2.5)
- `LTXDirectorGuideTJ25` — LTX Director Guide (TJ 2.5)
- `LTXDirectorTJ25` — LTX Director (TJ 2.5)
- `MiniMaxH3OneTJNode` — MiniMax H3 ONE STUDIO (TJ)
- `MossImageOneTJNode` — Moss Image ONE STUDIO (TJ)
- `MusicMakerOneTJNode` — MusicMaker ONE STUDIO (TJ)
- `QwenImage21OneTJNode` — QWEN IMAGE 2.1 ONE STUDIO (TJ)
- `QwenImageEdit2511OneTJNode` — Qwen Image Edit 2511 ONE STUDIO (TJ)
- `SDXLOneTJNode` — SDXL ONE STUDIO (TJ)
- `TJStudioOneTextOutput` — TJ Studio ONE — Text Output
- `TJ_RTXDeblur` — RTX Deblur (TJ)
- `VertexImageOneTJNode` — Vertex Image ONE STUDIO (TJ)
- `ZImageTurboOneNode` — Z-Image ONE STUDIO (TJ)
