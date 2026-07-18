import { MODULE_ID } from "./constants";
import { log } from "./logger";

export type SocketHandler = (payload: any, senderId: string | undefined) => void;

interface SocketMessage {
  type: string;
  payload: unknown;
  senderId: string | undefined;
}

class SocketBus {
  readonly channel = `module.${MODULE_ID}`;
  private readonly handlers = new Map<string, SocketHandler>();
  private started = false;

  on(type: string, handler: SocketHandler): void {
    this.handlers.set(type, handler);
  }

  start(): void {
    if (this.started) return;
    const socket = game?.socket;
    if (!socket?.on) return;
    socket.on(this.channel, (data: SocketMessage) => {
      if (!data?.type) return;
      try {
        this.handlers.get(data.type)?.(data.payload, data.senderId);
      } catch (error) {
        log.error(`Socket handler "${data.type}" failed`, error);
      }
    });
    this.started = true;
  }

  emit(type: string, payload: unknown): void {
    game?.socket?.emit?.(this.channel, { type, payload, senderId: game?.user?.id });
  }
}

export const socketBus = new SocketBus();
