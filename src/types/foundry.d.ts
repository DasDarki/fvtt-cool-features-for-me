export {};

import type { CoolFxApi } from "../core/api";

declare global {
  const game: any;
  const canvas: any;
  const CONFIG: any;
  const ui: any;
  const Hooks: any;
  const PIXI: any;
  const CONST: any;
  const foundry: any;
  const AudioHelper: any;
  const ChatMessage: any;
  const Roll: any;
  const fromUuid: (uuid: string) => Promise<any>;

  var CoolFX: CoolFxApi | undefined;

  interface Window {
    CoolFX?: CoolFxApi;
  }
}
