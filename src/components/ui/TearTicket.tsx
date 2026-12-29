"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import "./TearTicket.css";

const GRAVITY = 2400;
const RETRACT = 0.17;

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
const rad = (deg: number) => (deg * Math.PI) / 180;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

const noise = (seed: number) => {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const fmt = (n: number) => n.toFixed(2);

interface BridgePoint {
  x: number;
  y: number;
  y0: number;
  y1: number;
  mid: number;
  pts: [number, number][];
}

interface TicketGeometry {
  vertical: boolean;
  cross: number;
  body: string;
  stub: string;
  bridges: BridgePoint[];
  ends: { x: number; y: number; v: number }[];
  bodyOutline: string;
  stubOutline: string;
}

function buildGeometry(
  W: number,
  H: number,
  S: number,
  R: number,
  holes: number,
  hole: number,
  notch: number,
  rough: number,
  vertical: boolean,
): TicketGeometry {
  const main = vertical ? H : W;
  const cross = vertical ? W : H;
  const x = main - S;
  const hr = hole / 2;
  const n = Math.max(1, Math.round(holes));
  const span = cross - 2 * notch;
  const bridge = Math.max(2, (span - n * hole) / (n + 1));
  const random = noise(n * 7919 + Math.round(cross));
  const at = (u: number, v: number) => (vertical ? { x: v, y: u } : { x: u, y: v });
  const pt = (u: number, v: number) =>
    vertical ? `${fmt(v)},${fmt(u)}` : `${fmt(u)},${fmt(v)}`;
  const arc = (r: number, sweep: number, u: number, v: number) =>
    `A${fmt(r)},${fmt(r)} 0 0 ${vertical ? 1 - sweep : sweep} ${pt(u, v)}`;

  const bridges: BridgePoint[] = [];
  for (let i = 0; i <= n; i += 1) {
    const y0 = notch + i * (bridge + hole);
    const y1 = y0 + bridge;
    const steps = Math.max(2, Math.round(bridge / 2.2));
    const pts: [number, number][] = [];
    for (let k = 1; k < steps; k += 1) {
      pts.push([
        x + (random() - 0.5) * 2 * rough,
        y0 + (bridge * k) / steps,
      ]);
    }
    bridges.push({ y0, y1, mid: (y0 + y1) / 2, pts, ...at(x, (y0 + y1) / 2) });
  }

  let body = `M${pt(R, 0)}L${pt(x - notch, 0)}${arc(notch, 0, x, notch)}`;
  bridges.forEach((b, i) => {
    b.pts.forEach((p) => {
      body += `L${pt(p[0], p[1])}`;
    });
    body += `L${pt(x, b.y1)}`;
    if (i < n) body += arc(hr, 0, x, b.y1 + hole);
  });
  body += `${arc(notch, 0, x - notch, cross)}L${pt(R, cross)}${arc(R, 1, 0, cross - R)}L${pt(0, R)}${arc(R, 1, R, 0)}Z`;

  let stub = `M${pt(x + notch, 0)}L${pt(main - R, 0)}${arc(R, 1, main, R)}L${pt(main, cross - R)}${arc(R, 1, main - R, cross)}L${pt(x + notch, cross)}${arc(notch, 0, x, cross - notch)}`;
  for (let i = n; i >= 0; i -= 1) {
    const b = bridges[i];
    if (!b) continue;
    for (let k = b.pts.length - 1; k >= 0; k -= 1) {
      const p = b.pts[k];
      if (p) stub += `L${pt(p[0], p[1])}`;
    }
    stub += `L${pt(x, b.y0)}`;
    if (i > 0) stub += arc(hr, 0, x, b.y0 - hole);
  }
  stub += `${arc(notch, 0, x + notch, 0)}Z`;

  const ends = [
    { ...at(x, notch), v: notch },
    { ...at(x, cross - notch), v: cross - notch },
  ];
  const bodyOutline = `M${pt(x, cross - notch)}${arc(notch, 0, x - notch, cross)}L${pt(R, cross)}${arc(R, 1, 0, cross - R)}L${pt(0, R)}${arc(R, 1, R, 0)}L${pt(x - notch, 0)}${arc(notch, 0, x, notch)}`;
  const stubOutline = `M${pt(x, notch)}${arc(notch, 0, x + notch, 0)}L${pt(main - R, 0)}${arc(R, 1, main, R)}L${pt(main, cross - R)}${arc(R, 1, main - R, cross)}L${pt(x + notch, cross)}${arc(notch, 0, x, cross - notch)}`;
  return { vertical, cross, body, stub, bridges, ends, bodyOutline, stubOutline };
}

export interface TearTicketProps {
  children?: ReactNode;
  stub?: ReactNode;
  orientation?: "horizontal" | "vertical";
  torn?: boolean;
  defaultTorn?: boolean;
  onTear?: () => void;
  previewHint?: boolean;
  width?: number;
  height?: number;
  stubSize?: number;
  radius?: number;
  holes?: number;
  holeSize?: number;
  notch?: number;
  roughness?: number;
  tearAngle?: number;
  stretch?: number;
  resistance?: number;
  rotate?: number;
  background?: string;
  color?: string;
  border?: boolean;
  borderColor?: string;
  borderWidth?: number;
  stubBackground?: string;
  recenter?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}

export default function TearTicket({
  children = null,
  stub = null,
  orientation = "vertical",
  torn,
  defaultTorn = false,
  onTear,
  previewHint = true,
  width = 440,
  height = 460,
  stubSize = 136,
  radius = 20,
  holes = 14,
  holeSize = 7,
  notch = 5,
  roughness = 0.25,
  tearAngle = 28,
  stretch = 32,
  resistance = 0.4,
  rotate = 0,
  background = "#14110f",
  color = "#fffdf8",
  border = true,
  borderColor = "",
  borderWidth = 1,
  stubBackground = "#1c1714",
  recenter = false,
  disabled = false,
  ariaLabel = "Tear off the stub to book",
  className = "",
}: TearTicketProps) {
  const controlled = torn !== undefined;
  const [inner, setInner] = useState(defaultTorn);
  const used = controlled ? torn : inner;
  const [grabbing, setGrabbing] = useState(false);
  const [fit, setFit] = useState(1);

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const stubRef = useRef<HTMLDivElement>(null);
  const fibres = useRef<(SVGPathElement | null)[]>([]);
  const previewDoneRef = useRef(false);
  const reduceRef = useRef(false);

  const vertical = orientation === "vertical";
  const geo = useMemo(
    () =>
      buildGeometry(
        width,
        height,
        stubSize,
        radius,
        holes,
        holeSize,
        notch,
        roughness,
        vertical,
      ),
    [width, height, stubSize, radius, holes, holeSize, notch, roughness, vertical],
  );

  const cfg = useRef({
    geo,
    tearAngle,
    stretch,
    resistance,
    onTear,
    controlled,
  });

  useEffect(() => {
    cfg.current = { geo, tearAngle, stretch, resistance, onTear, controlled };
  });

  const sim = useRef({
    raf: 0,
    last: 0,
    phase: "idle" as "idle" | "held" | "free" | "drop" | "return" | "hint",
    id: null as number | null,
    sign: 1,
    hinge: { x: 0, y: 0 },
    hingeV: 0,
    grab: { x: 0, y: 0 },
    start: { x: 0, y: 0 },
    point: { x: 0, y: 0 },
    a0: 0,
    theta: 0,
    thetaV: 0,
    sx: 0,
    sy: 0,
    vx: 0,
    vy: 0,
    spin: 0,
    pvx: 0,
    pvy: 0,
    pt: 0,
    fade: 1,
    age: 0,
    bx: 0,
    bv: 0,
    hintStart: 0,
    snapped: [] as boolean[],
    snapAt: [] as number[],
    span: [] as number[],
  });

  useEffect(() => {
    reduceRef.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
  }, []);

  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return undefined;
    const measure = () => setFit(Math.min(1, el.clientWidth / width) || 1);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);

  const paintRef = useRef<(now: number) => boolean>(() => false);
  const stepRef = useRef<(now: number) => void>(() => {});
  const runRef = useRef<() => void>(() => {});
  const resetRef = useRef<() => void>(() => {});

  useEffect(() => {
    paintRef.current = (now: number) => {
      const s = sim.current;
      const c = cfg.current;
      const stubEl = stubRef.current;
      const bodyEl = bodyRef.current;
      if (stubEl) {
        stubEl.style.transform = `translate(${s.sx.toFixed(2)}px, ${s.sy.toFixed(2)}px) rotate(${((s.theta * s.sign * 180) / Math.PI).toFixed(3)}deg)`;
        stubEl.style.opacity = s.fade.toFixed(3);
      }
      const up = c.geo.vertical;
      if (bodyEl) {
        bodyEl.style.transform = `translate${up ? "Y" : "X"}(${s.bx.toFixed(2)}px)`;
      }
      const cos = Math.cos(s.theta * s.sign);
      const sin = Math.sin(s.theta * s.sign);
      const lx = up ? 1.6 : 0;
      const ly = up ? 0 : 1.6;
      let busy = false;

      c.geo.bridges.forEach((b, i) => {
        const dx = b.x - s.hinge.x;
        const dy = b.y - s.hinge.y;
        const tx = s.hinge.x + dx * cos - dy * sin + s.sx;
        const ty = s.hinge.y + dx * sin + dy * cos + s.sy;
        const ox = b.x + (up ? 0 : s.bx);
        const oy = b.y + (up ? s.bx : 0);
        const gx = tx - ox;
        const gy = ty - oy;
        const gap = Math.hypot(gx, gy);
        const near = fibres.current[i * 2];
        const far = fibres.current[i * 2 + 1];
        if (!near || !far) return;
        const live = s.phase !== "idle" && !reduceRef.current;

        if (!s.snapped[i]) {
          if (!live || gap < 0.35) {
            near.style.opacity = "0";
            far.style.opacity = "0";
            return;
          }
          const k = clamp(gap / c.stretch, 0, 1);
          const sag = gap * 0.18;
          const w = (1.7 - 1.15 * k).toFixed(2);
          const sx = (up ? sag : 0) + gx / 2;
          const sy = (up ? 0 : sag) + gy / 2;
          near.setAttribute(
            "d",
            `M${fmt(ox - lx)},${fmt(oy - ly)}Q${fmt(ox - lx + sx)},${fmt(oy - ly + sy)} ${fmt(tx - lx)},${fmt(ty - ly)}`,
          );
          far.setAttribute(
            "d",
            `M${fmt(ox + lx)},${fmt(oy + ly)}Q${fmt(ox + lx + gx - sx)},${fmt(oy + ly + gy - sy)} ${fmt(tx + lx)},${fmt(ty + ly)}`,
          );
          near.style.strokeWidth = w;
          far.style.strokeWidth = w;
          near.style.opacity = "1";
          far.style.opacity = "1";
          s.span[i] = gap;
          return;
        }

        const t = (now - (s.snapAt[i] ?? 0)) / 1000 / RETRACT;
        if (!live || t >= 1 || !s.snapAt[i]) {
          near.style.opacity = "0";
          far.style.opacity = "0";
          return;
        }
        busy = true;
        const left = (1 - t) * (1 - t);
        const len = (s.span[i] || c.stretch) * 0.5 * left;
        const ux = gap > 0.01 ? gx / gap : 1;
        const uy = gap > 0.01 ? gy / gap : 0;
        near.setAttribute(
          "d",
          `M${fmt(ox)},${fmt(oy)}L${fmt(ox + ux * len)},${fmt(oy + uy * len)}`,
        );
        far.setAttribute(
          "d",
          `M${fmt(tx)},${fmt(ty)}L${fmt(tx - ux * len)},${fmt(ty - uy * len)}`,
        );
        near.style.strokeWidth = "0.9";
        far.style.strokeWidth = "0.9";
        near.style.opacity = left.toFixed(2);
        far.style.opacity = left.toFixed(2);
      });

      return busy;
    };

    const finish = () => {
      const c = cfg.current;
      if (stubRef.current) stubRef.current.style.visibility = "hidden";
      if (!c.controlled) setInner(true);
      c.onTear?.();
    };

    stepRef.current = (now: number) => {
      const s = sim.current;
      const c = cfg.current;
      const dt = clamp((now - s.last) / 1000, 0.001, 0.034);
      s.last = now;
      const limit = rad(c.tearAngle);

      if (s.phase === "hint") {
        // Gentle halfway-tear preview hint: pull open -> hold a beat -> spring back
        const elapsed = (now - s.hintStart) / 1000;
        const peak = limit * 0.42;
        if (elapsed < 0.65) {
          const p = elapsed / 0.65;
          const ease = 1 - Math.pow(1 - p, 3);
          s.theta = peak * ease;
          s.sy = c.geo.vertical ? 2.5 * ease : 0;
          s.sx = c.geo.vertical ? 0 : 2.5 * ease;
        } else if (elapsed < 1.05) {
          s.theta = peak;
          s.sy = c.geo.vertical ? 2.5 : 0;
          s.sx = c.geo.vertical ? 0 : 2.5;
        } else {
          s.phase = "return";
        }
      } else if (s.phase === "held") {
        const count = c.geo.bridges.length;
        let intact = 0;
        for (let i = 0; i < count; i += 1) if (!s.snapped[i]) intact += 1;
        const hold = count ? intact / count : 0;
        const follow = 0.92 * (1 - clamp(c.resistance, 0, 0.95) * hold);
        const a = Math.atan2(s.point.y - s.hinge.y, s.point.x - s.hinge.x);
        const want = clamp(wrap(a - s.a0) * s.sign * follow, 0, limit + 0.1);
        s.theta += (want - s.theta) * (1 - Math.exp(-dt / 0.035));
        const up = c.geo.vertical;
        const away = clamp(
          ((up ? s.point.y - s.start.y : s.point.x - s.start.x) || 0) * 0.05,
          -2,
          4,
        );
        const side = clamp(
          ((up ? s.point.x - s.start.x : s.point.y - s.start.y) || 0) * 0.05,
          -3,
          3,
        );
        const px = up ? side : away;
        const py = up ? away : side;
        s.sx += (px - s.sx) * (1 - Math.exp(-dt / 0.05));
        s.sy += (py - s.sy) * (1 - Math.exp(-dt / 0.05));
        const slack = Math.hypot(s.sx, s.sy);
        let left = 0;
        c.geo.bridges.forEach((b, i) => {
          if (s.snapped[i]) return;
          const d = Math.abs(b.mid - s.hingeV);
          if (
            2 * d * Math.sin(s.theta / 2) + slack > c.stretch ||
            s.theta >= limit
          ) {
            s.snapped[i] = true;
            s.snapAt[i] = now;
            s.bv -= 560 / c.geo.bridges.length;
          } else left += 1;
        });
        if (left === 0) {
          s.phase = "free";
          s.bv -= 150;
        }
      } else if (s.phase === "free") {
        const cos = Math.cos(s.theta * s.sign);
        const sin = Math.sin(s.theta * s.sign);
        const gx = s.grab.x - s.hinge.x;
        const gy = s.grab.y - s.hinge.y;
        const wx = s.point.x - s.hinge.x - (gx * cos - gy * sin);
        const wy = s.point.y - s.hinge.y - (gx * sin + gy * cos);
        s.sx += (wx - s.sx) * (1 - Math.exp(-dt / 0.045));
        s.sy += (wy - s.sy) * (1 - Math.exp(-dt / 0.045));
        const hang = limit * 0.55 + clamp(s.pvx * 0.0009 * s.sign, -0.3, 0.3);
        s.theta += (hang - s.theta) * (1 - Math.exp(-dt / 0.12));
      } else if (s.phase === "drop") {
        s.age += dt;
        s.vy += GRAVITY * dt;
        s.sx += s.vx * dt;
        s.sy += s.vy * dt;
        s.theta += s.spin * dt;
        if (s.age > 0.14) s.fade = clamp(1 - (s.age - 0.14) / 0.34, 0, 1);
        if (s.fade <= 0) {
          s.phase = "idle";
          finish();
        }
      } else if (s.phase === "return") {
        s.thetaV += (-300 * s.theta - 24 * s.thetaV) * dt;
        s.theta += s.thetaV * dt;
        s.sx += (0 - s.sx) * (1 - Math.exp(-dt / 0.07));
        s.sy += (0 - s.sy) * (1 - Math.exp(-dt / 0.07));
        if (
          Math.abs(s.theta) < 0.0008 &&
          Math.abs(s.thetaV) < 0.01 &&
          Math.hypot(s.sx, s.sy) < 0.05
        ) {
          s.theta = 0;
          s.thetaV = 0;
          s.sx = 0;
          s.sy = 0;
          s.snapped = [];
          s.snapAt = [];
          s.span = [];
          s.phase = "idle";
        }
      }

      s.bv += (-520 * s.bx - 30 * s.bv) * dt;
      s.bx += s.bv * dt;
      const busy = paintRef.current(now);
      const moving = Math.abs(s.bx) > 0.02 || Math.abs(s.bv) > 0.5;
      if (s.phase !== "idle" || moving || busy) {
        s.raf = requestAnimationFrame(stepRef.current);
      } else {
        s.bx = 0;
        s.bv = 0;
        paintRef.current(now);
        s.raf = 0;
      }
    };

    runRef.current = () => {
      const s = sim.current;
      if (s.raf) return;
      s.last = performance.now();
      s.raf = requestAnimationFrame(stepRef.current);
    };

    resetRef.current = () => {
      const s = sim.current;
      cancelAnimationFrame(s.raf);
      Object.assign(s, {
        raf: 0,
        phase: "idle" as const,
        id: null,
        theta: 0,
        thetaV: 0,
        sx: 0,
        sy: 0,
        fade: 1,
        age: 0,
        bx: 0,
        bv: 0,
      });
      s.snapped = [];
      s.snapAt = [];
      s.span = [];
      if (stubRef.current) stubRef.current.style.visibility = "";
      paintRef.current(performance.now());
    };
  });

  useEffect(() => {
    if (used) {
      if (sim.current.phase === "idle" && stubRef.current) {
        stubRef.current.style.visibility = "hidden";
      }
      return;
    }
    delete rootRef.current?.dataset.instant;
    resetRef.current();
  }, [used]);

  useEffect(() => {
    resetRef.current();
  }, [geo]);

  // One-time halfway-tear preview hint when scrolled into view (cancels immediately on interaction)
  useEffect(() => {
    if (!previewHint || used || disabled || previewDoneRef.current) return;
    if (typeof IntersectionObserver === "undefined") return;
    const el = rootRef.current;
    if (!el) return;

    let timer = 0;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry?.isIntersecting || previewDoneRef.current) return;
        io.disconnect();
        if (reduceRef.current) return;
        previewDoneRef.current = true;
        timer = window.setTimeout(() => {
          const s = sim.current;
          if (s.phase !== "idle" || s.id !== null) return;
          const end = cfg.current.geo.ends[0];
          if (!end) return;
          s.sign = cfg.current.geo.vertical ? 1 : -1;
          s.hinge = { x: end.x, y: end.y };
          s.hingeV = end.v;
          if (stubRef.current) {
            stubRef.current.style.transformOrigin = `${s.hinge.x}px ${s.hinge.y}px`;
          }
          s.hintStart = performance.now();
          s.phase = "hint";
          runRef.current();
        }, 450);
      },
      { threshold: 0.55 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
  }, [previewHint, used, disabled]);

  useEffect(() => {
    const s = sim.current;
    return () => cancelAnimationFrame(s.raf);
  }, []);

  const local = (e: React.PointerEvent) => {
    const r = stageRef.current?.getBoundingClientRect();
    const k = r && r.width ? r.width / width : 1;
    return {
      x: (e.clientX - (r?.left ?? 0)) / k,
      y: (e.clientY - (r?.top ?? 0)) / k,
    };
  };

  const tearNow = () => {
    const s = sim.current;
    cancelAnimationFrame(s.raf);
    s.raf = 0;
    s.phase = "idle";
    if (rootRef.current) rootRef.current.dataset.instant = "";
    if (stubRef.current) stubRef.current.style.visibility = "hidden";
    if (!cfg.current.controlled) setInner(true);
    cfg.current.onTear?.();
  };

  const onStubDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = sim.current;
    if (disabled || used || e.button !== 0 || s.id !== null || s.phase === "drop") {
      return;
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic capture failures
    }
    if (s.phase === "hint") {
      resetRef.current();
    } else if (s.phase === "return" && s.snapped.some(Boolean)) {
      resetRef.current();
    }
    previewDoneRef.current = true;
    const p = local(e);
    s.id = e.pointerId;
    s.start = p;
    s.point = p;
    s.pt = performance.now();
    s.pvx = 0;
    s.pvy = 0;
    if (s.theta < 0.01) {
      const far = (geo.vertical ? p.x : p.y) < geo.cross / 2;
      const end = geo.ends[far ? 1 : 0];
      if (end) {
        s.sign = (far ? 1 : -1) * (geo.vertical ? -1 : 1);
        s.hinge = { x: end.x, y: end.y };
        s.hingeV = end.v;
        if (stubRef.current) {
          stubRef.current.style.transformOrigin = `${s.hinge.x}px ${s.hinge.y}px`;
        }
      }
    }
    const cos = Math.cos(-s.theta * s.sign);
    const sin = Math.sin(-s.theta * s.sign);
    const ux = p.x - s.sx - s.hinge.x;
    const uy = p.y - s.sy - s.hinge.y;
    s.grab = {
      x: s.hinge.x + ux * cos - uy * sin,
      y: s.hinge.y + ux * sin + uy * cos,
    };
    s.a0 =
      Math.atan2(s.grab.y - s.hinge.y, s.grab.x - s.hinge.x) -
      (s.theta * s.sign) / 0.92;
    s.phase = "held";
    s.thetaV = 0;
    setGrabbing(true);
    if (!reduceRef.current) runRef.current();
  };

  const onStubMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = sim.current;
    if (s.id !== e.pointerId) return;
    const p = local(e);
    const now = performance.now();
    const dt = Math.max(0.004, (now - s.pt) / 1000);
    s.pvx += ((p.x - s.point.x) / dt - s.pvx) * 0.35;
    s.pvy += ((p.y - s.point.y) / dt - s.pvy) * 0.35;
    s.pt = now;
    s.point = p;
  };

  const onStubUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = sim.current;
    if (s.id !== e.pointerId) return;
    s.id = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    setGrabbing(false);
    if (reduceRef.current) {
      if (
        e.type === "pointerup" &&
        Math.hypot(s.point.x - s.start.x, s.point.y - s.start.y) > 28
      ) {
        tearNow();
      } else {
        resetRef.current();
      }
      return;
    }
    if (s.phase === "free" && e.type !== "pointerup") {
      s.phase = "return";
    } else if (s.phase === "free") {
      const still = performance.now() - s.pt > 80;
      s.vx = still ? 0 : clamp(s.pvx, -1600, 1600);
      s.vy = still ? 0 : clamp(s.pvy, -1600, 1200);
      s.spin = clamp(s.vx * 0.004, -6, 6) + 1.2 * s.sign;
      s.age = 0;
      s.phase = "drop";
    } else if (s.phase === "held") {
      s.phase = "return";
    }
    runRef.current();
  };

  const onStubKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const s = sim.current;
    if (e.key === "Escape" && s.id !== null) {
      e.stopPropagation();
      const id = s.id;
      s.id = null;
      if (e.currentTarget.hasPointerCapture(id)) {
        e.currentTarget.releasePointerCapture(id);
      }
      setGrabbing(false);
      if (reduceRef.current) resetRef.current();
      else {
        s.phase = "return";
        runRef.current();
      }
      return;
    }
    if (
      disabled ||
      used ||
      s.id !== null ||
      s.phase === "drop" ||
      (e.key !== "Enter" && e.key !== " ")
    ) {
      return;
    }
    e.preventDefault();
    if (!e.repeat) tearNow();
  };

  const cssVars = {
    "--tt-w": `${width}px`,
    "--tt-h": `${height}px`,
    "--tt-stub": `${stubSize}px`,
    "--tt-bg": background,
    "--tt-stub-bg": stubBackground || background,
    "--tt-ink": color,
    "--tt-edge": borderColor || `color-mix(in srgb, ${color} 16%, transparent)`,
    "--tt-edge-w": String(borderWidth),
    "--tt-fit": String(fit),
    height: `${height * fit}px`,
  } as CSSProperties;

  return (
    <div
      ref={rootRef}
      className={`tear-ticket${className ? ` ${className}` : ""}`}
      data-used={used ? "" : undefined}
      data-orientation={orientation}
      data-shift={used && recenter ? (vertical ? "y" : "x") : undefined}
      data-instant={used ? "" : undefined}
      data-grabbing={grabbing ? "" : undefined}
      data-disabled={disabled ? "" : undefined}
      style={cssVars}
    >
      <div ref={stageRef} className="tear-ticket__stage">
        <div
          className="tear-ticket__plane"
          style={rotate ? { transform: `rotate(${rotate}deg)` } : undefined}
        >
          {/* Body Piece */}
          <div ref={bodyRef} className="tear-ticket__piece">
            {border ? (
              <svg
                className="tear-ticket__edge"
                viewBox={`0 0 ${width} ${height}`}
                aria-hidden="true"
              >
                <path d={geo.bodyOutline} />
              </svg>
            ) : null}
            <div
              className="tear-ticket__paper"
              style={{ clipPath: `path('${geo.body}')` }}
            >
              <div className="tear-ticket__content">{children}</div>
            </div>
          </div>

          {/* Stretching Paper Fibres */}
          <svg className="tear-ticket__fibres" aria-hidden="true">
            {geo.bridges.map((b, i) => (
              <g key={b.mid}>
                <path
                  ref={(el) => {
                    fibres.current[i * 2] = el;
                  }}
                />
                <path
                  ref={(el) => {
                    fibres.current[i * 2 + 1] = el;
                  }}
                />
              </g>
            ))}
          </svg>

          {/* Tear-off Stub */}
          <div
            ref={stubRef}
            className="tear-ticket__piece tear-ticket__piece--stub"
            role="button"
            tabIndex={disabled || used ? -1 : 0}
            aria-label={ariaLabel}
            aria-hidden={used || undefined}
            aria-disabled={disabled || undefined}
            onPointerDown={onStubDown}
            onPointerMove={onStubMove}
            onPointerUp={onStubUp}
            onPointerCancel={onStubUp}
            onLostPointerCapture={onStubUp}
            onKeyDown={onStubKey}
            onDragStart={(e) => e.preventDefault()}
          >
            {border ? (
              <svg
                className="tear-ticket__edge"
                viewBox={`0 0 ${width} ${height}`}
                aria-hidden="true"
              >
                <path d={geo.stubOutline} />
              </svg>
            ) : null}
            <div
              className="tear-ticket__paper tear-ticket__paper--stub"
              style={{ clipPath: `path('${geo.stub}')` }}
            >
              <div className="tear-ticket__stub">{stub}</div>
            </div>
          </div>
        </div>
      </div>
      <span className="tear-ticket__sr" role="status">
        {used ? "Torn" : ""}
      </span>
    </div>
  );
}
