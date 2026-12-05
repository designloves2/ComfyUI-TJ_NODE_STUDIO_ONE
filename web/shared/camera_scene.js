// camera_scene.js — camera state rules and the 3D scene (the ANGLE panel's scene), copied from ComfyUI-TJ_NODE
// web/tj_camera_panel.js (same author), with one difference besides the exports: the teal arc sets the ANGLE
// (low / eye / high) and an orange vertical bar at the left edge sets the camera HEIGHT.

export const COL_H = "#e91e8c", COL_V = "#00e5c8", COL_Z = "#ffd740", COL_Y = "#ff8c1a", ACCENT = "#7612DA";

export const DEFAULT_STATE = {
    version: 1, azimuth: 0, subject_heading: 0, height: "standing", angle: "eye",
    lateral: "center", distance: "waist", frame_pos: "none", lens: "50", focus: "none",
};

export const HEIGHTS = [["ground", "바닥"], ["waist", "허리", true], ["seated", "앉은 눈높이"], ["standing", "선 눈높이"], ["above", "머리 위"], ["overhead", "바로 위"]];
export const ANGLE_BUTTONS = [["low", "로우 앵글"], ["eye", "아이 레벨"], ["high", "하이 앵글"]];
export const ANGLES = { ground: ["low", "eye"], waist: ["eye", "low", "high"], seated: ["eye", "low", "high"], standing: ["eye", "low", "high"], above: ["high", "eye"], overhead: ["high"] };
export const DISTANCES = [["ecu", "초근접"], ["cu", "얼굴"], ["mcu", "가슴 위"], ["waist", "허리 위", true], ["knee", "무릎 위", true], ["full", "전신"], ["wide", "원경"]];
export const LATERALS = [["center", "중앙"], ["left", "왼쪽으로"], ["right", "오른쪽으로"], ["shoulder", "어깨 너머"]];
export const FRAMES = [["none", "지정 안 함"], ["left", "왼쪽 1/3"], ["center", "중앙"], ["right", "오른쪽 1/3"]];
export const LENSES = [["none", "지정 안 함"], ["24", "24mm"], ["35", "35mm"], ["50", "50mm"], ["85", "85mm"], ["135", "135mm"]];
export const FOCUSES = [["none", "지정 안 함"], ["eyes", "눈", true], ["subject", "인물 전체"], ["deep", "전체 선명"]];

export const VIEW_NAMES = { 0: "정면", 45: "오른쪽 앞 3/4 (화면 오른쪽 향함)", 90: "오른쪽 옆모습", 135: "오른쪽 뒤 3/4 (화면 오른쪽 향함)", 180: "뒷모습", 225: "왼쪽 뒤 3/4 (화면 왼쪽 향함)", 270: "왼쪽 옆모습", 315: "왼쪽 앞 3/4 (화면 왼쪽 향함)" };

const rad = (d) => (d * Math.PI) / 180;
const mod = (a, n) => ((a % n) + n) % n;
const viewOf = (st, reference) => mod(st.azimuth - (reference ? 0 : st.subject_heading), 360);

export function normalizeState(raw) {
    let data = raw;
    if (typeof data === "string") { try { data = JSON.parse(data || "{}"); } catch (_) { data = {}; } }
    const st = { ...DEFAULT_STATE };
    if (data && typeof data === "object") {
        for (const key of ["azimuth", "subject_heading"]) {
            const v = Number(data[key]);
            if (Number.isFinite(v)) st[key] = mod(Math.round(v / 45) * 45, 360);
        }
        const lists = { height: HEIGHTS, distance: DISTANCES, lateral: LATERALS, frame_pos: FRAMES, lens: LENSES, focus: FOCUSES };
        for (const [key, list] of Object.entries(lists)) {
            if (list.some((o) => o[0] === String(data[key]))) st[key] = String(data[key]);
        }
        st.angle = data.angle;
        if (data.values === true) st.values = true;   // numbers in the sentence (off = no key)
    }
    if (!ANGLES[st.height].includes(st.angle)) st.angle = ANGLES[st.height][0];
    if (st.distance === "wide" && st.focus === "eyes") st.focus = "subject";
    return st;
}

// ── 3D ──────────────────────────────────────────────────────────────────────
// createScene() below is the code of ONE STUDIO web/qwen2511/ui_angle_qe.js (same author).
const V_MIN = -45, V_MAX = 75, Z_MIN = 1, Z_MAX = 10;
const H_OFFSET = 320;   // display H=0 maps to world azimuth 320°

const COL_CAM = "#e91e8c";

// positions of the steps on the arc (angle, degrees), the height bar (same scale) and the rod (1..10)
export const ANGLE_V = { low: -30, eye: 0, high: 45 };
export const HEIGHT_V = { ground: -40, waist: -25, seated: -12, standing: 0, above: 35, overhead: 70 };
export const DIST_Z = { ecu: 1, cu: 2.3, mcu: 3.6, waist: 5, knee: 6.5, full: 8, wide: 10 };
export const nearestKey = (table, value) => Object.keys(table).reduce((b, k) => (Math.abs(table[k] - value) < Math.abs(table[b] - value) ? k : b));
export const nearestAzimuth = (deg) => mod(Math.round(deg / 45) * 45, 360);

export function createScene(st, onChange) {
  const W = 280, SH = 280;
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = SH;
  cv.style.cssText = "position:absolute;left:50%;top:0;transform:translateX(-50%);height:100%;aspect-ratio:1;max-width:100%;object-fit:contain;cursor:default;border-radius:8px;touch-action:none;";
  cv.width = W * 2; cv.height = SH * 2;                 // sharp when the node is large
  const ctx = cv.getContext("2d");

  const VIEW_ELEV = 28 * Math.PI / 180;
  // Rotate viewer so world H_OFFSET direction (320°) faces front-bottom of ring
  const VIEW_AZ   = (360 - H_OFFSET) * Math.PI / 180;   // 40°
  const CX = W / 2, CY = SH * 0.54;
  const R = W * 0.37;

  // World → screen: Y-axis rotation (VIEW_AZ) then X-axis tilt (VIEW_ELEV)
  function proj(wx, wy, wz) {
    const ca = Math.cos(VIEW_AZ), sa = Math.sin(VIEW_AZ);
    const rx  = wx * ca + wz * sa;          // rotate around Y
    const rz0 = -wx * sa + wz * ca;
    const ry  = wy * Math.cos(VIEW_ELEV) - rz0 * Math.sin(VIEW_ELEV);  // rotate around X
    const rz  = wy * Math.sin(VIEW_ELEV) + rz0 * Math.cos(VIEW_ELEV);
    return [CX + R * rx, CY - R * ry, rz];
  }

  // ── Line-proximity finders ───────────────────────────────────────────────────
  // Returns { dist, value } for nearest point on each geometric line

  function nearestOnRing(mx, my) {
    // Azimuth ring: sample 360 world-angle points, return display-angle (world - H_OFFSET)
    let bestDisplay = 0, bestDist = Infinity;
    for (let i = 0; i < 360; i++) {
      const worldA = ((i + H_OFFSET) % 360) * Math.PI / 180;
      const [sx, sy] = proj(Math.sin(worldA), 0, Math.cos(worldA));
      const d = Math.hypot(mx-sx, my-sy);
      if (d < bestDist) { bestDist=d; bestDisplay=i; }
    }
    return { dist:bestDist, value:bestDisplay };
  }

  // V arc is drawn at a larger radius to avoid crossing the H ring
  const ARC_R = 1.22;

  function nearestOnArc(mx, my) {
    // Elevation arc at current H azimuth (offset radius ARC_R): sample V_MIN..V_MAX
    const h = st.angleHorizontal ?? 0;
    const worldHr = ((h + H_OFFSET) % 360) * Math.PI / 180;
    let bestV = 0, bestDist = Infinity;
    for (let vi = V_MIN*2; vi <= V_MAX*2; vi++) {
      const vd = vi * 0.5;
      const vr = vd * Math.PI / 180;
      const [sx, sy] = proj(ARC_R*Math.cos(vr)*Math.sin(worldHr), ARC_R*Math.sin(vr), ARC_R*Math.cos(vr)*Math.cos(worldHr));
      const d = Math.hypot(mx-sx, my-sy);
      if (d < bestDist) { bestDist=d; bestV=vd; }
    }
    return { dist:bestDist, value:bestV };
  }

  function nearestOnRod(mx, my) {
    // Rod from subject (0,0.05,0) to camera position
    const sub = proj(0, 0.05, 0);
    const h = st.angleHorizontal ?? 0, v = st.angleVertical ?? 0;
    const worldHr = ((h + H_OFFSET) % 360) * Math.PI / 180, vr = v*Math.PI/180;
    const cam = proj(Math.cos(vr)*Math.sin(worldHr), Math.sin(vr), Math.cos(vr)*Math.cos(worldHr));
    const dx = cam[0]-sub[0], dy = cam[1]-sub[1];
    const len2 = dx*dx + dy*dy;
    if (len2 < 4) return { dist:Infinity, value:st.angleZoom??4 };
    // Project mouse onto rod segment, clamp t to [0.05, 0.95]
    let t = ((mx-sub[0])*dx + (my-sub[1])*dy) / len2;
    t = Math.max(0.05, Math.min(0.95, t));
    const px = sub[0]+t*dx, py = sub[1]+t*dy;
    return { dist:Math.hypot(mx-px, my-py), value: Z_MIN + t*(Z_MAX-Z_MIN) };
  }

  // Height bar: a vertical line fixed at the left edge. V_MIN at the bottom, V_MAX at the top.
  const BAR_X = 14, BAR_TOP = CY - R * 1.15, BAR_BOTTOM = CY + R * 0.8;
  const barY = value => BAR_BOTTOM - (value - V_MIN) / (V_MAX - V_MIN) * (BAR_BOTTOM - BAR_TOP);
  function nearestOnBar(mx, my) {
    const y = Math.max(BAR_TOP, Math.min(BAR_BOTTOM, my));
    return { dist:Math.hypot(mx - BAR_X, my - y), value:V_MIN + (BAR_BOTTOM - y) / (BAR_BOTTOM - BAR_TOP) * (V_MAX - V_MIN) };
  }

  // ── Draw helpers ─────────────────────────────────────────────────────────────
  function shadeHex(hex, p) {
    const n=parseInt(hex.replace("#",""),16);
    return `rgb(${Math.max(0,Math.min(255,((n>>16)&255)+p))},${Math.max(0,Math.min(255,((n>>8)&255)+p))},${Math.max(0,Math.min(255,(n&255)+p))})`;
  }
  function sphere3d(sx, sy, r, color, glowA=0.3) {
    ctx.save();
    const g1=ctx.createRadialGradient(sx,sy,0,sx,sy,r*2.4);
    g1.addColorStop(0,color); g1.addColorStop(1,"transparent");
    ctx.fillStyle=g1; ctx.globalAlpha=glowA;
    ctx.beginPath(); ctx.arc(sx,sy,r*2.4,0,2*Math.PI); ctx.fill();
    ctx.globalAlpha=1;
    const g2=ctx.createRadialGradient(sx-r*.3,sy-r*.3,r*.05,sx,sy,r);
    g2.addColorStop(0,"#fff"); g2.addColorStop(0.2,color); g2.addColorStop(1,shadeHex(color,-55));
    ctx.fillStyle=g2; ctx.beginPath(); ctx.arc(sx,sy,r,0,2*Math.PI); ctx.fill();
    ctx.restore();
  }
  // Flat circle (Z control point)
  function flatDot(sx, sy, r, color) {
    ctx.save();
    ctx.fillStyle = color; ctx.globalAlpha = 0.92;
    ctx.beginPath(); ctx.arc(sx,sy,r,0,2*Math.PI); ctx.fill();
    ctx.strokeStyle="#000"; ctx.lineWidth=1; ctx.globalAlpha=0.35;
    ctx.beginPath(); ctx.arc(sx,sy,r,0,2*Math.PI); ctx.stroke();
    ctx.restore();
  }
  function glowLine(seg, color, lw, alpha=0.9) {
    if (seg.length < 2) return;
    ctx.save();
    ctx.strokeStyle=color; ctx.lineWidth=lw*2.8; ctx.globalAlpha=alpha*0.18;
    ctx.lineCap="round"; ctx.lineJoin="round";
    ctx.beginPath(); seg.forEach(([x,y],i)=>i===0?ctx.moveTo(x,y):ctx.lineTo(x,y)); ctx.stroke();
    ctx.lineWidth=lw; ctx.globalAlpha=alpha;
    ctx.beginPath(); seg.forEach(([x,y],i)=>i===0?ctx.moveTo(x,y):ctx.lineTo(x,y)); ctx.stroke();
    ctx.restore();
  }

  // Control point screen positions (updated each draw for hit-testing)
  const pts = {
    h: { sx:0, sy:0, r:14 },
    v: { sx:0, sy:0, r:14 },
    z: { sx:0, sy:0, r:12 },
  };

  // ── Draw ─────────────────────────────────────────────────────────────────────
  function draw() {
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, W, SH);
    const h  = st.angleHorizontal ?? 0;
    const v  = st.angleVertical   ?? 0;
    const z  = st.angleZoom       ?? 5;
    // Display angle h → world angle for 3D scene (H_OFFSET shifts zero point)
    const worldHr = ((h + H_OFFSET) % 360) * Math.PI / 180;
    const vr = v * Math.PI / 180;

    const cvx = Math.cos(vr)*Math.sin(worldHr);
    const cvy = Math.sin(vr);
    const cvz = Math.cos(vr)*Math.cos(worldHr);
    const [csx,csy,csz] = proj(cvx,cvy,cvz);

    // Determine if viewer sees back of view-plane
    const planeHr = worldHr - (st.heading ?? 0) * Math.PI / 180;
    const planeFacingViewer = Math.cos(vr)*Math.cos(planeHr)*Math.cos(VIEW_ELEV) - cvy*Math.sin(VIEW_ELEV);
    const isBack = planeFacingViewer < 0;

    // Black background
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, W, SH);

    // Azimuth ring (back then front)
    const N=120, backR=[], frontR=[];
    for (let i=0;i<=N;i++){
      const a=(i/N)*2*Math.PI;
      const [sx,sy,sz]=proj(Math.sin(a),0,Math.cos(a));
      (sz<0?backR:frontR).push([sx,sy]);
    }
    glowLine(backR, COL_H,3.5,0.22);
    glowLine(frontR,COL_H,3.5,0.85);

    // FRONT reference indicator at H=0 (world 320° = H_OFFSET) — always drawn at fixed position
    {
      const fwr = H_OFFSET * Math.PI / 180;
      const [frx, fry] = proj(Math.sin(fwr), 0, Math.cos(fwr));
      const [fox, foy] = proj(1.28 * Math.sin(fwr), 0, 1.28 * Math.cos(fwr));
      // Dashed spoke from ring outward
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.38)"; ctx.lineWidth = 1.2;
      ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(frx, fry); ctx.lineTo(fox, foy); ctx.stroke();
      ctx.setLineDash([]);
      // Label
      ctx.fillStyle = "rgba(255,255,255,0.52)";
      ctx.font = "bold 8px 'Segoe UI',sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText("FRONT / 0°", fox, foy + 1);
      ctx.restore();
    }

    // H control dot on ring at world H position
    const [hsx,hsy]=proj(Math.sin(worldHr),0,Math.cos(worldHr));
    pts.h.sx=hsx; pts.h.sy=hsy;

    // Elevation arc at camera azimuth — drawn at ARC_R offset (outside the H ring)
    const arcBack=[], arcFront=[];
    for (let i=0;i<=80;i++){
      const vv=(-40+i)*Math.PI/180;
      const [sx,sy,sz]=proj(ARC_R*Math.cos(vv)*Math.sin(worldHr), ARC_R*Math.sin(vv), ARC_R*Math.cos(vv)*Math.cos(worldHr));
      (sz<0?arcBack:arcFront).push([sx,sy]);
    }
    glowLine(arcBack, COL_V,3,0.22);
    glowLine(arcFront,COL_V,3,0.88);

    // V control dot on arc
    const [vsx,vsy]=proj(ARC_R*Math.cos(vr)*Math.sin(worldHr), ARC_R*Math.sin(vr), ARC_R*Math.cos(vr)*Math.cos(worldHr));
    pts.v.sx=vsx; pts.v.sy=vsy;

    // Height bar at the left edge
    glowLine([[BAR_X, BAR_BOTTOM], [BAR_X, BAR_TOP]], COL_Y, 3, 0.88);

    // View plane: V is NEGATED so dragging slider up tilts image down, down tilts image up
    const vr_plane = -vr;
    const right=[Math.cos(planeHr),0,-Math.sin(planeHr)];
    const px=Math.cos(vr_plane)*Math.sin(planeHr), py=Math.sin(vr_plane), pz=Math.cos(vr_plane)*Math.cos(planeHr);
    const camDir=[-px,-py,-pz];
    const upV=[
      right[1]*camDir[2]-right[2]*camDir[1],
      right[2]*camDir[0]-right[0]*camDir[2],
      right[0]*camDir[1]-right[1]*camDir[0],
    ];
    // the image keeps its aspect inside the board's box
    const ow = st.image?.naturalWidth || 0, oh = st.image?.naturalHeight || 0;
    const fit = ow ? Math.min(1.04 / ow, 1.36 / oh) : 0;
    const scX = ow ? ow * fit / 2 : 0.52, scY = ow ? oh * fit / 2 : 0.68;
    const corners=[[-scX,+scY],[scX,+scY],[scX,-scY],[-scX,-scY]].map(([rx,ry])=>
      proj(rx*right[0]+ry*upV[0], rx*right[1]+ry*upV[1], rx*right[2]+ry*upV[2])
    );
    const sc=corners.map(c=>[c[0],c[1]]);

    ctx.save();
    ctx.beginPath(); ctx.moveTo(sc[0][0],sc[0][1]);
    sc.slice(1).forEach(([x,y])=>ctx.lineTo(x,y)); ctx.closePath(); ctx.clip();

    const imgEl=st.image;
    if (imgEl && imgEl.naturalWidth>0) {
      const [x0,y0]=sc[0],[x1,y1]=sc[1],[x3,y3]=sc[3];
      const iw=imgEl.naturalWidth, ih=imgEl.naturalHeight;
      ctx.transform((x1-x0)/iw,(y1-y0)/iw,(x3-x0)/ih,(y3-y0)/ih,x0,y0);
      ctx.drawImage(imgEl,0,0);
    } else {
      ctx.fillStyle="rgba(40,40,80,0.55)"; ctx.fill();
      ctx.strokeStyle="rgba(90,90,160,0.35)"; ctx.lineWidth=0.7;
      for (let t=0.25;t<1;t+=0.25){
        const a=[sc[0][0]+(sc[1][0]-sc[0][0])*t,sc[0][1]+(sc[1][1]-sc[0][1])*t];
        const b=[sc[3][0]+(sc[2][0]-sc[3][0])*t,sc[3][1]+(sc[2][1]-sc[3][1])*t];
        ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();
      }
      for (let t=0.33;t<1;t+=0.33){
        const a=[sc[0][0]+(sc[3][0]-sc[0][0])*t,sc[0][1]+(sc[3][1]-sc[0][1])*t];
        const b=[sc[1][0]+(sc[2][0]-sc[1][0])*t,sc[1][1]+(sc[2][1]-sc[1][1])*t];
        ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();
      }
    }
    ctx.restore();

    // Backface darkening overlay (clip to plane shape)
    if (isBack) {
      ctx.save();
      ctx.beginPath(); ctx.moveTo(sc[0][0],sc[0][1]);
      sc.slice(1).forEach(([x,y])=>ctx.lineTo(x,y)); ctx.closePath(); ctx.clip();
      ctx.fillStyle="rgba(0,0,0,0.58)"; ctx.fill();
      ctx.restore();
    }

    // Plane border
    ctx.save(); ctx.strokeStyle=COL_CAM; ctx.lineWidth=1.8; ctx.globalAlpha=0.85;
    ctx.beginPath(); ctx.moveTo(sc[0][0],sc[0][1]);
    sc.slice(1).forEach(([x,y])=>ctx.lineTo(x,y)); ctx.closePath(); ctx.stroke();
    ctx.restore();

    // Rod: subject → camera
    const sub=proj(0,0.05,0);
    ctx.save(); ctx.strokeStyle=COL_Z; ctx.lineWidth=2.2; ctx.globalAlpha=0.8;
    ctx.beginPath(); ctx.moveTo(sub[0],sub[1]); ctx.lineTo(csx,csy); ctx.stroke();
    ctx.restore();

    // Z control dot position on rod
    const zfrac=(z-Z_MIN)/(Z_MAX-Z_MIN);
    const zpx=sub[0]+(csx-sub[0])*zfrac;
    const zpy=sub[1]+(csy-sub[1])*zfrac;
    pts.z.sx=zpx; pts.z.sy=zpy;

    // Camera endpoint marker (flat dot at rod tip)
    flatDot(csx, csy, 4, COL_CAM);

    // ── Control dots (all flat circles, same style) ────────────────────────────
    flatDot(zpx, zpy, 6, COL_Z);   // Z — gold
    flatDot(hsx, hsy, 6, COL_H);   // H — pink
    flatDot(vsx, vsy, 6, COL_V);   // V — teal (angle)
    flatDot(BAR_X, barY(st.cameraHeight ?? 0), 6, COL_Y);   // height — orange
  }

  // ── Click-and-hold drag interaction ─────────────────────────────────────────
  const THRESH_RING = 15;
  const THRESH_ARC  = 15;
  const THRESH_ROD  = 13;
  let dragging = null;  // 'h' | 'v' | 'y' | 'z' | null

  function getScaled(e) {
    const rect=cv.getBoundingClientRect(), s=W/Math.min(rect.width,rect.height);
    return [(e.clientX-rect.left-(rect.width-W/s)/2)*s, (e.clientY-rect.top-(rect.height-SH/s)/2)*s];
  }

  function detectLine(mx, my) {
    const ring = nearestOnRing(mx, my);
    const arc  = nearestOnArc(mx, my);
    const rod  = nearestOnRod(mx, my);
    const bar  = nearestOnBar(mx, my);
    const cands = [];
    if (bar.dist  < THRESH_ARC)  cands.push({ axis:'y', dist:bar.dist,  val:bar.value  });
    if (ring.dist < THRESH_RING) cands.push({ axis:'h', dist:ring.dist, val:ring.value });
    if (arc.dist  < THRESH_ARC)  cands.push({ axis:'v', dist:arc.dist,  val:arc.value  });
    if (rod.dist  < THRESH_ROD)  cands.push({ axis:'z', dist:rod.dist,  val:rod.value  });
    if (!cands.length) return null;
    cands.sort((a,b)=>a.dist-b.dist);
    return cands[0];
  }

  cv.addEventListener("mousedown", e => {
    const [mx, my] = getScaled(e);
    const hit = detectLine(mx, my);
    if (hit) {
      dragging = hit.axis;
      onChange(hit.axis, hit.val);
      cv.style.cursor = "grabbing";
      e.preventDefault();
    }
  });

  const onMove = e => {
    if (!dragging) return;
    const [mx, my] = getScaled(e);
    // Compute value for the currently dragged line
    let val;
    if (dragging === 'h')      val = nearestOnRing(mx, my).value;
    else if (dragging === 'v') val = nearestOnArc(mx, my).value;
    else if (dragging === 'y') val = nearestOnBar(mx, my).value;
    else                       val = nearestOnRod(mx, my).value;
    onChange(dragging, val);
  };
  document.addEventListener("mousemove", onMove);

  const onUp = () => {
    if (dragging) { dragging = null; cv.style.cursor = "default"; }
  };
  document.addEventListener("mouseup", onUp);

  cv.addEventListener("mousemove", e => {
    if (dragging) return;
    const [mx, my] = getScaled(e);
    cv.style.cursor = detectLine(mx, my) ? "grab" : "default";
  });

  cv.addEventListener("mouseleave", () => { if (!dragging) cv.style.cursor="default"; });

  draw();
  const destroy = () => {
    document.removeEventListener("mousemove", onMove);
    document.removeEventListener("mouseup", onUp);
  };
  return { el:cv, draw, destroy };
}
