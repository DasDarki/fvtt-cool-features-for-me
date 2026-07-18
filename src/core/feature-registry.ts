import { MODULE_ID, i18nKey } from "./constants";
import { log } from "./logger";
import type { Feature, FeatureContext } from "./feature";

export class FeatureRegistry {
  private readonly features: Feature[] = [];

  register(feature: Feature): this {
    if (this.features.some((f) => f.id === feature.id)) {
      log.warn(`Feature "${feature.id}" is already registered, ignoring duplicate`);
      return this;
    }
    this.features.push(feature);
    return this;
  }

  get all(): readonly Feature[] {
    return this.features;
  }

  isEnabled(feature: Feature): boolean {
    try {
      return game.settings.get(MODULE_ID, this.enabledKey(feature.id)) as boolean;
    } catch {
      return true;
    }
  }

  registerSettings(): void {
    for (const feature of this.features) {
      game.settings.register(MODULE_ID, this.enabledKey(feature.id), {
        name: i18nKey("settings", "feature", feature.id, "name"),
        hint: i18nKey("settings", "feature", feature.id, "hint"),
        scope: "world",
        config: true,
        type: Boolean,
        default: true,
        requiresReload: true,
      });
      feature.registerSettings?.(this.contextFor(feature));
    }
  }

  onInit(): void {
    this.forEachEnabled((feature) => feature.onInit?.(this.contextFor(feature)));
  }

  onReady(): void {
    this.forEachEnabled((feature) => feature.onReady?.(this.contextFor(feature)));
  }

  buildApi(): Record<string, unknown> {
    const api: Record<string, unknown> = {};
    this.forEachEnabled((feature) => {
      const contribution = feature.buildApi?.();
      if (contribution) Object.assign(api, contribution);
    });
    return api;
  }

  private forEachEnabled(callback: (feature: Feature) => void): void {
    for (const feature of this.features) {
      if (!this.isEnabled(feature)) {
        log.debug(`Feature "${feature.id}" is disabled, skipping`);
        continue;
      }
      try {
        callback(feature);
      } catch (error) {
        log.error(`Feature "${feature.id}" threw during lifecycle`, error);
      }
    }
  }

  private enabledKey(id: string): string {
    return `feature.${id}.enabled`;
  }

  private contextFor(feature: Feature): FeatureContext {
    const scopedKey = (key: string): string => `feature.${feature.id}.${key}`;
    return {
      registerSetting: (key, data) => game.settings.register(MODULE_ID, scopedKey(key), data),
      getSetting: <T,>(key: string): T => game.settings.get(MODULE_ID, scopedKey(key)) as T,
      isEnabled: () => this.isEnabled(feature),
    };
  }
}
