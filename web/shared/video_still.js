// video_still.js — a still picture for a video card, without keeping a <video> per card.
// Output clips use the server's first-frame JPEG. Anything it cannot make (input folder clips)
// is grabbed in the browser: only for cards that are on screen, a few at a time.
const queue = [];
let running = 0;

function pump() {
  while (running < 3 && queue.length) {
    const { img, url } = queue.shift();
    if (!img.isConnected) continue;
    running++;
    const v = document.createElement("video");
    v.muted = true; v.preload = "auto";
    let done = false;
    const finish = () => {
      if (done) return;
      done = true; clearTimeout(timer); running--;
      v.removeAttribute("src"); v.load(); pump();
    };
    const timer = setTimeout(finish, 8000);
    v.addEventListener("loadeddata", () => {
      try {
        const c = document.createElement("canvas");
        c.width = 320; c.height = Math.max(1, Math.round(320 * v.videoHeight / v.videoWidth));
        c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
        img.src = c.toDataURL("image/jpeg", 0.8);
      } catch { /* leave the card black; hovering still plays it */ }
      finish();
    });
    v.addEventListener("error", finish);
    v.src = url;
  }
}

const seen = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    seen.unobserve(e.target);
    queue.push({ img: e.target, url: e.target.dataset.tjVideo });
  }
  pump();
});

/** Fill `img` with a still of the clip. `row` needs filename, subfolder and type; `url` plays it. */
export function setVideoStill(img, row, url) {
  const grab = () => {
    img.style.opacity = "0";
    img.addEventListener("load", () => { img.style.opacity = "1"; });
    img.dataset.tjVideo = url;
    img.removeAttribute("src");
    seen.observe(img);
  };
  if (/[?&]type=input(&|$)/.test(url)) { grab(); return; }
  img.addEventListener("error", grab, { once: true });
  img.loading = "lazy";
  img.src = `/minimax_h3_one/thumb?filename=${encodeURIComponent(row.filename)}&subfolder=${encodeURIComponent(row.subfolder || "")}`;
}
