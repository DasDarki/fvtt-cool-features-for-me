export interface FeatureContext {
  registerSetting(key: string, data: Record<string, unknown>): void;
  getSetting<T = unknown>(key: string): T;
  isEnabled(): boolean;
}

export interface Feature {
  readonly id: string;
  readonly title: string;

  registerSettings?(ctx: FeatureContext): void;
  onInit?(ctx: FeatureContext): void;
  onReady?(ctx: FeatureContext): void;
  buildApi?(): Record<string, unknown>;
}
