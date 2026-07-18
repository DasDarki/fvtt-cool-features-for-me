import type { BackgroundLayer, CharacterOptions, CharacterAction, EnterFrom } from "./model";

interface CharacterRig {
  container: HTMLElement;
  enter: HTMLElement;
  idle: HTMLElement;
  emote: HTMLElement;
  media: HTMLElement;
  echo: HTMLElement | null;
  anims: Animation[];
  x: number;
  y: number;
  scale: number;
}

interface PropRig {
  container: HTMLElement;
  img: HTMLElement;
  anims: Animation[];
  x: number;
  y: number;
  scale: number;
}

export interface PropOptions {
  image?: string;
  x?: number;
  y?: number;
  scale?: number;
  glow?: string;
}

function el(tag: string, className: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

export class CutsceneStage {
  private root: HTMLElement | null = null;
  private bgLayer: HTMLElement | null = null;
  private charLayer: HTMLElement | null = null;
  private dialogueEl: HTMLElement | null = null;
  private readonly chars = new Map<string, CharacterRig>();
  private readonly props = new Map<string, PropRig>();
  private layers: HTMLElement[] = [];
  private transparent = false;
  private veilEl: HTMLElement | null = null;
  private readonly onPointerMove = (event: PointerEvent): void => this.applyParallax(event);

  setTransparent(on: boolean): void {
    this.transparent = on;
    this.root?.classList.toggle("cffm-stage-transparent", on);
  }

  private ensureVeil(): HTMLElement {
    if (!this.veilEl) {
      const veil = el("div", "cool-features-for-me cffm-stage-veil");
      document.body.appendChild(veil);
      this.veilEl = veil;
    }
    return this.veilEl;
  }

  async fadeVeil(color: string, duration: number): Promise<void> {
    const veil = this.ensureVeil();
    veil.style.background = color || "#000000";
    await this.play(
      veil.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: Math.max(0, duration),
        easing: "ease-in-out",
        fill: "both",
      }),
    );
    veil.style.opacity = "1";
  }

  async unfadeVeil(duration: number): Promise<void> {
    const veil = this.veilEl;
    if (!veil) return;
    await this.play(
      veil.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: Math.max(0, duration),
        easing: "ease-in-out",
        fill: "both",
      }),
    );
    veil.remove();
    this.veilEl = null;
  }

  ensure(): void {
    if (this.root) return;
    const root = el("div", "cool-features-for-me cffm-stage");
    if (this.transparent) root.classList.add("cffm-stage-transparent");
    const bg = el("div", "cffm-stage-bg");
    const chars = el("div", "cffm-stage-chars");
    const dialogue = el("div", "cffm-stage-dialogue");
    dialogue.style.display = "none";
    root.append(bg, chars, dialogue);
    document.body.appendChild(root);
    root.addEventListener("pointermove", this.onPointerMove);
    this.root = root;
    this.bgLayer = bg;
    this.charLayer = chars;
    this.dialogueEl = dialogue;
  }

  isOpen(): boolean {
    return this.root != null;
  }

  setBackground(layers: BackgroundLayer[]): void {
    this.ensure();
    if (!this.bgLayer) return;
    this.bgLayer.innerHTML = "";
    this.layers = layers.map((layer) => {
      const node = el("div", "cffm-stage-layer");
      node.dataset.depth = String(layer.depth ?? 1);
      if (layer.image) node.style.backgroundImage = `url("${layer.image}")`;
      this.bgLayer!.appendChild(node);
      return node;
    });
  }

  addCharacter(id: string, options: CharacterOptions): void {
    this.ensure();
    if (!this.charLayer) return;
    this.removeCharacter(id);

    const container = el("div", "cffm-char");
    const enter = el("div", "cffm-char-enter");
    const idle = el("div", "cffm-char-idle");
    const emote = el("div", "cffm-char-emote");

    let media: HTMLElement;
    if (options.image) {
      const img = document.createElement("img");
      img.className = "cffm-char-img";
      img.src = options.image;
      media = img;
    } else {
      media = el("div", "cffm-char-ph");
    }
    if (options.flip) media.style.transform = "scaleX(-1)";

    const scale = options.scale ?? 1;
    media.style.height = `${70 * scale}vh`;

    let echoEl: HTMLElement | null = null;
    if (options.echo && options.image) {
      const echo = document.createElement("img");
      echo.className = "cffm-char-echo";
      echo.src = options.image;
      echo.style.height = `${70 * scale}vh`;
      emote.appendChild(echo);
      echoEl = echo;
      const flip = options.flip ? " scaleX(-1)" : "";
      echo.animate(
        [
          { transform: `translateX(-50%) translate(0, 0) scale(1.02)${flip}`, opacity: 0.3 },
          { transform: `translateX(-50%) translate(7px, -10px) scale(1.06)${flip}`, opacity: 0.5 },
          { transform: `translateX(-50%) translate(-5px, 5px) scale(1.03)${flip}`, opacity: 0.38 },
          { transform: `translateX(-50%) translate(0, 0) scale(1.02)${flip}`, opacity: 0.3 },
        ],
        { duration: 7200, iterations: Infinity, easing: "ease-in-out" },
      );
    }

    emote.appendChild(media);
    idle.appendChild(emote);
    enter.appendChild(idle);
    container.appendChild(enter);

    const x = options.x ?? 0.5;
    const y = options.y ?? 0.94;
    container.style.left = `${x * 100}%`;
    container.style.top = `${y * 100}%`;

    this.charLayer.appendChild(container);

    const rig: CharacterRig = { container, enter, idle, emote, media, echo: echoEl, anims: [], x, y, scale };
    this.chars.set(id, rig);
    this.startIdle(rig, options.idle ?? "breathe");

    if (options.glow) {
      const glow = String(options.glow);
      rig.anims.push(
        media.animate(
          [
            { filter: `drop-shadow(0 0 5px ${glow})` },
            { filter: `drop-shadow(0 0 20px ${glow})` },
            { filter: `drop-shadow(0 0 5px ${glow})` },
          ],
          { duration: 2800, iterations: Infinity, easing: "ease-in-out" },
        ),
      );
    }
  }

  private startIdle(rig: CharacterRig, idle: string): void {
    if (idle === "none") return;
    let anim: Animation;
    if (idle === "sway") {
      anim = rig.idle.animate(
        [{ transform: "rotate(-1.4deg)" }, { transform: "rotate(1.4deg)" }, { transform: "rotate(-1.4deg)" }],
        { duration: 5200, iterations: Infinity, easing: "ease-in-out" },
      );
    } else if (idle === "float") {
      anim = rig.idle.animate(
        [
          { transform: "translate(0, 0) rotate(-0.8deg)" },
          { transform: "translate(6px, -1.5%) rotate(0.8deg)" },
          { transform: "translate(-5px, -0.6%) rotate(-0.4deg)" },
          { transform: "translate(0, 0) rotate(-0.8deg)" },
        ],
        { duration: 6400, iterations: Infinity, easing: "ease-in-out" },
      );
    } else {
      anim = rig.idle.animate(
        [
          { transform: "translateY(0) scaleY(1)" },
          { transform: "translateY(-1.2%) scaleY(1.012)" },
          { transform: "translateY(0) scaleY(1)" },
        ],
        { duration: 3800, iterations: Infinity, easing: "ease-in-out" },
      );
    }
    rig.anims.push(anim);
  }

  async animateCharacter(id: string, action: CharacterAction, options: any = {}): Promise<void> {
    const rig = this.chars.get(id);
    if (!rig) return;
    const duration = Number(options.duration ?? 600);

    if (action === "enter") {
      const [dx, dy] = enterOffset(options.from ?? "fade");
      await this.play(
        rig.enter.animate(
          [
            { opacity: 0, transform: `translate(${dx}px, ${dy}px)` },
            { opacity: 1, transform: "translate(0, 0)" },
          ],
          { duration, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" },
        ),
      );
      return;
    }
    if (action === "exit") {
      const [dx, dy] = enterOffset(options.from ?? "fade");
      await this.play(
        rig.enter.animate(
          [
            { opacity: 1, transform: "translate(0, 0)" },
            { opacity: 0, transform: `translate(${dx}px, ${dy}px)` },
          ],
          { duration, easing: "ease-in", fill: "both" },
        ),
      );
      this.removeCharacter(id);
      return;
    }
    if (action === "move") {
      const x = options.x ?? rig.x;
      const y = options.y ?? rig.y;
      const anims: Array<Promise<void>> = [
        this.play(
          rig.container.animate(
            [
              { left: `${rig.x * 100}%`, top: `${rig.y * 100}%` },
              { left: `${x * 100}%`, top: `${y * 100}%` },
            ],
            { duration, easing: "ease-in-out", fill: "both" },
          ),
        ),
      ];
      const toScale = options.scale != null ? Number(options.scale) : rig.scale;
      if (toScale !== rig.scale) {
        for (const node of [rig.media, rig.echo]) {
          if (!node) continue;
          anims.push(
            this.play(
              node.animate(
                [{ height: `${70 * rig.scale}vh` }, { height: `${70 * toScale}vh` }],
                { duration, easing: "ease-in-out", fill: "both" },
              ),
            ),
          );
        }
      }
      await Promise.all(anims);
      rig.x = x;
      rig.y = y;
      rig.scale = toScale;
      rig.container.style.left = `${x * 100}%`;
      rig.container.style.top = `${y * 100}%`;
      rig.media.style.height = `${70 * toScale}vh`;
      if (rig.echo) rig.echo.style.height = `${70 * toScale}vh`;
      return;
    }
    if (action === "dissolve") {
      rig.anims.forEach((anim) => anim.cancel());
      rig.anims = [];
      await this.play(
        rig.enter.animate(
          [
            { opacity: 1, transform: "translateY(0) scale(1)", filter: "blur(0px)" },
            { opacity: 0, transform: "translateY(-9%) scale(1.07)", filter: "blur(16px)" },
          ],
          { duration: Number(options.duration ?? 1600), easing: "ease-in", fill: "both" },
        ),
      );
      this.removeCharacter(id);
      return;
    }
    if (action === "pose") {
      if (options.image && rig.media instanceof HTMLImageElement) rig.media.src = String(options.image);
      if (options.image && rig.echo instanceof HTMLImageElement) rig.echo.src = String(options.image);
      await this.play(rig.emote.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 250 }));
      return;
    }

    const keyframes =
      action === "shake"
        ? [
            { transform: "translateX(0)" },
            { transform: "translateX(-2.5%)" },
            { transform: "translateX(2.5%)" },
            { transform: "translateX(0)" },
          ]
        : action === "nod"
          ? [{ transform: "rotate(0)" }, { transform: "rotate(5deg)" }, { transform: "rotate(0)" }]
          : [{ transform: "translateY(0)" }, { transform: "translateY(-3.5%)" }, { transform: "translateY(0)" }];
    await this.play(
      rig.emote.animate(keyframes, {
        duration: Number(options.duration ?? 320),
        iterations: Number(options.count ?? 2),
        easing: "ease-in-out",
      }),
    );
  }

  private play(animation: Animation): Promise<void> {
    return animation.finished.then(() => undefined).catch(() => undefined);
  }

  removeCharacter(id: string): void {
    const rig = this.chars.get(id);
    if (!rig) return;
    rig.anims.forEach((anim) => anim.cancel());
    rig.container.remove();
    this.chars.delete(id);
  }

  clearChars(): void {
    for (const id of [...this.chars.keys()]) this.removeCharacter(id);
  }

  showProp(id: string, options: PropOptions = {}): void {
    this.ensure();
    if (!this.charLayer) return;
    this.removeProp(id);

    const container = el("div", "cffm-prop");
    const img = document.createElement("img");
    img.className = "cffm-prop-img";
    if (options.image) img.src = options.image;
    const scale = options.scale ?? 0.12;
    img.style.height = `${scale * 100}vh`;
    container.appendChild(img);

    const x = options.x ?? 0.5;
    const y = options.y ?? 0.5;
    container.style.left = `${x * 100}%`;
    container.style.top = `${y * 100}%`;
    this.charLayer.appendChild(container);

    const rig: PropRig = { container, img, anims: [], x, y, scale };
    this.props.set(id, rig);

    void this.play(
      container.animate(
        [
          { opacity: 0, transform: "translate(-50%, -50%) scale(0.6)" },
          { opacity: 1, transform: "translate(-50%, -50%) scale(1)" },
        ],
        { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" },
      ),
    );

    if (options.glow) {
      const glow = String(options.glow);
      rig.anims.push(
        img.animate(
          [
            { filter: `drop-shadow(0 0 6px ${glow})` },
            { filter: `drop-shadow(0 0 22px ${glow})` },
            { filter: `drop-shadow(0 0 6px ${glow})` },
          ],
          { duration: 2400, iterations: Infinity, easing: "ease-in-out" },
        ),
      );
    }
  }

  async moveProp(
    id: string,
    options: { x?: number; y?: number; scale?: number; duration?: number } = {},
  ): Promise<void> {
    const rig = this.props.get(id);
    if (!rig) return;
    const duration = Number(options.duration ?? 900);
    const x = options.x ?? rig.x;
    const y = options.y ?? rig.y;
    const toScale = options.scale != null ? Number(options.scale) : rig.scale;

    const anims: Array<Promise<void>> = [
      this.play(
        rig.container.animate(
          [
            { left: `${rig.x * 100}%`, top: `${rig.y * 100}%` },
            { left: `${x * 100}%`, top: `${y * 100}%` },
          ],
          { duration, easing: "ease-in-out", fill: "both" },
        ),
      ),
    ];
    if (toScale !== rig.scale) {
      anims.push(
        this.play(
          rig.img.animate(
            [{ height: `${rig.scale * 100}vh` }, { height: `${toScale * 100}vh` }],
            { duration, easing: "ease-in-out", fill: "both" },
          ),
        ),
      );
    }
    await Promise.all(anims);
    rig.x = x;
    rig.y = y;
    rig.scale = toScale;
    rig.container.style.left = `${x * 100}%`;
    rig.container.style.top = `${y * 100}%`;
    rig.img.style.height = `${toScale * 100}vh`;
  }

  async hideProp(id: string, options: { duration?: number } = {}): Promise<void> {
    const rig = this.props.get(id);
    if (!rig) return;
    await this.play(
      rig.container.animate(
        [
          { opacity: 1, transform: "translate(-50%, -50%) scale(1)" },
          { opacity: 0, transform: "translate(-50%, -50%) scale(0.7)" },
        ],
        { duration: Number(options.duration ?? 600), easing: "ease-in", fill: "both" },
      ),
    );
    this.removeProp(id);
  }

  removeProp(id: string): void {
    const rig = this.props.get(id);
    if (!rig) return;
    rig.anims.forEach((anim) => anim.cancel());
    rig.container.remove();
    this.props.delete(id);
  }

  setDialogue(speaker: string | undefined, text: string, portrait?: string): void {
    this.ensure();
    if (!this.dialogueEl) return;
    const portraitHtml = portrait ? `<img class="cffm-stage-portrait" src="${escapeAttr(portrait)}" alt=""/>` : "";
    const speakerHtml = speaker ? `<div class="cffm-stage-speaker">${escapeHtml(speaker)}</div>` : "";
    this.dialogueEl.innerHTML = `${portraitHtml}<div class="cffm-stage-text-wrap">${speakerHtml}<div class="cffm-stage-text">${escapeHtml(text)}</div></div>`;
    this.dialogueEl.style.display = "flex";
  }

  hideDialogue(): void {
    if (this.dialogueEl) this.dialogueEl.style.display = "none";
  }

  setFilter(target: string, filter: string, duration = 600): void {
    const css = resolveFilter(filter);
    for (const node of this.filterTargets(target)) {
      node.style.transition = `filter ${duration}ms ease`;
      node.style.filter = css;
    }
  }

  private filterTargets(target: string): HTMLElement[] {
    if (target === "background") return this.bgLayer ? [this.bgLayer] : [];
    if (target === "characters") return this.charLayer ? [this.charLayer] : [];
    if (target === "all") return this.root ? [this.root] : [];
    const rig = this.chars.get(target);
    return rig ? [rig.container] : [];
  }

  private applyParallax(event: PointerEvent): void {
    const ox = event.clientX / window.innerWidth - 0.5;
    const oy = event.clientY / window.innerHeight - 0.5;
    for (const layer of this.layers) {
      const depth = Number(layer.dataset.depth ?? 1);
      layer.style.transform = `scale(1.08) translate(${-ox * depth * 28}px, ${-oy * depth * 18}px)`;
    }
  }

  destroy(): void {
    for (const rig of this.chars.values()) rig.anims.forEach((anim) => anim.cancel());
    this.chars.clear();
    for (const rig of this.props.values()) rig.anims.forEach((anim) => anim.cancel());
    this.props.clear();
    this.veilEl?.remove();
    this.veilEl = null;
    this.root?.removeEventListener("pointermove", this.onPointerMove);
    this.root?.remove();
    this.root = null;
    this.bgLayer = null;
    this.charLayer = null;
    this.dialogueEl = null;
    this.layers = [];
  }
}

function resolveFilter(name: string): string {
  switch (name) {
    case "none":
    case "":
      return "none";
    case "grayscale":
      return "grayscale(1)";
    case "sepia":
      return "sepia(1)";
    case "blur":
      return "blur(5px)";
    case "dim":
      return "brightness(0.5)";
    case "bright":
      return "brightness(1.4)";
    case "contrast":
      return "contrast(1.4)";
    case "invert":
      return "invert(1)";
    default:
      return name;
  }
}

function enterOffset(from: EnterFrom): [number, number] {
  if (from === "left") return [-70, 0];
  if (from === "right") return [70, 0];
  if (from === "up") return [0, -40];
  return [0, 0];
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/"/g, "&quot;");
}
