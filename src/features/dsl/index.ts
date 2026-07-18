import { i18nKey } from "../../core/constants";
import type { Feature } from "../../core/feature";
import { controlHub } from "../../core/controls";
import { DslEditor } from "./ui/dsl-editor";
import { parse } from "./parser";
import { buildDocument, type BuildResult } from "./build";
import { printPuzzle, printSequence, printCutscene } from "./print";
import { EXAMPLE_SOURCE } from "./example";

export class DslFeature implements Feature {
  readonly id = "dsl";
  readonly title = i18nKey("features", "dsl", "title");

  private editor: any = null;

  onReady(): void {
    controlHub.register({
      name: "cffm-dsl-editor",
      title: i18nKey("dslEditor", "title"),
      icon: "fa-solid fa-code",
      order: 40,
      visible: game.user?.isGM ?? true,
      onChange: () => void this.openEditor(),
    });
  }

  buildApi(): Record<string, unknown> {
    return {
      dsl: {
        openEditor: (): unknown => this.openEditor(),
        compile: (source: string): BuildResult => {
          const { nodes, issues } = parse(source);
          return buildDocument(nodes, issues);
        },
        printPuzzle,
        printSequence,
        printCutscene,
        example: (): string => EXAMPLE_SOURCE,
      },
    };
  }

  openEditor(): unknown {
    this.editor ??= new DslEditor();
    this.editor.render(true);
    return this.editor;
  }
}

export { parse } from "./parser";
export { buildDocument } from "./build";
export { printPuzzle, printSequence, printCutscene } from "./print";
