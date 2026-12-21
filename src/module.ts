import "./styles/main.scss";

import { MODULE_ID, i18nKey } from "./core/constants";
import { log } from "./core/logger";
import { socketBus } from "./core/socket";
import { controlHub } from "./core/controls";
import { FeatureRegistry } from "./core/feature-registry";
import { SequencerFeature } from "./features/sequencer";
import { PuzzleFeature } from "./features/puzzle";
import { CutsceneFeature } from "./features/cutscene";
import { DslFeature } from "./features/dsl";
import { TokenSpawnFeature } from "./features/token-spawn";
import { CffmLauncher } from "./features/launcher/launcher-app";
import type { CoolFxApi } from "./core/api";

const registry = new FeatureRegistry();
registry.register(new SequencerFeature());
registry.register(new PuzzleFeature());
registry.register(new CutsceneFeature());
registry.register(new DslFeature());
registry.register(new TokenSpawnFeature());

Hooks.once("init", () => {
  log.info("Initializing");
  registry.registerSettings();
  registerLauncherMenu();
  registry.onInit();

  const moduleData = game.modules.get(MODULE_ID);
  const api = {
    version: (moduleData?.version as string) ?? "0.0.0",
    ...registry.buildApi(),
  } as CoolFxApi;

  if (moduleData) moduleData.api = api;
  globalThis.CoolFX = api;

  registerKeybindings(api);

  log.info(`API ready — use CoolFX or game.modules.get("${MODULE_ID}").api`);
});

Hooks.once("ready", () => {
  socketBus.start();
  registry.onReady();
  controlHub.install();
  log.info("Ready");
});

function registerLauncherMenu(): void {
  try {
    game.settings.registerMenu(MODULE_ID, "launcher", {
      name: i18nKey("launcher", "menuName"),
      label: i18nKey("launcher", "menuLabel"),
      hint: i18nKey("launcher", "menuHint"),
      icon: "fa-solid fa-rocket",
      type: CffmLauncher,
      restricted: true,
    });
  } catch (error) {
    log.warn("Could not register launcher settings menu", error);
  }
}

function registerKeybindings(api: CoolFxApi): void {
  const bindings: Array<{ action: string; onDown: () => void }> = [
    { action: "openSequencerEditor", onDown: () => void api.openEditor?.() },
    { action: "openFlowEditor", onDown: () => void (api as any).openFlowEditor?.() },
    { action: "openPuzzleManager", onDown: () => void (api as any).puzzles?.openManager?.() },
  ];

  for (const { action, onDown } of bindings) {
    try {
      game.keybindings?.register?.(MODULE_ID, action, {
        name: i18nKey("keybindings", action),
        editable: [],
        restricted: true,
        onDown: () => {
          onDown();
          return true;
        },
      });
    } catch (error) {
      log.debug(`Could not register keybinding "${action}"`, error);
    }
  }
}
