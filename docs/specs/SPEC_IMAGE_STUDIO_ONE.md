# Image Studio ONE (TJ) — all image models in one node

User request (2026-12-09): one node for the image models, like MusicMaker holds three engines. The web app is already built this way (one page, a tab per model). The single nodes stay until this one is complete; then the user removes them. MiniMax H3 stays separate.

Tabs, in this order — Image Generation: Krea 2, Moss, Z-Image, Anima, SDXL. Image Editing: Qwen 2.1, Qwen 2511 (the user wrote 2509; the node that exists is Qwen Image Edit 2511), Flux 2 Klein.
Input / output widgets are the same for every image node (`prompt_override`, `pipe` → `image`, `prompt`, `settings`).

## How it works (phase 1, v1.81.0)
- Server: `ImageStudioOneTJNode` in `nodes.py` ("Image Studio ONE (TJ)"). The eight `_*_last_images` stores are `_StampedDict`s; the node returns the result of the model that wrote this node's id last.
- Page: `web/one_node_image_studio.js`. A tab bar plus a stage. On first use of a tab it builds that model's UI by calling the single node's own `nodeType.prototype._buildUI` (read from `LiteGraph.registered_node_types[<class>]`) on a `Proxy` of the combined node. The proxy keeps the per-model bits apart: `addDOMWidget` hands the model's root element to the stage, `size`/`setSize` add the tab bar height, `_tj*` / `_extraH` / `onRemoved` are stored per model.
- Per-model state rides in its own hidden widget `tj_state_<model>` (all created up front, so workflow files restore by position); the active tab is stored in `tj_image_studio_tab`. `shared/node_state.js` reads the widget name from `node._tjStateName`. A model mounted after the workflow loaded gets its saved state back (the build writes defaults, so the held value is put back before `restoreNodeState`).
- Each model's own root keeps `data-tj-node`, so every shared feature (RunningHub 🔎, translation, history, Node Skin by node type) keeps working per model. Settings and gallery are still each model's own (phase 2 and 3).

## Phases
1. Skeleton: node, tabs, eight models, in/out, newest result (done, v1.81.0).
2. One settings window (v1.82.0, done): the ⚙ in the tab bar opens it; model settings, shared LLM/Translation/Node Skin and an Output list of every model's save folder; it drives each model's own settings window and Save Folder field.
3. One gallery for all model folders (the node's existing folder-tree gallery). Not started.

## Known limits of phase 1
- The Model / CLIP / VAE override slots a model can add to the node are not removed when its tab is left.
- Models can generate at the same time in the background; the output slot returns the newest result.
- Node Skin: the node has its own skin key (`image_studio`: frame, tab strip, panels); each model keeps its own skin for its inside (their style sheets are shared with the single nodes).
