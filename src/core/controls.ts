import { log } from "./logger";

export interface ControlTool {
  name: string;
  title: string;
  icon: string;
  onChange: () => void;
  order?: number;
  visible?: boolean;
}

class ControlHub {
  private readonly tools: ControlTool[] = [];
  private installed = false;

  register(tool: ControlTool): void {
    this.tools.push(tool);
  }

  install(): void {
    if (this.installed) return;
    this.installed = true;
    Hooks.on("getSceneControlButtons", (controls: unknown) => this.inject(controls));
    this.refresh();
  }

  refresh(): void {
    try {
      const controls: any = ui?.controls;
      if (typeof controls?.render !== "function") return;
      const opts: Record<string, unknown> = {};
      const active = controls.control?.name ?? controls.activeControl;
      const activeTool = controls.tool?.name ?? controls.activeTool;
      if (active) opts.controls = active;
      if (activeTool) opts.tool = activeTool;
      controls.render(opts);
    } catch (error) {
      log.debug("Could not refresh scene controls", error);
    }
  }

  private findGroup(controls: any): any {
    const names = ["notes", "note", "tokens", "token"];
    if (Array.isArray(controls)) {
      for (const name of names) {
        const group = controls.find((c: any) => c.name === name);
        if (group?.tools) return group;
      }
      return null;
    }
    for (const name of names) {
      const group = controls?.[name];
      if (group?.tools) return group;
    }
    return null;
  }

  private inject(controls: any): void {
    try {
      if (!this.tools.length) return;

      const group = this.findGroup(controls);
      if (!group?.tools) return;

      const base = Array.isArray(group.tools) ? group.tools.length : Object.keys(group.tools).length;

      this.tools
        .filter((tool) => tool.visible ?? true)
        .forEach((tool, index) => {
          const entry = {
            name: tool.name,
            title: tool.title,
            icon: tool.icon,
            order: base + (tool.order ?? index),
            button: true,
            visible: tool.visible ?? true,
            onChange: tool.onChange,
          };
          if (Array.isArray(group.tools)) group.tools.push(entry);
          else group.tools[tool.name] = entry;
        });
    } catch (error) {
      log.debug("Could not inject Cool Features scene controls", error);
    }
  }
}

export const controlHub = new ControlHub();
