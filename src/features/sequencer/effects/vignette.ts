import type { EffectStep } from "./effect";
import { animate, wait, untilAborted, easings } from "../util/animate";
import {
  resolveFilterTarget,
  attachFilter,
  detachFilter,
  type FilterTarget,
} from "./filter";
import { SHADER_HEAD } from "./shader";

const VIGNETTE_FRAGMENT = `${SHADER_HEAD}
uniform float uIntensity;
uniform float uRadius;
uniform float uSoftness;
uniform vec3 uColor;
uniform float uClose;
void main(void) {
  vec2 uv = vTextureCoord;
  vec4 color = texture2D(uSampler, uv);
  vec2 c = uv - 0.5;
  float dist = length(c * vec2(uSize.x / uSize.y, 1.0));
  float radius = mix(uRadius, 0.0, uClose);
  float v = 1.0 - smoothstep(max(radius - uSoftness, 0.0), radius, dist);
  float darkness = (1.0 - v) * uIntensity;
  darkness = mix(darkness, 1.0, uClose * (1.0 - v));
  vec3 outc = mix(color.rgb, uColor, clamp(darkness, 0.0, 1.0) * uAlpha);
  gl_FragColor = vec4(outc, color.a);
}
`;

function toRgb(color: number | string | undefined): [number, number, number] {
  let value = 0;
  if (typeof color === "number") value = color;
  else if (typeof color === "string") {
    const fc = foundry?.utils?.Color?.from?.(color);
    if (fc != null) value = Number(fc.valueOf?.() ?? fc);
    else {
      const hex = color.replace(/^#/, "");
      const expanded = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex;
      value = Number.parseInt(expanded, 16) || 0;
    }
  }
  return [((value >> 16) & 0xff) / 255, ((value >> 8) & 0xff) / 255, (value & 0xff) / 255];
}

export interface VignetteOptions {
  duration?: number;
  intensity?: number;
  radius?: number;
  softness?: number;
  color?: number | string;
  close?: boolean;
  closeDuration?: number;
  fadeIn?: number;
  fadeOut?: number;
  infinite?: boolean;
  target?: FilterTarget;
}

export function createVignette(options: VignetteOptions = {}): EffectStep {
  const duration = options.duration ?? 1500;
  const intensity = options.intensity ?? 0.5;
  const radius = options.radius ?? 0.75;
  const softness = options.softness ?? 0.45;
  const close = options.close ?? false;
  const infinite = options.infinite ?? false;
  const fadeIn = options.fadeIn ?? 300;
  const fadeOut = options.fadeOut ?? 300;

  return {
    kind: "vignette",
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
        filter = new PIXI.Filter(undefined, VIGNETTE_FRAGMENT, {
          uSize: [w, h],
          uTime: 0,
          uAlpha: 0,
          uClose: 0,
          uIntensity: intensity,
          uRadius: radius,
          uSoftness: softness,
          uColor: toRgb(options.color),
        });
      } catch (error) {
        console.warn("Cool Feature For Me | Vignette shader failed to compile", error);
        return;
      }

      const previousFilterArea = target.filterArea;
      target.filterArea = new PIXI.Rectangle(0, 0, w, h);
      attachFilter(target, filter);

      try {
        if (close) {
          const closeDuration = options.closeDuration ?? Math.min(700, duration * 0.4);
          filter.uniforms.uAlpha = 1;
          await animate(closeDuration, (t) => (filter.uniforms.uClose = t), easings.easeInOut, signal);
          if (infinite) await untilAborted(signal);
          else await wait(Math.max(0, duration - closeDuration * 2), signal);
          await animate(closeDuration, (t) => (filter.uniforms.uClose = 1 - t), easings.easeInOut);
        } else {
          await animate(fadeIn, (a) => (filter.uniforms.uAlpha = a), undefined, signal);
          if (infinite) await untilAborted(signal);
          else await wait(Math.max(0, duration - fadeIn - fadeOut), signal);
          await animate(fadeOut, (a) => (filter.uniforms.uAlpha = 1 - a));
        }
      } finally {
        detachFilter(target, filter);
        target.filterArea = previousFilterArea;
        filter.destroy?.();
      }
    },
  };
}
