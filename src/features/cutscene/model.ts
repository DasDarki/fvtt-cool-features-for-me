export interface BackgroundLayer {
  image: string;
  depth?: number;
}

export interface CutsceneStep {
  type:
    | "background"
    | "character"
    | "dialogue"
    | "wait"
    | "fx"
    | "sound"
    | "filter"
    | "clearChars"
    | "end";
  [key: string]: unknown;
}

export interface CutsceneDef {
  id: string;
  name?: string;
  steps: CutsceneStep[];
}

export type IdleAnimation = "breathe" | "sway" | "float" | "none";
export type CharacterAction = "enter" | "exit" | "move" | "bob" | "shake" | "nod" | "pose" | "dissolve";
export type EnterFrom = "left" | "right" | "fade" | "up";

export interface CharacterOptions {
  image?: string;
  x?: number;
  y?: number;
  scale?: number;
  flip?: boolean;
  idle?: IdleAnimation;
  glow?: string;
  echo?: boolean;
}
