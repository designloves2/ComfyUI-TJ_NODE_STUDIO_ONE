// Saves only what changed on THIS screen, so a tab that was opened earlier does not put its old
// values back over settings changed somewhere else since (another tab, the web app, another node).
//
// `owner` is the node's state object. What the server is known to hold is remembered per owner:
// filled by `read`, updated by every `save`.
const known = new WeakMap();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The server's values were read for this node. */
export const configRead = (owner) => known.has(owner);

export function makeConfigSync(url, fetchApi) {
  async function getConfig(owner) {
    const r = await fetchApi(url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const cfg = await r.json();
    if (owner) known.set(owner, { ...cfg });
    return cfg;
  }

  /** With `owner`, only the values that differ from what the server is known to hold are sent.
   *  `all: true` sends the whole patch (one value the user just picked). */
  async function saveConfig(patch, owner, { all = false } = {}) {
    const base = owner && known.get(owner);
    const send = base && !all ? Object.fromEntries(Object.entries(patch).filter(([k, v]) => !same(base[k], v))) : patch;
    if (!Object.keys(send).length) return { ok: true };
    if (base) Object.assign(base, send);          // right away: a second save may follow before this one is answered
    const forget = () => { if (base) for (const k of Object.keys(send)) if (same(base[k], send[k])) delete base[k]; };
    try {
      const r = await fetchApi(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(send) });
      if (!r.ok) forget();                        // not stored: the next save sends it again
      return r;
    } catch (e) { forget(); throw e; }
  }
  return { getConfig, saveConfig };
}
