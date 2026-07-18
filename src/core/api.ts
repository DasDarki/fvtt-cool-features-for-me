import type { Sequence } from "../features/sequencer/sequence";

export interface CoolFxApi {
  readonly version: string;
  readonly Sequence: typeof Sequence;
  sequence(): Sequence;
  openEditor?(): unknown;
  [key: string]: unknown;
}
