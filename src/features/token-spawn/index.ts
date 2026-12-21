import { i18nKey } from "../../core/constants";
import type { Feature } from "../../core/feature";
import { log } from "../../core/logger";
import { socketBus } from "../../core/socket";

const REQUEST_EVENT = "cffm.tokenSpawnRequest";
const RESPONSE_EVENT = "cffm.tokenSpawnResponse";
const RESPONSE_TIMEOUT_MS = 10000;

interface SpawnRequest {
  requestId: string;
  userId: string;
  actorRef: string;
  sceneId: string;
  sourceTokenId: string;
}

interface SpawnResponse {
  requestId: string;
  userId: string;
  tokenId?: string;
  error?: string;
}

type SpawnFunction = (actorRef: string) => Promise<string | null>;

declare global {
  interface Window {
    cffm_createTokenInFrontOfMe?: SpawnFunction;
  }
}

export class TokenSpawnFeature implements Feature {
  readonly id = "tokenSpawn";
  readonly title = i18nKey("features", "tokenSpawn", "title");

  private readonly pending = new Map<string, (response: SpawnResponse) => void>();

  onInit(): void {
    (window as Window).cffm_createTokenInFrontOfMe = (actorRef: string) => this.createInFrontOfMe(actorRef);
  }

  onReady(): void {
    socketBus.on(REQUEST_EVENT, (payload: SpawnRequest) => {
      if (!game.users?.activeGM?.isSelf) return;
      void this.handleRequest(payload);
    });
    socketBus.on(RESPONSE_EVENT, (payload: SpawnResponse) => {
      if (payload?.userId !== game.user?.id) return;
      this.pending.get(payload.requestId)?.(payload);
    });
  }

  buildApi(): Record<string, unknown> {
    return {
      tokens: {
        createInFrontOfMe: (actorRef: string): Promise<string | null> => this.createInFrontOfMe(actorRef),
      },
    };
  }

  async createInFrontOfMe(actorRef: string): Promise<string | null> {
    try {
      if (!actorRef) throw new Error("No actor id given");
      const scene = canvas?.scene;
      if (!scene) throw new Error("No active scene");
      const sourceToken = this.findOwnToken();
      if (!sourceToken) throw new Error("You need to control one of your tokens on this scene");

      const request: SpawnRequest = {
        requestId: foundry.utils.randomID(),
        userId: game.user.id,
        actorRef: String(actorRef),
        sceneId: scene.id,
        sourceTokenId: sourceToken.id,
      };

      const response = game.users?.activeGM?.isSelf
        ? await this.handleRequest(request)
        : await this.sendToGm(request);

      if (response.error) throw new Error(response.error);
      return response.tokenId ?? null;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      ui.notifications?.warn?.(message);
      log.warn("createTokenInFrontOfMe failed", error);
      return null;
    }
  }

  private findOwnToken(): any {
    const controlled = canvas.tokens?.controlled?.find((token: any) => token.document?.isOwner);
    if (controlled) return controlled.document;
    const character = game.user?.character;
    if (!character) return null;
    return canvas.scene.tokens.find((token: any) => token.actorId === character.id && token.isOwner) ?? null;
  }

  private sendToGm(request: SpawnRequest): Promise<SpawnResponse> {
    if (!game.users?.activeGM) {
      return Promise.resolve({ requestId: request.requestId, userId: request.userId, error: "No GM is online" });
    }
    return new Promise((resolve) => {
      const timeout = window.setTimeout(() => {
        this.pending.delete(request.requestId);
        resolve({ requestId: request.requestId, userId: request.userId, error: "The GM did not respond in time" });
      }, RESPONSE_TIMEOUT_MS);
      this.pending.set(request.requestId, (response) => {
        window.clearTimeout(timeout);
        this.pending.delete(request.requestId);
        resolve(response);
      });
      socketBus.emit(REQUEST_EVENT, request);
    });
  }

  private async handleRequest(request: SpawnRequest): Promise<SpawnResponse> {
    const response: SpawnResponse = { requestId: request?.requestId, userId: request?.userId };
    try {
      response.tokenId = await this.spawn(request);
    } catch (error) {
      response.error = error instanceof Error ? error.message : String(error);
    }
    if (request?.userId !== game.user?.id) socketBus.emit(RESPONSE_EVENT, response);
    return response;
  }

  private async spawn(request: SpawnRequest): Promise<string> {
    const user = game.users.get(request.userId);
    if (!user) throw new Error("Unknown user");

    const scene = game.scenes.get(request.sceneId);
    if (!scene) throw new Error("Scene not found");

    const sourceToken = scene.tokens.get(request.sourceTokenId);
    if (!sourceToken?.testUserPermission(user, "OWNER")) throw new Error("You do not own the source token");

    const actor = game.actors.get(request.actorRef) ?? (await fromUuid(request.actorRef).catch(() => null));
    if (!actor || actor.documentName !== "Actor") throw new Error(`Actor "${request.actorRef}" not found`);
    if (!actor.testUserPermission(user, "OWNER")) throw new Error(`You do not own "${actor.name}"`);

    const position = this.positionInFront(scene, sourceToken, actor);
    const tokenDocument = await actor.getTokenDocument(position);
    const [created] = await scene.createEmbeddedDocuments("Token", [tokenDocument.toObject()]);
    if (!created) throw new Error("Token could not be created");
    return created.id;
  }

  private positionInFront(scene: any, sourceToken: any, actor: any): { x: number; y: number } {
    const gridSize = scene.grid.size;
    const sourceWidth = sourceToken.width * gridSize;
    const sourceHeight = sourceToken.height * gridSize;
    const newWidth = (actor.prototypeToken?.width ?? 1) * gridSize;
    const newHeight = (actor.prototypeToken?.height ?? 1) * gridSize;

    const radians = ((sourceToken.rotation ?? 0) * Math.PI) / 180;
    const directionX = -Math.sin(radians);
    const directionY = Math.cos(radians);
    const distance = Math.max(sourceWidth, sourceHeight) / 2 + Math.max(newWidth, newHeight) / 2;

    const centerX = sourceToken.x + sourceWidth / 2 + directionX * distance;
    const centerY = sourceToken.y + sourceHeight / 2 + directionY * distance;
    const topLeft = { x: centerX - newWidth / 2, y: centerY - newHeight / 2 };

    const snapped = scene.grid.getSnappedPoint?.(topLeft, { mode: CONST.GRID_SNAPPING_MODES.TOP_LEFT_CORNER });
    return snapped ?? { x: Math.round(topLeft.x), y: Math.round(topLeft.y) };
  }
}
