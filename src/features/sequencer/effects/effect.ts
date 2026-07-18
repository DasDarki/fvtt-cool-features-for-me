export interface EffectContext {
  signal: AbortSignal;
}

export interface EffectStep {
  readonly kind: string;
  delay: number;
  waitUntilFinished: boolean;
  execute(ctx: EffectContext): Promise<void> | void;
}
