import type { EffectStep } from "./effect";
import { animate, wait, untilAborted, animateLoop } from "../util/animate";
import { colorToRgb, hsvToRgb } from "../util/color";
import {
  resolveFilterTarget,
  attachFilter,
  detachFilter,
  type FilterTarget,
} from "./filter";

export interface ShaderEffectOptions {
  duration?: number;
  fadeIn?: number;
  fadeOut?: number;
  infinite?: boolean;
  target?: FilterTarget;
}

interface ShaderConfig {
  kind: string;
  fragment: string;
  uniforms: (size: { w: number; h: number }) => Record<string, unknown>;
}

export function createShaderEffect(config: ShaderConfig, options: ShaderEffectOptions = {}): EffectStep {
  const duration = options.duration ?? 1500;
  const fadeIn = options.fadeIn ?? 300;
  const fadeOut = options.fadeOut ?? 300;
  const infinite = options.infinite ?? false;

  return {
    kind: config.kind,
    delay: 0,
    waitUntilFinished: true,
    async execute({ signal }): Promise<void> {
      const target = resolveFilterTarget(options.target ?? "stage");
      if (!target || typeof PIXI === "undefined") return;

      const screen = canvas?.app?.renderer?.screen ?? {
        width: window.innerWidth,
        height: window.innerHeight,
      };
      const w = screen.width || window.innerWidth;
      const h = screen.height || window.innerHeight;

      let filter: any;
      try {
        filter = new PIXI.Filter(undefined, config.fragment, {
          uSize: [w, h],
          uTime: 0,
          uAlpha: 0,
          ...config.uniforms({ w, h }),
        });
      } catch (error) {
        console.warn(`Cool Feature For Me | ${config.kind} shader failed to compile`, error);
        return;
      }

      const previousFilterArea = target.filterArea;
      target.filterArea = new PIXI.Rectangle(0, 0, w, h);
      attachFilter(target, filter);

      const timeController = new AbortController();
      const timeLoop = animateLoop((elapsed) => (filter.uniforms.uTime = elapsed / 1000), timeController.signal);

      try {
        await animate(fadeIn, (a) => (filter.uniforms.uAlpha = a), undefined, signal);
        if (infinite) await untilAborted(signal);
        else await wait(Math.max(0, duration - fadeIn - fadeOut), signal);
        await animate(fadeOut, (a) => (filter.uniforms.uAlpha = 1 - a));
      } finally {
        timeController.abort();
        await timeLoop;
        detachFilter(target, filter);
        target.filterArea = previousFilterArea;
        filter.destroy?.();
      }
    },
  };
}

export const SHADER_HEAD = `
precision mediump float;
varying vec2 vTextureCoord;
uniform sampler2D uSampler;
uniform vec2 uSize;
uniform float uTime;
uniform float uAlpha;
`;

const FILM_FRAGMENT = `${SHADER_HEAD}
uniform float uAmount;
uniform float uScanline;
float rand(vec2 co) { return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453); }
void main(void) {
  vec2 uv = vTextureCoord;
  vec4 color = texture2D(uSampler, uv);
  float g = rand(uv * uSize + uTime * 60.0) - 0.5;
  vec3 grain = color.rgb + g * uAmount;
  float sl = sin(uv.y * uSize.y * 3.14159) * 0.5 + 0.5;
  grain *= 1.0 - uScanline * (1.0 - sl);
  gl_FragColor = vec4(mix(color.rgb, grain, uAlpha), color.a);
}
`;

const GLITCH_FRAGMENT = `${SHADER_HEAD}
uniform float uIntensity;
uniform float uColorOffset;
float rand(float x) { return fract(sin(x * 12.9898) * 43758.5453); }
void main(void) {
  vec2 uv = vTextureCoord;
  float t = floor(uTime * 12.0);
  float line = floor(uv.y * 40.0);
  float r = rand(line + t);
  float shift = (r - 0.5) * uIntensity * step(0.7, r);
  vec2 duv = vec2(uv.x + shift, uv.y);
  float off = uColorOffset / uSize.x;
  float cr = texture2D(uSampler, duv + vec2(off, 0.0)).r;
  float cg = texture2D(uSampler, duv).g;
  float cb = texture2D(uSampler, duv - vec2(off, 0.0)).b;
  vec4 orig = texture2D(uSampler, uv);
  gl_FragColor = vec4(mix(orig.rgb, vec3(cr, cg, cb), uAlpha), orig.a);
}
`;

const WARP_FRAGMENT = `${SHADER_HEAD}
uniform float uAmplitude;
uniform float uFrequency;
uniform float uSpeed;
void main(void) {
  vec2 uv = vTextureCoord;
  float ax = sin(uv.y * uFrequency + uTime * uSpeed);
  float ay = cos(uv.x * uFrequency + uTime * uSpeed * 0.9);
  vec2 offset = vec2(ax, ay) * (uAmplitude / uSize) * uAlpha;
  gl_FragColor = texture2D(uSampler, uv + offset);
}
`;

const ECHO_FRAGMENT = `${SHADER_HEAD}
uniform int uLayers;
uniform float uAmplitude;
uniform float uSpeed;
uniform float uGhost;
uniform float uBlend;
uniform vec3 uColors[6];
uniform vec2 uDirs[6];
void main(void) {
  vec2 uv = vTextureCoord;
  vec4 base = texture2D(uSampler, uv);
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    if (i >= uLayers) break;
    vec2 off = uDirs[i] * (uAmplitude / uSize) * sin(uTime * uSpeed + float(i) * 1.7);
    acc += texture2D(uSampler, uv + off).rgb * uColors[i];
  }
  vec3 additive = base.rgb + acc * uGhost;
  vec3 result = mix(additive, acc, uBlend);
  gl_FragColor = vec4(mix(base.rgb, result, uAlpha), base.a);
}
`;

const PIXELATE_FRAGMENT = `${SHADER_HEAD}
uniform float uPixel;
void main(void) {
  vec2 blocks = uSize / max(uPixel, 1.0);
  vec2 uv = (floor(vTextureCoord * blocks) + 0.5) / blocks;
  vec4 pixelated = texture2D(uSampler, uv);
  vec4 orig = texture2D(uSampler, vTextureCoord);
  gl_FragColor = mix(orig, pixelated, uAlpha);
}
`;

const INK_FRAGMENT = `${SHADER_HEAD}
uniform vec3 uColor;
uniform float uDrip;
float hash(float x) { return fract(sin(x * 127.1) * 43758.5453); }
float vnoise(float x) {
  float i = floor(x);
  float f = fract(x);
  return mix(hash(i), hash(i + 1.0), smoothstep(0.0, 1.0, f));
}
void main(void) {
  vec2 uv = vTextureCoord;
  vec4 base = texture2D(uSampler, uv);
  float col = uv.x;
  float edge = vnoise(col * 26.0) * 0.16;
  float sel = vnoise(col * 34.0 + 5.0);
  float finger = step(0.62, sel) * vnoise(col * 34.0) * 0.42;
  float wobble = vnoise(col * 26.0 + uTime * 0.8) * 0.05;
  float lead = (edge + finger + wobble) * uDrip;
  float front = uAlpha * (1.0 + lead);
  float ink = 1.0 - smoothstep(front - 0.03, front + 0.03, uv.y);
  gl_FragColor = vec4(mix(base.rgb, uColor, clamp(ink, 0.0, 1.0)), base.a);
}
`;

const MELT_FRAGMENT = `${SHADER_HEAD}
uniform vec3 uColor;
uniform float uDrip;
float hash(float x) { return fract(sin(x * 127.1) * 43758.5453); }
float vnoise(float x) {
  float i = floor(x);
  float f = fract(x);
  return mix(hash(i), hash(i + 1.0), smoothstep(0.0, 1.0, f));
}
const int MELT_TAPS = 8;
void main(void) {
  vec2 uv = vTextureCoord;
  float col = uv.x;
  float base = 0.5 + vnoise(col * 22.0) * 0.6;
  float sel = vnoise(col * 34.0 + 5.0);
  float finger = step(0.6, sel) * vnoise(col * 34.0) * 0.6;
  float wob = vnoise(col * 22.0 + uTime * 0.7) * 0.03 * uAlpha;
  float colDrip = uAlpha * (base + finger) * (0.6 + uDrip);
  float dripAmt = colDrip * (0.35 + uv.y * 0.9) + wob;
  float xwob = (vnoise(col * 70.0 + uTime * 0.5) - 0.5) * 0.012 * uAlpha;
  float srcY = uv.y - dripAmt;
  // Smear: average several taps from the pixel's own row up to its drip source,
  // so the image visibly streaks/blurs downward instead of just relocating.
  vec3 acc = vec3(0.0);
  for (int i = 0; i < MELT_TAPS; i++) {
    float f = float(i) / float(MELT_TAPS - 1);
    float sy = mix(uv.y, srcY, f);
    float sx = clamp(uv.x + xwob * f, 0.0, 1.0);
    acc += sy < 0.0 ? uColor : texture2D(uSampler, vec2(sx, sy)).rgb;
  }
  gl_FragColor = vec4(acc / float(MELT_TAPS), 1.0);
}
`;

export interface FilmGrainOptions extends ShaderEffectOptions {
  amount?: number;
  scanlines?: number;
}

export function createFilmGrain(options: FilmGrainOptions = {}): EffectStep {
  return createShaderEffect(
    {
      kind: "filmGrain",
      fragment: FILM_FRAGMENT,
      uniforms: () => ({ uAmount: options.amount ?? 0.12, uScanline: options.scanlines ?? 0.15 }),
    },
    options,
  );
}

export interface GlitchOptions extends ShaderEffectOptions {
  intensity?: number;
  colorOffset?: number;
}

export function createGlitch(options: GlitchOptions = {}): EffectStep {
  return createShaderEffect(
    {
      kind: "glitch",
      fragment: GLITCH_FRAGMENT,
      uniforms: () => ({ uIntensity: options.intensity ?? 0.08, uColorOffset: options.colorOffset ?? 6 }),
    },
    options,
  );
}

export interface WarpOptions extends ShaderEffectOptions {
  amplitude?: number;
  frequency?: number;
  speed?: number;
}

export function createWarp(options: WarpOptions = {}): EffectStep {
  return createShaderEffect(
    {
      kind: "warp",
      fragment: WARP_FRAGMENT,
      uniforms: () => ({
        uAmplitude: options.amplitude ?? 12,
        uFrequency: options.frequency ?? 8,
        uSpeed: options.speed ?? 2,
      }),
    },
    options,
  );
}

export interface EchoOptions extends ShaderEffectOptions {
  amplitude?: number;
  speed?: number;
  ghost?: number;
  layers?: number;
  colors?: Array<number | string>;
  mode?: "mono" | "rgb" | "rainbow";
  blend?: "auto" | "add" | "replace";
  spread?: number;
}

const MAX_ECHO_LAYERS = 6;

function buildEchoLayers(options: EchoOptions): {
  uLayers: number;
  uBlend: number;
  uColors: Float32Array;
  uDirs: Float32Array;
} {
  let colors: Array<[number, number, number]>;
  let smartBlend: number;

  if (options.colors?.length) {
    colors = options.colors.slice(0, MAX_ECHO_LAYERS).map((c) => colorToRgb(c));
    smartBlend = 1;
  } else if (options.mode === "rgb") {
    colors = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
    smartBlend = 1;
  } else if (options.mode === "rainbow") {
    const count = Math.max(1, Math.min(MAX_ECHO_LAYERS, Math.round(options.layers ?? 3)));
    colors = Array.from({ length: count }, (_, i) => hsvToRgb(i / count, 1, 1));
    smartBlend = 0;
  } else {
    const count = Math.max(1, Math.min(MAX_ECHO_LAYERS, Math.round(options.layers ?? 1)));
    colors = Array.from({ length: count }, () => [1, 1, 1] as [number, number, number]);
    smartBlend = 0;
  }

  const blend = options.blend === "add" ? 0 : options.blend === "replace" ? 1 : smartBlend;
  const spread = options.spread ?? 1;
  const uColors = new Float32Array(MAX_ECHO_LAYERS * 3);
  const uDirs = new Float32Array(MAX_ECHO_LAYERS * 2);
  const count = colors.length;

  for (let i = 0; i < count; i++) {
    uColors[i * 3] = colors[i][0];
    uColors[i * 3 + 1] = colors[i][1];
    uColors[i * 3 + 2] = colors[i][2];
    const angle = (i / count) * Math.PI * 2;
    uDirs[i * 2] = Math.cos(angle) * spread;
    uDirs[i * 2 + 1] = Math.sin(angle) * spread;
  }

  return { uLayers: count, uBlend: blend, uColors, uDirs };
}

export function createEcho(options: EchoOptions = {}): EffectStep {
  return createShaderEffect(
    {
      kind: "echo",
      fragment: ECHO_FRAGMENT,
      uniforms: () => ({
        uAmplitude: options.amplitude ?? 14,
        uSpeed: options.speed ?? 3,
        uGhost: options.ghost ?? 0.5,
        ...buildEchoLayers(options),
      }),
    },
    options,
  );
}

export interface PixelateOptions extends ShaderEffectOptions {
  pixel?: number;
}

export function createPixelate(options: PixelateOptions = {}): EffectStep {
  return createShaderEffect(
    {
      kind: "pixelate",
      fragment: PIXELATE_FRAGMENT,
      uniforms: () => ({ uPixel: options.pixel ?? 8 }),
    },
    options,
  );
}

export interface InkOptions extends ShaderEffectOptions {
  color?: number | string;
  drip?: number;
}

export function createInk(options: InkOptions = {}): EffectStep {
  return createShaderEffect(
    {
      kind: "ink",
      fragment: INK_FRAGMENT,
      uniforms: () => ({
        uColor: colorToRgb(options.color, [0.04, 0.02, 0.07]),
        uDrip: options.drip ?? 0.35,
      }),
    },
    options,
  );
}

export interface MeltOptions extends ShaderEffectOptions {
  color?: number | string;
  drip?: number;
}

export function createMelt(options: MeltOptions = {}): EffectStep {
  return createShaderEffect(
    {
      kind: "melt",
      fragment: MELT_FRAGMENT,
      uniforms: () => ({
        uColor: colorToRgb(options.color, [0, 0, 0]),
        uDrip: options.drip ?? 0.35,
      }),
    },
    options,
  );
}
