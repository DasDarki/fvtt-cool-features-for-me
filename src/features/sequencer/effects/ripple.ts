import type { EffectStep, EffectContext } from "./effect";
import { animate } from "../util/animate";
import {
  resolveFilterTarget,
  attachFilter,
  detachFilter,
  type FilterTarget,
} from "./filter";

const RIPPLE_FRAGMENT = `
precision mediump float;
varying vec2 vTextureCoord;
uniform sampler2D uSampler;
uniform vec2 uSize;
uniform vec2 uCenter;
uniform float uTime;
uniform float uAmplitude;
uniform float uWavelength;
uniform float uSpeed;

void main(void) {
  vec2 px = vTextureCoord * uSize;
  vec2 centerPx = uCenter * uSize;
  vec2 delta = px - centerPx;
  float dist = length(delta);
  float radius = uSpeed * uTime;
  float d = dist - radius;
  float ring = smoothstep(uWavelength, 0.0, abs(d));
  float fade = 1.0 - clamp(uTime, 0.0, 1.0);
  float disp = sin(d / max(uWavelength, 1.0) * 6.2831853) * uAmplitude * ring * fade;
  vec2 dir = dist > 0.0001 ? delta / dist : vec2(0.0);
  vec2 newCoord = (px + dir * disp) / uSize;
  gl_FragColor = texture2D(uSampler, newCoord);
}
`;

export interface RippleOptions {
  duration?: number;
  amplitude?: number;
  wavelength?: number;
  speed?: number;
  centerX?: number;
  centerY?: number;
  loop?: boolean;
  target?: FilterTarget;
}

export function createRipple(options: RippleOptions = {}): EffectStep {
  const duration = options.duration ?? 1200;
  const amplitude = options.amplitude ?? 30;
  const wavelength = options.wavelength ?? 60;
  const centerX = options.centerX ?? 0.5;
  const centerY = options.centerY ?? 0.5;
  const loop = options.loop ?? false;

  return {
    kind: "ripple",
    delay: 0,
    waitUntilFinished: true,
    async execute({ signal }: EffectContext): Promise<void> {
      const target = resolveFilterTarget(options.target ?? "stage");
      if (!target || typeof PIXI === "undefined") return;

      const screen = canvas?.app?.renderer?.screen ?? {
        width: window.innerWidth,
        height: window.innerHeight,
      };
      const width = screen.width || window.innerWidth;
      const height = screen.height || window.innerHeight;
      const speed = options.speed ?? Math.max(width, height);

      let filter: any;
      try {
        filter = new PIXI.Filter(undefined, RIPPLE_FRAGMENT, {
          uSize: [width, height],
          uCenter: [centerX, centerY],
          uTime: 0,
          uAmplitude: amplitude,
          uWavelength: wavelength,
          uSpeed: speed,
        });
      } catch (error) {
        console.warn("Cool Feature For Me | Ripple shader failed to compile", error);
        return;
      }

      const previousFilterArea = target.filterArea;
      target.filterArea = new PIXI.Rectangle(0, 0, width, height);
      attachFilter(target, filter);

      try {
        do {
          await animate(duration, (t) => (filter.uniforms.uTime = t), undefined, signal);
        } while (loop && !signal.aborted);
      } finally {
        detachFilter(target, filter);
        target.filterArea = previousFilterArea;
        filter.destroy?.();
      }
    },
  };
}
