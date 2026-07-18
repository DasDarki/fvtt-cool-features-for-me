# Cool Feature For Me

A grab-bag Foundry VTT (V13+) module — a collection of features I didn't want to build or hunt for as separate modules.

## Installation

In Foundry's **Add-on Modules → Install Module**, paste this manifest URL:

```
https://github.com/DasDarki/fvtt-cool-features-for-me/releases/latest/download/module.json
```

## Features

- **Sequencer** — chain screen FX (shake, blur, color grading, ripple, custom PIXI filters) and sounds into cool, timed effects via a fluent API, or build them in a visual editor.
- **Puzzle system** — _planned:_ a modular, flexible way to build in-scene puzzles (search, find symbols/items, arrange runes, sacrifices, traps) with audio-visual feedback driven by the sequencer.

## Development

```bash
npm install
npm run build      # one-off build into dist/
npm run watch      # rebuild on change
npm run typecheck  # tsc --noEmit
```

The build output in `dist/` **is** the Foundry module (it contains the compiled `module.js`, `style.css`, `module.json` and `lang/`). Link it into your Foundry data folder so Foundry can load it:

```bash
ln -s "$(pwd)/dist" "/path/to/FoundryVTT/Data/modules/cool-features-for-me"
```

Then enable **Cool Feature For Me** in your world's module settings and reload.

## Sequencer usage

The API is exposed both as a global `CoolFX` and on the module:
`game.modules.get("cool-features-for-me").api`.

```js
// A quick "something just went wrong" sting:
new CoolFX.Sequence()
  .shake({ intensity: 10, duration: 400 })
  .sound("sounds/impact.ogg", { volume: 0.8 })
  .play();

// Chaining, delays and parallel vs. blocking effects:
new CoolFX.Sequence()
  .blur({ strength: 6, duration: 1500 }).async()   // fire-and-forget, sequence continues
  .sound("sounds/whoosh.ogg")
  .wait(500)                                        // pause the sequence
  .shake({ intensity: 4, duration: 600 })
  .play();
```

### Builder reference

| Method | What it does |
| --- | --- |
| `.shake({ duration, intensity, fadeOut, target })` | Jitters the canvas (`#board`) or UI (`#interface`). |
| `.blur({ duration, strength, fadeIn, fadeOut, target })` | Fades a PIXI blur onto the scene, then off. |
| `.colorGrade({ preset, tint, intensity, duration, fadeIn, fadeOut, target })` | Color grade via `ColorMatrixFilter`. `preset`: `grayscale` \| `sepia` \| `negative` \| `tint`. |
| `.grayscale({ ... })` | Shortcut for `colorGrade({ preset: "grayscale" })`. |
| `.tint(color, { ... })` | Shortcut for a color tint, e.g. `.tint("#ff0000")` to wash the scene red. |
| `.milky({ ... })` | Washed-out, hazy grade (shortcut for `colorGrade({ preset: "milky" })`). |
| `.ripple({ amplitude, wavelength, duration, speed, centerX, centerY, target })` | Expanding droplet/shockwave distortion (custom PIXI shader). |
| `.vignette({ intensity, radius, softness, color, close, duration, infinite })` | Edge darkening; `close: true` animates it shut like closing your eyes. |
| `.cinematicBars({ size, slide, duration, color, infinite })` / `.letterbox(...)` | Black cinematic letterbox bars that slide in top & bottom. |
| `.warp({ amplitude, frequency, speed, ... })` | Flowing wave/heat-haze distortion of the whole screen. |
| `.echo({ mode, layers, colors, amplitude, speed, ghost, spread, blend, ... })` | Wobbling ghost copies. `mode: "rgb"` splits into tinted R/G/B layers; `"rainbow"` spreads `layers` hues; pass `colors: ["#f00", ...]` for full control. |
| `.glitch({ intensity, colorOffset, ... })` | Digital glitch: block displacement + RGB split. |
| `.filmGrain({ amount, scanlines, ... })` | Animated film grain + scanlines. |
| `.pixelate({ pixel, ... })` | Retro pixelation. |
| `.ink({ color, drip, duration, fadeIn, fadeOut, infinite })` | Ink **color** runs down over the screen with drippy fingers; `fadeIn` = run-down, `fadeOut` = recede. |
| `.melt({ color, drip, duration, fadeIn, fadeOut, infinite })` | The **rendered image itself melts/flows downward** and is replaced by `color` (default black). Great as a **swap transition** — mark it `infinite` to hold the screen melted-away while you change the scene, then `stop` it and the *new* scene re-forms from the top. |
| `.filter(pixiFilter, { duration, target })` | Applies any custom PIXI filter for a duration. |

Shader effects (`vignette`, `warp`, `echo`, `glitch`, `filmGrain`, `pixelate`) support `duration`/`fadeIn`/`fadeOut` and `infinite` (hold until stopped). `.shake()` also takes `frequency` — low = slow, lazy shake; high = frantic jitter.
| `.sound(src, { volume, loop, duration, wait })` | Plays a sound (pushed to all clients). |
| `.wait(ms)` | Pauses the whole sequence. |
| `.delay(ms)` | Delays the start of the most recent effect. |
| `.async()` | Lets the sequence continue without waiting for the last effect. |
| `.waitUntilFinished(bool)` | Explicitly block (or not) on the last effect. |
| `.play()` | Runs the sequence; returns a `Promise`. |

## Looping & stopping

Effects can run until you stop them. `.play()` returns a handle, and named playbacks can be stopped from anywhere.

```js
// A persistent underwater ambience — blur holds, ripple loops, until stopped:
new CoolFX.Sequence()
  .blur({ infinite: true }).async()
  .ripple({ loop: true })
  .play({ name: "underwater" });

CoolFX.stop("underwater");   // stop by name
CoolFX.stopAll();            // stop everything
CoolFX.playing();            // names of active playbacks

const handle = new CoolFX.Sequence().shake({ loop: true }).play();
handle.stop();               // stop via the returned handle
```

`loop` (shake, ripple, sound) and `infinite` (blur, colorGrade, custom filter) hold the effect open until stopped. Mark such effects `.async()` if you want the rest of the sequence to keep going while they run.

## Editors

All of this module's windows are launched from buttons in the **Token scene controls** (the left toolbar, GM-only) and also have (unbound by default) keybindings under Configure Controls. Two sequencer editors (both ApplicationV2):

- **Sequencer editor** (wand icon, `CoolFX.openEditor()`) — a step list: add effects, tweak fields, reorder, **Play**/**Stop**, and **Copy** the generated `new CoolFX.Sequence()...` code.
- **Flow editor** (node-graph icon, `CoolFX.openFlowEditor()`) — an Unreal-Blueprint-style node canvas. Drag effect nodes onto the canvas, wire the `Start` node's output pin through each node to define order, edit fields inline, pan the canvas, then **Play**/**Stop** or **Copy** the code. **Drag a wire onto empty canvas** to pop up a node menu and create + connect a node in one motion. **Scroll to zoom** the canvas in and out. Both editors compile to the same sequence format.

Sound nodes/steps have a 📁 button that opens Foundry's audio **file picker**.

## Puzzle engine (early)

A modular, data-driven engine for building in-scene puzzles. A puzzle is a plain object:

- **Elements** — stateful, interactive pieces. Built-in types: `switch` (button/lever), `socket` (holds a rune/item), `offering` (accumulating sacrifice), `lineTrace` (trace a path — grid-snapped **or free-hand with a tolerance threshold**), `memory` (flip cards, match pairs — **text or image cards**), `check` (system-agnostic dice-roll gate vs a DC, posts to chat), `itemSequence` (**drag Foundry Items** onto it in a required order; pair with the `consumeItems` action to delete them on solve), `patternPad` (click symbols in the right sequence — a combination lock), `sudoku`, and `nonogram` (picross). Elements can render their own custom interactive UI (`render`/`hydrate`) and broadcast **live in-progress actions** to other players (watch someone draw the trace in real time). Register your own with `CoolFX.puzzles.registerElementType(...)`.
- **Images & hotspots** — a puzzle can have a `background` image and each element an `image` thumbnail (both via file pickers in the editor). Give elements a **Hotspot X/Y (0–1)** and the panel switches to **scene mode**: the background fills the panel and elements become clickable pins placed on it — click a pin to interact. Elements without x/y stay in a list below.
- **Per-player visibility** — a GM can restrict any element to specific players via the small name chips in the panel (none selected = everyone). Players only see elements meant for them; combine with `actorFlag` for "only the character holding the key sees this lever".
- **Conditions** — evaluate the state. Built-in: `elementState`, `elementsCorrect`, `sequenceOrder`, `variable`, `solved`, `puzzleSolved` (is **another** puzzle solved), `globalFlag` (a GM-controlled global gate), `actorFlag` (a flag on the **acting actor** — the character who interacted / whose token entered a region), and composites `allOf` / `anyOf` / `not`.
- **Actions** — run when a rule's condition becomes true. Built-in: `playSequence` (fires a Sequencer sequence!), `setSolved`, `setVariable`, `revealElement`, `setElementDisabled`, `notify`, `chat`.
- **Rules** — `condition → actions`, optionally `once`.

Try the demo in the console (plays a Sequencer effect on solve):

```js
const puzzle = CoolFX.puzzles.demo();
await puzzle.interact("lever", { action: "toggle" });
await puzzle.interact("socket", { action: "insert", value: "sun" });
puzzle.getState().solved; // true — shake + red tint play, notification fires
```

The `playSequence` action reuses the exact same step format the Sequencer editor produces, so puzzle feedback and the sequencer share one authoring surface. Element/condition/action registries make the whole thing pluggable per setting.

### Building & playing puzzles

- **Puzzle editor** (GM) — build puzzles by clicking instead of writing JSON: **New puzzle** or the ✎ button in the manager (`CoolFX.puzzles.openEditor()`). Add elements (pick a type, edit its config), write rules with a nested **condition builder** (`ALL/ANY/NOT` + leaf conditions) and an **action builder**. The `playSequence` action has an **Edit FX** button that opens the flow editor and saves the sequence straight back into the puzzle.
- **Puzzle manager** (GM) — from the **Journal sidebar** header buttons (see below), or `CoolFX.puzzles.openManager()`. Lists puzzles; **edit**, **open** a panel, **launch** to all players, **reset**, **delete**, **play the demo**, or **import** from JSON.
- **Puzzle panel** — the interactive surface. Each element renders its state and its available interactions as buttons (toggle a switch, insert a rune, make an offering). Solving fires the rule's actions and shows a **Solved** banner.
- **Scene binding** — open a Note's config and set its **Cool Feature Puzzle** id; **double-click that map note** to open the puzzle panel.
- **Walkable puzzles (Scene Regions)** — draw a **Scene Region**, add a **Cool Feature: Puzzle Trigger** behavior to it, choose the region events (e.g. *token moves in* / *out*), and point it at a puzzle element + interaction action. Now moving a token into/out of the region fires that interaction — pressure plates, room-entry reveals, movement gates. Pair it with a hidden `switch` element + a rule (e.g. `elementState → revealElement`) to unveil or solve parts as players physically explore.
- **Loot points** — in any map **Note**'s config, set a **Loot item (UUID)** (right-click an item → Copy UUID). Double-clicking that note gives a copy of the item to the clicker's character (GM-authoritative). Optionally gate it behind a **global flag** or a **solved puzzle**, and mark it **take once**. A **Puzzle Trigger** region behavior can also point at a loot note's UUID to **auto-pick it up when a token walks over it**. Combine with `itemSequence` + `consumeItems` for "find the key → carry it → offer it at the altar" flows.
- **GM gating** — in the panel a GM sees every element (including hidden/disabled ones, dimmed) with eye/lock buttons to reveal or enable specific parts on the fly. Rules can also gate parts automatically (`revealElement` / `setElementDisabled` actions, or a `check` element that must be passed first).
- **Global gates & actor variables** — the **Puzzle Control Panel** (GM, journal button or `CoolFX.puzzles.openControlPanel()`) holds named **global flags** you can toggle live; rules check them with the `globalFlag` condition and set them with `setGlobalFlag`. **Actor flags** live on the interacting character — set with `setActorFlag`, checked with `actorFlag` — so "this actor picked up the key" gates parts only for them (works from the panel *and* from region triggers, which carry the entering token's actor).
- **Combining puzzles** — a rule's `puzzleSolved` condition lets one puzzle depend on others; solving a dependency re-evaluates the dependent puzzles automatically (bounded cascade), so meta-puzzles ("solve all three seals → the vault opens") just work.
- **Multiplayer** — runtime state is stored in a GM-owned world setting; players' interactions route to the GM (authoritative), state syncs to every open panel, and `playSequence` feedback is **broadcast to all clients** (`CoolFX.broadcast(steps)` / `CoolFX.stop(name)` do this for sequences generally).

```js
CoolFX.puzzles.openManager();            // GM management window
CoolFX.puzzles.openPanel("cffm-demo");   // open a puzzle panel
CoolFX.puzzles.launch("cffm-demo");      // pop it open on every player's screen
```

Multiplayer sync and scene binding are implemented but still need live in-game testing.

## Cutscenes (early)

Living, minimally-animated **visual-novel scenes** — a DOM/CSS overlay (Web Animations API, not PIXI) that sits over the VTT.

- **Background** with **parallax** — one or more layers that drift with the cursor for depth.
- **Characters** — transparent images (or silhouette placeholders) with a lightweight **rig** of nested transform layers, so idle **breathing/sway** loops never collide with **entrances/exits**, **moves**, or **emotes** (`bob` / `shake` / `nod` / `pose`).
- **Timeline** — a cutscene is a list of steps: `background`, `character` (enter/move/exit/emote), `dialogue` (auto-timed), `wait`, `fx` (embed a **Sequencer** sequence!), `sound`, `filter`, `clearChars`, `end`. It's **broadcast to every client** so all players watch the same scene.
- **Per-layer filters (exclusion)** — the `filter` step applies a CSS effect (`grayscale`, `sepia`, `blur`, `dim`, `invert`, or a raw CSS filter string) to just the `background`, just the `characters`, a single character by id, or `all`. So you can **grayscale the background while the characters stay in colour**, with a smooth fade. (On the PIXI game canvas, sequencer screen-FX are container-level — use `target: "environment"` to hit the scene rather than tokens; excluding one arbitrary placeable isn't natively possible.)

```js
CoolFX.cutscene.play(CoolFX.cutscene.demo());   // run the demo
CoolFX.cutscene.play({ id: "intro", steps: [
  { type: "background", layers: [{ image: "worlds/…/sky.webp", depth: 1.4 }, { image: "worlds/…/hills.webp", depth: 0.5 }] },
  { type: "character", id: "hero", action: "enter", from: "left", x: 0.35, image: "worlds/…/hero.webp" },
  { type: "dialogue", speaker: "Hero", text: "It begins." },
  { type: "fx", steps: [{ type: "cinematicBars", params: { duration: 3000 } }] },
  { type: "end" },
] });
```

- **Editor** — a **Cutscene Editor** (film icon in the Token controls, or `CoolFX.cutscene.openEditor()`): add/reorder steps, edit each step's fields, **Preview**, and **Save**. The `fx` step has an **Edit FX** button that opens the **flow editor** so you can build the embedded sequence right there — that's how cutscenes and sequences mix.

_Not built yet:_ GM click-to-advance dialogue, multi-part character rigs (separate head/body for turning/nodding), and a saved-cutscene manager (edit existing via `CoolFX.cutscene.openEditor(id)` for now).

## Script Editor (the text language)

Clicking through six editors is fine for tweaking, but painful for authoring — and impossible for an LLM. So there's a small **language** that compiles to the exact same puzzle/sequence data. Open the **Script Editor** (`</>` icon in the Token controls, or `CoolFX.dsl.openEditor()`).

One uniform rule: **`keyword <name> [key: value, …] [{ block }]`**, plus `key: value` for properties.

```
puzzle demo-vault {
  name: "The Sealed Vault"
  description: "Pull the lever and socket the sun rune."

  switch lever {
    label: "Ancient Lever"
  }

  socket runeSocket {
    label: "Rune Socket"
    accepts: [sun, moon, star]
    correct: sun
  }

  rule solve once {
    when allOf {
      elementState elementId: lever, equals: true
      elementsCorrect elementIds: [runeSocket]
    }
    do {
      playSequence {
        shake intensity: 10, duration: 400
        colorGrade preset: tint, tint: "#aa0000", duration: 1500
      }
      notify message: "The vault grinds open!", type: info
      setSolved
    }
  }
}

sequence spooky {
  filmGrain amount: 0.15, duration: 2000
  warp async amplitude: 8, duration: 2000
  sound src: "sounds/creak.ogg", volume: 0.7
}

cutscene arrival {
  name: "The Arrival"
  character hero enter from: left, x: 0.32
  dialogue speaker: "Hero", text: "So this is where the ritual takes place."
  filter target: background, filter: grayscale, duration: 900
  fx { shake intensity: 10, duration: 400 }
  end
}
```

`puzzle`, `sequence` and `cutscene` blocks all live in the same document. In a cutscene, a character step reads `character <id> <action>` and an `fx { … }` block embeds a full sequence — so puzzles, sequences and cutscenes are all authored (and re-printed) through one text surface.

- **Schema-driven** — element/condition/action/effect names and their options come from the same schemas the visual editors use, so a new element type works in the language automatically, and unknown names/options are reported as errors with line numbers.
- **Round-trips** — `Load puzzle…` prints an existing puzzle back out as script, so you can start from the visual editors and switch.
- **Referencing the world** is the part text can't do alone, so the toolbar handles it: **Image**/**Sound** open Foundry's file picker and insert the path at the cursor, **drag an Actor or Item onto the editor** to insert its UUID, and **Position** lets you click a point on the map to insert its coordinates.
- **Check** validates, **Play sequence** previews the first `sequence` block, **Save** writes the puzzles to the store.
- For scripting/LLM workflows: `CoolFX.dsl.compile(source)` returns `{ puzzles, sequences, issues }`, and `CoolFX.dsl.printPuzzle(def)` goes the other way.

## Architecture

Each feature lives in `src/features/<name>/` and implements the `Feature` interface. A central `FeatureRegistry` (`src/core/`) registers a per-feature enable/disable world setting, drives the Foundry lifecycle (`init` / `ready`), and assembles the public API. Adding a feature = create a folder, implement `Feature`, register it in `src/module.ts`.
