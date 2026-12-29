"use client";

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
} from "react";
import "./LiquidDrag.css";

export interface LiquidDragItem {
  title: string;
  image: string;
  background?: string;
  color?: string;
  imageScale?: number;
  alt?: string;
}

export interface LiquidDragHandle {
  goTo: (index: number) => void;
  go: (step: number) => void;
}

export interface LiquidDragProps {
  ref?: Ref<LiquidDragHandle>;
  items: LiquidDragItem[];
  initialIndex?: number;
  draggable?: boolean;
  rotateImages?: boolean;
  keyboard?: boolean;
  showArrows?: boolean;
  loop?: boolean;
  duration?: number;
  dragSensitivity?: number;
  distortion?: number;
  dispersion?: number;
  shine?: number;
  titleSize?: number;
  imageSize?: number;
  fullBleed?: boolean;
  fontFamily?: string;
  fontWeight?: number;
  maxDpr?: number;
  onIndexChange?: (index: number) => void;
  onInteractionChange?: (active: boolean) => void;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
}

const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 fragColor;
uniform sampler2D titleA, titleB, imageA, imageB;
uniform vec3 bgA, bgB;
uniform vec2 sizes;
uniform bool rotateImages;
uniform bool fullBleed;
uniform vec3 layoutA, layoutB;
uniform vec3 effects;
uniform float aspect, progress, velocity, pointerY;

float bell(float x) { return exp(-x * x); }

vec3 layer(sampler2D tex, vec2 p, float split, vec3 base) {
  vec2 dx = dFdx(p), dy = dFdy(p);
  vec4 c = textureGrad(tex, p, dx, dy);
  if (split < 0.00005) return c.rgb + base * (1.0 - c.a);
  vec4 r = textureGrad(tex, p - vec2(split, 0.0), dx, dy);
  vec4 b = textureGrad(tex, p + vec2(split, 0.0), dx, dy);
  return vec3(r.r, c.g, b.b) + base * (1.0 - vec3(r.a, c.a, b.a));
}

vec3 slide(vec2 p, float offset, vec3 bg, sampler2D title, sampler2D product, vec3 metrics, float split) {
  if (fullBleed) {
    vec2 cov = (p - 0.5) * vec2(max(1.0, aspect), max(1.0, 1.0 / max(0.001, aspect)));
    cov.x += offset * 0.14;
    vec3 base = layer(product, cov + 0.5, split, bg);
    float scrim = smoothstep(0.48, 0.02, p.y) * 0.42 + smoothstep(0.55, 1.0, p.y) * 0.65;
    base *= (1.0 - scrim * 0.6);
    float scale = min(1.0, aspect / 1.15);
    vec2 t = (p - vec2(0.5 - offset * 0.22, 0.21 + 0.05 * abs(offset))) * vec2(aspect, 1.0);
    t.y += 0.05 * offset * t.x;
    float textWidth = min(0.32 * scale * metrics.x, 0.84 * aspect) * sizes.x;
    vec2 q = t / max(0.001, textWidth) * vec2(1.0, metrics.y) + 0.5;
    return layer(title, q, split / max(0.001, textWidth), base);
  }

  float scale = min(1.0, aspect / 1.9);
  float unit = min(1.0, aspect * 0.8);
  vec2 light = (p - vec2(0.5 - offset * 0.2, 0.30)) * vec2(aspect, 1.0);
  vec3 color = bg + 0.094 * exp(-2.55 * dot(light, light));

  vec2 t = (p - vec2(0.5 - offset * 0.2422, 0.205 + 0.05 * (1.0 - scale) + 0.084 * abs(offset))) * vec2(aspect, 1.0);
  t.y += 0.07 * offset * t.x;
  float textWidth = min(0.26 * scale * metrics.x, 0.82 * aspect) * sizes.x;
  vec2 q = t / max(0.001, textWidth) * vec2(1.0, metrics.y) + 0.5;
  color = layer(title, q, split / max(0.001, textWidth), color);

  vec2 i = (p - vec2(0.5 - offset * 0.26, 0.59 + 0.02 * (1.0 - scale))) * vec2(aspect, 1.0);
  if (rotateImages) {
    float a = offset * 0.52;
    i = mat2(cos(a), -0.74 * sin(a), 1.35 * sin(a), cos(a)) * i;
  }
  float side = max(0.001, 1.094 * unit * sizes.y * metrics.z);
  return layer(product, i / side + 0.5, split / side, color);
}

void main() {
  float amount = smoothstep(0.0, 0.18, min(progress, 1.0 - progress));
  float speed = clamp(velocity, -3.0, 3.0);
  float y = uv.y - pointerY;
  float bow = bell(y * 3.45);
  float curl = cos(uv.y * 6.28 - 0.45) * 0.017;
  float edge = 1.125 - 1.25 * progress + amount * (curl + 0.035 * speed - 0.185 * tanh(speed * 0.62) * bow);
  float d = uv.x - edge;
  float w = 1.0 + 0.08 * sin(uv.y * 5.4 - progress * 4.0) - 0.16 * bow;
  float x = d / w;
  float lens = bell(x * (14.0 + 2.0 * bow));
  float band = bell(x * 6.2);
  vec2 p = uv;
  p.x += (x * 1.22 * lens - 0.004 * sin(x * 48.0) * band + 0.012 * speed * band) * amount * effects.x;
  p.y += (y * 0.023 * lens + 0.013 * sin(uv.y * 7.5 + x * 21.0) * band) * amount * effects.x;
  float split = (0.006 * lens + 0.0018 * band) * effects.y * amount;
  float mixEdge = smoothstep(-0.014, 0.014, d);
  vec3 color = vec3(0.0);
  if (mixEdge < 1.0) color = slide(p, progress, bgA, titleA, imageA, layoutA, split);
  if (mixEdge > 0.0) {
    vec3 other = slide(p, progress - 1.0, bgB, titleB, imageB, layoutB, split);
    color = mixEdge == 1.0 ? other : mix(color, other, mixEdge);
  }
  float ridge = x + 0.023 * cos(uv.y * 6.28) + 0.008 + 0.008 * sin(uv.y * 14.0);
  float glint = smoothstep(-1.25, 1.25, speed);
  float gleam = 0.19 * bell(ridge * 63.0) + 0.095 * bell(ridge * 34.0);
  gleam += mix(0.23, 0.035, glint) * bell((ridge + 0.083) * 90.0);
  gleam += mix(0.052, 0.223, glint) * bell((ridge - 0.134) * 92.0);
  gleam += 0.075 * bell((ridge - 0.207) * 52.0) + 0.061 * bell((ridge + 0.174) * 44.0);
  color += amount * effects.z * (gleam * (1.0 - color * 0.62) + 0.13 * band * (0.53 - color));
  fragColor = vec4(color, 1.0);
}`;

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

interface CacheEntry {
  title: WebGLTexture | null;
  product: WebGLTexture | null;
  image: HTMLImageElement;
  bg: number[];
  metrics: number[];
  ready: boolean;
}

interface DrawOptions {
  distortion: number;
  dispersion: number;
  shine: number;
  titleSize: number;
  imageSize: number;
  rotateImages: boolean;
  fullBleed: boolean;
  fontFamily: string;
  fontWeight: number;
}

function makeProgram(gl: WebGL2RenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  return program;
}

function createRenderer(
  canvas: HTMLCanvasElement,
  items: LiquidDragItem[],
  refresh: () => void,
) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
  });
  if (!gl) return null;
  const program = makeProgram(gl);
  if (!program) return null;

  const uniformNames = [
    "aspect",
    "progress",
    "velocity",
    "pointerY",
    "bgA",
    "bgB",
    "layoutA",
    "layoutB",
    "sizes",
    "rotateImages",
    "fullBleed",
    "effects",
  ] as const;
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  for (const key of uniformNames) {
    uniforms[key] = gl.getUniformLocation(program, key);
  }
  ["titleA", "imageA", "titleB", "imageB"].forEach((name, i) => {
    gl.uniform1i(gl.getUniformLocation(program, name), i);
  });
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  const buffer = document.createElement("canvas");
  const ctx = buffer.getContext("2d");
  const swatchCanvas = document.createElement("canvas");
  swatchCanvas.width = 1;
  swatchCanvas.height = 1;
  const swatch = swatchCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || !swatch) {
    gl.deleteProgram(program);
    return null;
  }

  const cache = new Map<number, CacheEntry>();
  let lastFont = "";
  let lastFullBleed = false;

  function upload(texture: WebGLTexture | null) {
    if (!texture || !gl) return;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, buffer);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  function paintTitle(index: number, entry: CacheEntry) {
    const item = items[index];
    if (!item || !ctx || !swatch) return;
    const { title, color, background } = item;
    const mark = title.endsWith("™");
    const text = mark ? title.slice(0, -1) : title;
    buffer.width = Math.round(clamp(canvas.width * 1.5, 960, 1440));
    buffer.height = Math.round(buffer.width / 3);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, buffer.width, buffer.height);

    swatch.fillStyle = background || "#14110f";
    swatch.fillRect(0, 0, 1, 1);
    const px = swatch.getImageData(0, 0, 1, 1).data;
    entry.bg = [(px[0] ?? 20) / 255, (px[1] ?? 17) / 255, (px[2] ?? 15) / 255];

    ctx.font = lastFont;
    ctx.letterSpacing = "-6px";
    const width = ctx.measureText(text).width;
    const fullWidth = Math.max(700, width + (mark ? 132 : 48));
    const h = ctx.measureText("H").actualBoundingBoxAscent;
    const scale = buffer.width / fullWidth;
    ctx.translate(buffer.width / 2, buffer.height / 2);
    ctx.scale(scale, scale);
    ctx.fillStyle = color || "#fffdf8";
    ctx.fillText(text, -(width + 6) / 2, h / 2);
    if (mark) {
      ctx.font = "bold 46px Arial, sans-serif";
      ctx.letterSpacing = "0px";
      ctx.fillText("™", width / 2 + 4, -h / 2 + 32);
    }
    entry.metrics = [fullWidth / 200, buffer.width / buffer.height, item.imageScale ?? 1];
    upload(entry.title);
  }

  function paintProduct(entry: CacheEntry, fullBleed: boolean) {
    if (!ctx || !entry.image.naturalWidth || !entry.image.naturalHeight) return;
    const side = Math.round(clamp(canvas.width * 1.15, 640, 1024));
    buffer.width = side;
    buffer.height = side;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, side, side);

    if (fullBleed) {
      const ratio = Math.max(
        side / entry.image.naturalWidth,
        side / entry.image.naturalHeight,
      );
      const w = entry.image.naturalWidth * ratio;
      const h = entry.image.naturalHeight * ratio;
      ctx.drawImage(entry.image, (side - w) / 2, (side - h) / 2, w, h);
    } else {
      const scale =
        (0.8 * side) / Math.max(entry.image.naturalWidth, entry.image.naturalHeight * 1.5);
      const w = entry.image.naturalWidth * scale;
      const h = entry.image.naturalHeight * scale;
      ctx.shadowColor = "rgba(0,0,0,0.28)";
      ctx.shadowBlur = side * 0.045;
      ctx.shadowOffsetY = side * 0.024;
      ctx.drawImage(entry.image, (side - w) / 2, (side - h) / 2, w, h);
      ctx.shadowBlur = side * 0.012;
      ctx.shadowOffsetY = side * 0.013;
      ctx.shadowColor = "rgba(0,0,0,0.18)";
      ctx.drawImage(entry.image, (side - w) / 2, (side - h) / 2, w, h);
    }
    upload(entry.product);
  }

  function load(index: number, fullBleed: boolean): CacheEntry | undefined {
    const item = items[index];
    if (!item || !gl) return undefined;
    const cached = cache.get(index);
    if (cached) return cached;

    const image = new Image();
    const entry: CacheEntry = {
      title: gl.createTexture(),
      product: gl.createTexture(),
      image,
      bg: [0.08, 0.07, 0.06],
      metrics: [3.5, 3, 1],
      ready: false,
    };
    cache.set(index, entry);
    paintTitle(index, entry);

    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = () => {
      paintProduct(entry, fullBleed);
      entry.ready = true;
      refresh();
    };
    image.src = item.image;
    return entry;
  }

  function remove(entry: CacheEntry, index: number) {
    if (!gl) return;
    entry.image.onload = null;
    if (entry.title) gl.deleteTexture(entry.title);
    if (entry.product) gl.deleteTexture(entry.product);
    cache.delete(index);
  }

  function bind(entry: CacheEntry, start: number) {
    if (!gl) return;
    gl.activeTexture(gl.TEXTURE0 + start);
    gl.bindTexture(gl.TEXTURE_2D, entry.title);
    gl.activeTexture(gl.TEXTURE0 + start + 1);
    gl.bindTexture(gl.TEXTURE_2D, entry.product);
  }

  return {
    resetFont() {
      lastFont = "";
    },
    draw(
      position: number,
      speed: number,
      y: number,
      options: DrawOptions,
      at: (n: number) => number,
    ) {
      if (!gl) return false;
      const { distortion, dispersion, shine, titleSize, imageSize, fontFamily, fontWeight, fullBleed } =
        options;
      const font = `${fontWeight} 200px ${fontFamily}`;
      if (lastFont !== font) {
        lastFont = font;
        cache.forEach((entry, index) => paintTitle(index, entry));
      }
      if (lastFullBleed !== fullBleed) {
        lastFullBleed = fullBleed;
        cache.forEach((entry) => {
          if (entry.ready) paintProduct(entry, fullBleed);
        });
      }
      const base = Math.floor(position);
      const progress = position - base;
      const current = at(base);
      const next = at(base + 1);
      const prev = at(base - 1);
      const a = load(current, fullBleed);
      const b = progress ? load(next, fullBleed) : a;
      if (!progress && a?.ready) {
        load(next, fullBleed);
        load(prev, fullBleed);
        cache.forEach((entry, index) => {
          if (index !== current && index !== next && index !== prev) remove(entry, index);
        });
      }
      if (!a?.ready || !b?.ready) return false;
      bind(a, 0);
      bind(b, 2);
      gl.uniform3fv(uniforms.bgA ?? null, a.bg);
      gl.uniform3fv(uniforms.bgB ?? null, b.bg);
      gl.uniform3fv(uniforms.layoutA ?? null, a.metrics);
      gl.uniform3fv(uniforms.layoutB ?? null, b.metrics);
      gl.uniform2f(uniforms.sizes ?? null, titleSize, imageSize);
      gl.uniform1i(uniforms.rotateImages ?? null, options.rotateImages ? 1 : 0);
      gl.uniform1i(uniforms.fullBleed ?? null, fullBleed ? 1 : 0);
      gl.uniform3f(uniforms.effects ?? null, distortion, dispersion, shine);
      gl.uniform1f(uniforms.aspect ?? null, canvas.width / canvas.height);
      gl.uniform1f(uniforms.progress ?? null, progress);
      gl.uniform1f(uniforms.velocity ?? null, speed);
      gl.uniform1f(uniforms.pointerY ?? null, y);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },
    dispose() {
      cache.forEach(remove);
      gl.deleteProgram(program);
    },
  };
}

export default function LiquidDrag({
  ref,
  items,
  initialIndex = 0,
  draggable = true,
  rotateImages = false,
  keyboard = true,
  showArrows = true,
  loop = true,
  duration = 0.85,
  dragSensitivity = 1,
  distortion = 1,
  dispersion = 1,
  shine = 1,
  titleSize = 1,
  imageSize = 1,
  fullBleed = true,
  fontFamily = '"Schibsted Grotesk", system-ui, sans-serif',
  fontWeight = 600,
  maxDpr = 1.5,
  onIndexChange,
  onInteractionChange,
  className = "",
  style,
  ariaLabel = "Salon services carousel",
}: LiquidDragProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLCanvasElement>(null);
  const controlsRef = useRef<{
    go: (step: number) => void;
    goTo: (index: number) => void;
    refresh: () => void;
  } | null>(null);

  const count = items.length;
  const start = clamp(Math.round(initialIndex), 0, Math.max(0, count - 1));
  const [index, setIndex] = useState(start);
  const [fallback, setFallback] = useState(true);
  const playlist = JSON.stringify(items);

  const latestRef = useRef({
    draggable,
    rotateImages,
    fullBleed,
    loop,
    duration,
    dragSensitivity,
    distortion,
    dispersion,
    shine,
    titleSize,
    imageSize,
    fontFamily,
    fontWeight,
    maxDpr,
    onIndexChange,
    onInteractionChange,
  });

  useEffect(() => {
    latestRef.current = {
      draggable,
      rotateImages,
      fullBleed,
      loop,
      duration,
      dragSensitivity,
      distortion,
      dispersion,
      shine,
      titleSize,
      imageSize,
      fontFamily,
      fontWeight,
      maxDpr,
      onIndexChange,
      onInteractionChange,
    };
  });

  useImperativeHandle(ref, () => ({
    go: (step: number) => controlsRef.current?.go(step),
    goTo: (idx: number) => controlsRef.current?.goTo(idx),
  }));

  const handleKey = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!keyboard || count < 2 || e.altKey || e.ctrlKey || e.metaKey || e.repeat)
        return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        controlsRef.current?.go(e.key === "ArrowRight" ? 1 : -1);
      }
    },
    [keyboard, count],
  );

  const handleArrowClick = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    const step = Number(e.currentTarget.dataset.step ?? "1");
    controlsRef.current?.go(step);
  }, []);

  useEffect(() => {
    controlsRef.current?.refresh();
  }, [
    loop,
    titleSize,
    imageSize,
    rotateImages,
    fullBleed,
    distortion,
    dispersion,
    shine,
    fontFamily,
    fontWeight,
    maxDpr,
  ]);

  useEffect(() => {
    const host = rootRef.current;
    const canvas = surfaceRef.current;
    if (!count || !host || !canvas) return;

    const slides: LiquidDragItem[] = JSON.parse(playlist);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const at = (n: number) =>
      latestRef.current.loop ? ((n % count) + count) % count : clamp(n, 0, count - 1);

    let frame = 0;
    let last = 0;
    let selected = start;
    let position = start;
    let target = start;
    let velocity = 0;
    let pointerY = 0.5;
    let lastInteracting = false;
    let drag: {
      id: number;
      x: number;
      origin: number;
      time: number;
      speed: number;
      bounds: DOMRect;
    } | null = null;
    let tween: {
      from: number;
      to: number;
      start: number;
      length: number;
      momentum: number | null;
    } | null = null;

    const notifyInteracting = (active: boolean) => {
      if (active !== lastInteracting) {
        lastInteracting = active;
        latestRef.current.onInteractionChange?.(active);
      }
    };

    function refresh() {
      if (!frame) frame = requestAnimationFrame(tick);
    }

    let renderer = createRenderer(canvas, slides, refresh);
    setIndex(start);

    function tick(now: number) {
      frame = 0;
      const dt = clamp((now - last) / 1000, 0.001, 0.05);
      last = now;
      const opts = latestRef.current;
      const before = position;

      if (drag && renderer && !motion.matches) {
        const offset = position - target;
        const decay = Math.exp(-20 * dt);
        const travel = (velocity + 20 * offset) * dt;
        position = target + (offset + travel) * decay;
        velocity = (velocity - 20 * travel) * decay;
        if (Math.abs(target - position) < 0.0001 && Math.abs(velocity) < 0.001) {
          position = target;
          velocity = 0;
        }
      } else if (tween) {
        const t =
          !renderer || motion.matches || tween.length <= 0
            ? 1
            : clamp((now - tween.start) / tween.length, 0, 1);
        let ease = t * t * (3 - 2 * t);
        if (tween.momentum !== null) {
          const slope = 1 - tween.momentum;
          ease =
            (1 - (1 + 7 * t * slope) * Math.exp(-7 * t)) /
            (1 - (1 + 7 * slope) * Math.exp(-7));
        }
        position = tween.from + (tween.to - tween.from) * ease;
        velocity += ((position - before) / dt - velocity) * (1 - Math.exp(-dt / 0.035));
        if (t === 1) {
          selected = position = target = at(tween.to);
          tween = null;
          velocity = 0;
        }
      }

      if (!host || !canvas) return;
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (width && height && renderer) {
        const dpr = Math.min(
          window.devicePixelRatio || 1,
          Math.max(0.5, opts.maxDpr),
          Math.sqrt(2000000 / (width * height)),
        );
        const w = Math.round(width * dpr);
        const h = Math.round(height * dpr);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        const ready = renderer.draw(position, velocity, pointerY, opts, at);
        if (!tween && !drag) {
          setFallback(!ready);
          notifyInteracting(false);
        } else {
          notifyInteracting(true);
        }
      } else if (!renderer) {
        setFallback(true);
        notifyInteracting(false);
      }

      if (
        tween ||
        (drag &&
          renderer &&
          !motion.matches &&
          (position !== target || Math.abs(velocity) > 0.001))
      ) {
        refresh();
      }
    }

    function animate(to: number, release: boolean) {
      const opts = latestRef.current;
      const lead = target - position;
      target = opts.loop ? to : at(to);
      const next = at(target);
      const distance = Math.min(1, Math.abs(target - position));
      const length =
        Math.max(0, opts.duration) * (release ? 800 : 1000 * Math.sqrt(distance));
      tween = {
        from: position,
        to: target,
        start: performance.now(),
        length: position === target ? 0 : length,
        momentum:
          release && distance > 0
            ? clamp((1.38 * lead) / (target - position), 0, 1)
            : null,
      };
      if (next !== selected) {
        selected = next;
        setIndex(next);
        opts.onIndexChange?.(next);
      }
      notifyInteracting(true);
      refresh();
    }

    function go(step: number) {
      if (count < 2 || drag) return;
      pointerY = 0.5;
      const next = (tween?.to ?? selected) + step;
      if (Math.abs(next - position) > 2 || (!latestRef.current.loop && at(next) !== next))
        return;
      animate(next, false);
    }

    function goTo(targetIdx: number) {
      if (count < 2 || drag) return;
      const clamped = at(targetIdx);
      if (clamped === selected && !tween) return;
      pointerY = 0.5;
      let delta = clamped - selected;
      if (latestRef.current.loop) {
        if (delta > count / 2) delta -= count;
        if (delta < -count / 2) delta += count;
      }
      animate((tween?.to ?? selected) + delta, false);
    }

    function down(e: PointerEvent) {
      const el = e.target as HTMLElement | null;
      if (!e.isPrimary || e.button !== 0 || !latestRef.current.draggable || count < 2 || el?.closest("button, a")) {
        return;
      }
      if (!host) return;
      const bounds = host.getBoundingClientRect();
      host.setPointerCapture(e.pointerId);
      host.style.cursor = "grabbing";
      drag = {
        id: e.pointerId,
        x: e.clientX,
        origin: position,
        time: e.timeStamp,
        speed: 0,
        bounds,
      };
      tween = null;
      velocity = 0;
      target = position;
      pointerY = clamp((e.clientY - bounds.top) / bounds.height, 0, 1);
      notifyInteracting(true);
    }

    function move(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return;
      const { bounds, origin, x } = drag;
      const delta = ((x - e.clientX) * latestRef.current.dragSensitivity) / bounds.width;
      const value = clamp(origin + delta, Math.ceil(origin) - 1, Math.floor(origin) + 1);
      const next = latestRef.current.loop ? value : at(value);
      const speed = ((next - target) * 1000) / Math.max(8, e.timeStamp - drag.time);
      drag.speed = 0.4 * drag.speed + 0.6 * speed;
      drag.time = e.timeStamp;
      pointerY = clamp((e.clientY - bounds.top) / bounds.height, 0, 1);
      target = next;
      refresh();
    }

    function up(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId || !host) return;
      const { origin, speed, time } = drag;
      const delta = target - origin;
      const flick =
        e.timeStamp - time < 100 && Math.abs(speed) > 0.55 && Math.abs(delta) > 0.025;
      const advance = e.type === "pointerup" && (Math.abs(delta) > 0.15 || flick);
      const to = advance
        ? delta > 0
          ? Math.floor(origin) + 1
          : Math.ceil(origin) - 1
        : Math.round(origin);
      drag = null;
      host.style.cursor = latestRef.current.draggable ? "grab" : "";
      animate(to, true);
    }

    function lost(event: Event) {
      event.preventDefault();
      renderer?.dispose();
      renderer = null;
      setFallback(true);
      notifyInteracting(false);
    }

    function restored() {
      if (!canvas) return;
      renderer = createRenderer(canvas, slides, refresh);
      refresh();
    }

    function fontsReady() {
      renderer?.resetFont();
      refresh();
    }

    controlsRef.current = { go, goTo, refresh };
    const observer = new ResizeObserver(refresh);
    observer.observe(host);
    document.fonts?.addEventListener("loadingdone", fontsReady);
    host.addEventListener("pointerdown", down);
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerup", up);
    host.addEventListener("pointercancel", up);
    host.addEventListener("lostpointercapture", up);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    refresh();

    return () => {
      controlsRef.current = null;
      if (drag) host.style.cursor = latestRef.current.draggable ? "grab" : "";
      observer.disconnect();
      document.fonts?.removeEventListener("loadingdone", fontsReady);
      host.removeEventListener("pointerdown", down);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerup", up);
      host.removeEventListener("pointercancel", up);
      host.removeEventListener("lostpointercapture", up);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      cancelAnimationFrame(frame);
      renderer?.dispose();
    };
  }, [playlist, count, start]);

  if (!count) return null;
  const item = items[index] ?? items[start];
  if (!item) return null;
  const canDrag = draggable && count > 1;

  return (
    <div
      ref={rootRef}
      className={`liquid-drag ${className}`}
      role="region"
      aria-label={ariaLabel}
      aria-roledescription="carousel"
      tabIndex={keyboard && count > 1 ? 0 : undefined}
      onKeyDown={handleKey}
      style={{
        touchAction: canDrag ? "pan-y pinch-zoom" : "auto",
        cursor: canDrag ? "grab" : undefined,
        background: item.background || "#14110f",
        ...style,
      }}
    >
      <canvas
        ref={surfaceRef}
        aria-hidden="true"
        className="liquid-drag__canvas"
        style={{ visibility: fallback ? "hidden" : "visible" }}
      />
      {fallback ? (
        <div className="liquid-drag__fallback" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt=""
            src={item.image}
            draggable={false}
            className="liquid-drag__fallback-img"
          />
          <div className="liquid-drag__fallback-scrim" />
          <span
            style={{
              fontFamily,
              fontWeight,
              color: item.color || "#fffdf8",
              fontSize: `min(${titleSize * 15}cqw, ${titleSize * 20}cqh)`,
            }}
          >
            {item.title}
          </span>
        </div>
      ) : null}
      <span className="liquid-drag__status" aria-live="polite" aria-atomic="true">
        {index + 1} of {count}. {item.title} {item.alt ?? ""}
      </span>
      {showArrows &&
        count > 1 &&
        [-1, 1].map((step) => (
          <button
            key={step}
            type="button"
            className={`liquid-drag__arrow liquid-drag__${step < 0 ? "prev" : "next"}`}
            aria-label={step < 0 ? "Previous slide" : "Next slide"}
            disabled={!loop && (index + step < 0 || index + step >= count)}
            data-step={step}
            onClick={handleArrowClick}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              style={{ transform: step < 0 ? "rotate(180deg)" : undefined }}
            >
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </button>
        ))}
    </div>
  );
}
