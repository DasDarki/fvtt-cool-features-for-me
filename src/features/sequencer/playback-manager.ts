import type { SequencePlayback } from "./playback";

export class PlaybackManager {
  private readonly active = new Set<SequencePlayback>();

  add(playback: SequencePlayback): void {
    this.active.add(playback);
    void playback.finished.finally(() => this.active.delete(playback));
  }

  stop(name: string): number {
    let stopped = 0;
    for (const playback of this.active) {
      if (playback.name === name) {
        playback.stop();
        stopped += 1;
      }
    }
    return stopped;
  }

  stopAll(): void {
    for (const playback of this.active) playback.stop();
  }

  isPlaying(name: string): boolean {
    for (const playback of this.active) {
      if (playback.name === name) return true;
    }
    return false;
  }

  playing(): string[] {
    const names: string[] = [];
    for (const playback of this.active) {
      if (playback.name) names.push(playback.name);
    }
    return names;
  }
}

export const playbackManager = new PlaybackManager();
