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
uniform vec4 inputSize;
uniform vec4 outputFrame;
uniform vec2 uCenter;
uniform float uTime;
uniform float uAmplitude;
uniform float uWavelength;
uniform float uSpeed;

void main(void) {
  // 0..1 across the actual filtered (screen) region, robust to filter padding/resolution.
  vec2 uv = vTextureCoord * inputSize.xy / outputFrame.zw;
  float aspect = outputFrame.z / max(outputFrame.w, 1.0);
  vec2 delta = uv - uCenter;
  delta.x *= aspect;
  float dist = length(delta);
  float radius = uSpeed * uTime;
  float d = dist - radius;
  float ring = smoothstep(uWavelength, 0.0, abs(d));
  float fade = 1.0 - clamp(uTime, 0.0, 1.0);
  float disp = sin(d / max(uWavelength, 0.0001) * 6.2831853) * uAmplitude * ring * fade;
  vec2 dir = dist > 0.0001 ? delta / dist : vec2(0.0);
  vec2 offset = dir * disp;
  offset.x /= aspect;
  // convert the screen-space offset back into texture-coordinate space
  vec2 texOffset = offset * (outputFrame.zw * inputSize.zw);
  gl_FragColor = texture2D(uSampler, vTextureCoord + texOffset);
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
  const amplitude = options.amplitude ?? 0.03;
  const wavelength = options.wavelength ?? 0.1;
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
      const speed = options.speed ?? 1.2;

      let filter: any;
      try {
        filter = new PIXI.Filter(undefined, RIPPLE_FRAGMENT, {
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
