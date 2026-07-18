import { STEP_DEFS, type EditorStep, type StepParams } from "../editor/step-defs";

export interface FlowNode {
  id: string;
  type: string;
  x: number;
  y: number;
  params: StepParams;
  async: boolean;
}

export interface FlowWire {
  from: string;
  to: string;
}

export interface FlowGraph {
  nodes: FlowNode[];
  wires: FlowWire[];
}

let nodeCounter = 0;

export function createFlowNode(type: string, x: number, y: number): FlowNode {
  const params: StepParams = {};
  if (type !== "start" && STEP_DEFS[type]) {
    for (const field of STEP_DEFS[type].fields) params[field.key] = field.default;
  }
  nodeCounter += 1;
  return { id: `flow-node-${nodeCounter}`, type, x, y, params, async: false };
}

export function createFlowGraph(): FlowGraph {
  return { nodes: [createFlowNode("start", 40, 60)], wires: [] };
}

export function compileFlow(graph: FlowGraph): EditorStep[] {
  const start = graph.nodes.find((node) => node.type === "start");
  if (!start) return [];

  const outgoing = new Map<string, string>();
  for (const wire of graph.wires) {
    if (!outgoing.has(wire.from)) outgoing.set(wire.from, wire.to);
  }

  const byId = new Map(graph.nodes.map((node) => [node.id, node] as const));
  const steps: EditorStep[] = [];
  const visited = new Set<string>();

  let currentId = outgoing.get(start.id);
  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    const node = byId.get(currentId);
    if (!node) break;
    if (node.type !== "start") {
      steps.push({ uid: node.id, type: node.type, params: node.params, async: node.async });
    }
    currentId = outgoing.get(currentId);
  }

  return steps;
}
