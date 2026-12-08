// asset_tab.js — the "Asset" tab of the image nodes: the shared asset browser limited to image assets
// (images and image sets), shown in place of the node's main row. One instance per node:
//   const assetTab = createAssetTab(() => mainRow, RIGHT_H, () => renderPills());
//   pillsWrap.appendChild(assetTab.bar(modeBar, MODES, state.mode, onSelect));
import { mountAssetBrowser } from "./reflib_browser.js";

export function createAssetTab(getMainRow, height, rerender) {
  let on = false, browser = null, holder = null, shownFor = null;
  function set(next) {
    if (next === on) return;
    const main = getMainRow();
    on = next;
    if (on && !browser) {
      browser = mountAssetBrowser({ height, imageOnly: true });
      holder = document.createElement("div");
      holder.appendChild(browser.el);
      main.after(holder);
    }
    main.style.display = on ? "none" : "flex";
    if (holder) holder.style.display = on ? "block" : "none";
    if (on) browser.reload(); else browser?.stop();
  }
  return {
    bar(modeBar, modes, active, onSelect) {
      if (on && active !== shownFor) set(false);   // something else switched the mode (Send to, gallery)
      shownFor = active;
      return modeBar([{ key: "assets", label: "Asset", enabled: true, hint: "Reference asset library (images)" }, ...modes],
        on ? "assets" : active, key => {
          if (key === "assets") { set(true); rerender(); return; }
          set(false);
          onSelect(key);
        });
    },
  };
}
