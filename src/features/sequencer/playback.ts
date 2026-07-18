export class SequencePlayback {
  readonly name: string | undefined;
  readonly finished: Promise<void>;
  private readonly controller: AbortController;

  constructor(name: string | undefined, controller: AbortController, finished: Promise<void>) {
    this.name = name;
    this.controller = controller;
    this.finished = finished;
  }

  get signal(): AbortSignal {
    return this.controller.signal;
  }

  get running(): boolean {
    return !this.controller.signal.aborted;
  }

  stop(): void {
    this.controller.abort();
  }
}
