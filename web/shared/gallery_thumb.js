// Gallery cards load a server-cached thumbnail; the full-size /view is only the fallback.
// Cards created in the same tick are fetched together: through a tunnel each request costs
// a full round trip, so sixty cards as sixty requests is the bottleneck, not their size.
const CHUNK = 30;
let queue = [];

// The batch route is a POST, which the browser never caches, so every reopened gallery downloaded every
// thumbnail again. They are kept here instead: in memory, and in IndexedDB so a page reload keeps them.
// The key carries the file's mtime, so a changed picture is fetched again.
const MAX_STORED = 5000;
const mem = new Map();
const keyOf = (img, root) => img.mtime ? `${root}|${img.subfolder || ""}|${img.filename}|${img.mtime}` : "";

let dbPromise = null;
function openDb() {
  return dbPromise ||= new Promise((resolve) => {
    try {
      const r = indexedDB.open("tj_gallery_thumbs", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("t");
      r.onerror = () => resolve(null);
      r.onsuccess = () => {
        const db = r.result;
        const n = db.transaction("t").objectStore("t").count();
        n.onsuccess = () => { if (n.result > MAX_STORED) db.transaction("t", "readwrite").objectStore("t").clear(); };
        resolve(db);
      };
    } catch (e) { resolve(null); }   // no storage: the memory cache still works
  });
}

async function readStored(keys) {
  const db = await openDb();
  if (!db) return;
  await new Promise((resolve) => {
    try {
      const tx = db.transaction("t");
      for (const k of keys) {
        const r = tx.objectStore("t").get(k);
        r.onsuccess = () => { if (r.result) mem.set(k, r.result); };
      }
      tx.oncomplete = tx.onerror = tx.onabort = () => resolve();
    } catch (e) { resolve(); }
  });
}

async function writeStored(entries) {
  const db = await openDb();
  if (!db || !entries.length) return;
  try {
    const store = db.transaction("t", "readwrite").objectStore("t");
    for (const [k, v] of entries) store.put(v, k);
  } catch (e) { /* storage full or blocked: not an error for the gallery */ }
}

function singleUrl(img, root) {
  const q = `filename=${encodeURIComponent(img.filename)}&subfolder=${encodeURIComponent(img.subfolder || "")}`;
  return { thumb: `/tj_shared/thumb?${q}&root=${root}&t=${img.mtime || ""}`, full: `/view?${q}&type=${root}` };
}

function loadSingle(job) {
  const { thumb, full } = singleUrl(job.img, job.root);
  job.im.onerror = () => { job.im.onerror = null; job.im.src = full; };
  job.im.src = thumb;
}

async function flush() {
  let jobs = queue;
  queue = [];
  await readStored(jobs.map(j => j.key).filter(Boolean));
  jobs = jobs.filter(j => { const hit = j.key && mem.get(j.key); if (hit) j.im.src = hit; return !hit; });
  for (let i = 0; i < jobs.length; i += CHUNK) {
    const chunk = jobs.slice(i, i + CHUNK);
    let thumbs = [];
    try {
      const r = await fetch("/tj_shared/thumbs", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: chunk.map(j => ({ root: j.root, filename: j.img.filename, subfolder: j.img.subfolder || "" })) }),
      });
      thumbs = (await r.json()).thumbs || [];
    } catch (e) { /* every card in the chunk falls back to its own request */ }
    const fresh = [];
    chunk.forEach((job, k) => {
      if (!thumbs[k]) return loadSingle(job);
      job.im.src = thumbs[k];
      if (job.key) { mem.set(job.key, thumbs[k]); fresh.push([job.key, thumbs[k]]); }
    });
    writeStored(fresh);
  }
}

export function setThumb(im, img, root = "output") {
  im.decoding = "async";
  const key = keyOf(img, root);
  if (key && mem.has(key)) { im.src = mem.get(key); return; }
  if (!queue.length) queueMicrotask(() => setTimeout(flush, 0));
  queue.push({ im, img, root, key });
}

// "Cache" button: builds the thumbnails the gallery scope is still missing (or that are
// stale) in one go. getScope() -> { root, subfolder, recursive }, read at click time.
export function wireCacheButton(button, getScope) {
  const label = button.textContent;
  button.title = "Build the missing thumbnails for this gallery";
  button.addEventListener("click", async () => {
    if (button.disabled) return;
    button.disabled = true;
    button.textContent = "⏳ Caching…";
    try {
      const r = await fetch("/tj_shared/build_thumbs", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(getScope()),
      });
      const d = await r.json();
      button.textContent = d.ok
        ? `✓ ${d.built} built · ${d.skipped} cached${d.failed ? ` · ${d.failed} failed` : ""}`
        : `⚠ ${d.error || "failed"}`;
    } catch (e) {
      button.textContent = "⚠ failed";
    }
    setTimeout(() => { button.textContent = label; button.disabled = false; }, 4000);
  });
}
