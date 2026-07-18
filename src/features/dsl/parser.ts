export type Value = string | number | boolean | Value[];

export interface ParseIssue {
  message: string;
  line: number;
}

export interface PropNode {
  kind: "prop";
  key: string;
  value: Value;
  line: number;
}

export interface EntryNode {
  kind: "entry";
  keyword: string;
  parts: string[];
  args: Record<string, Value>;
  block: Node[] | null;
  line: number;
}

export type Node = PropNode | EntryNode;

type TokenType =
  | "ident"
  | "string"
  | "number"
  | "lbrace"
  | "rbrace"
  | "lbracket"
  | "rbracket"
  | "colon"
  | "comma"
  | "newline"
  | "eof";

interface Token {
  type: TokenType;
  value: string;
  line: number;
}

const PUNCT: Record<string, TokenType> = {
  "{": "lbrace",
  "}": "rbrace",
  "[": "lbracket",
  "]": "rbracket",
  ":": "colon",
  ",": "comma",
};

export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let line = 1;
  let bracketDepth = 0;

  const push = (type: TokenType, value: string): void => {
    tokens.push({ type, value, line });
  };

  while (i < source.length) {
    const c = source[i];

    if (c === "\n") {
      line += 1;
      i += 1;
      if (bracketDepth === 0 && tokens.length && tokens[tokens.length - 1].type !== "newline") {
        tokens.push({ type: "newline", value: "\n", line });
      }
      continue;
    }
    if (c === " " || c === "\t" || c === "\r") {
      i += 1;
      continue;
    }
    if (c === "/" && source[i + 1] === "/") {
      while (i < source.length && source[i] !== "\n") i += 1;
      continue;
    }
    if (c === "#") {
      while (i < source.length && source[i] !== "\n") i += 1;
      continue;
    }
    if (PUNCT[c]) {
      if (c === "[") bracketDepth += 1;
      if (c === "]") bracketDepth = Math.max(0, bracketDepth - 1);
      push(PUNCT[c], c);
      i += 1;
      continue;
    }
    if (c === '"' || c === "'") {
      const quote = c;
      let text = "";
      i += 1;
      while (i < source.length && source[i] !== quote) {
        if (source[i] === "\\" && i + 1 < source.length) {
          i += 1;
          text += source[i];
        } else {
          text += source[i];
        }
        i += 1;
      }
      i += 1;
      push("string", text);
      continue;
    }
    if (/[0-9]/.test(c) || (c === "-" && /[0-9.]/.test(source[i + 1] ?? ""))) {
      let text = "";
      while (i < source.length && /[0-9.\-]/.test(source[i])) {
        text += source[i];
        i += 1;
      }
      push("number", text);
      continue;
    }
    if (/[A-Za-z_@]/.test(c)) {
      let text = "";
      while (i < source.length && /[A-Za-z0-9_@.\-/]/.test(source[i])) {
        text += source[i];
        i += 1;
      }
      push("ident", text);
      continue;
    }
    i += 1;
  }

  tokens.push({ type: "eof", value: "", line });
  return tokens;
}

class Parser {
  private pos = 0;
  readonly issues: ParseIssue[] = [];

  constructor(private readonly tokens: Token[]) {}

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
  }

  private next(): Token {
    const token = this.peek();
    if (this.pos < this.tokens.length - 1) this.pos += 1;
    return token;
  }

  private skipNewlines(): void {
    while (this.peek().type === "newline") this.next();
  }

  private issue(message: string, line: number): void {
    this.issues.push({ message, line });
  }

  parseDocument(): Node[] {
    const nodes = this.parseNodes(false);
    return nodes;
  }

  private parseNodes(inBlock: boolean): Node[] {
    const nodes: Node[] = [];
    for (;;) {
      this.skipNewlines();
      const token = this.peek();
      if (token.type === "eof") break;
      if (token.type === "rbrace") {
        if (inBlock) break;
        this.issue("Unexpected '}'", token.line);
        this.next();
        continue;
      }
      if (token.type !== "ident") {
        this.issue(`Unexpected "${token.value || token.type}"`, token.line);
        this.next();
        continue;
      }
      const node = this.parseNode();
      if (node) nodes.push(node);
    }
    return nodes;
  }

  private parseNode(): Node | null {
    const first = this.next();
    const line = first.line;

    if (this.peek().type === "colon") {
      this.next();
      const value = this.parseValue();
      this.expectEnd();
      return { kind: "prop", key: first.value, value, line };
    }

    const parts: string[] = [];
    while (this.peek().type === "ident" && this.peek(1).type !== "colon") {
      parts.push(this.next().value);
    }

    const args: Record<string, Value> = {};
    while (this.peek().type === "ident" && this.peek(1).type === "colon") {
      const key = this.next().value;
      this.next();
      args[key] = this.parseValue();
      if (this.peek().type === "comma") this.next();
    }

    let block: Node[] | null = null;
    if (this.peek().type === "lbrace") {
      this.next();
      block = this.parseNodes(true);
      if (this.peek().type === "rbrace") this.next();
      else this.issue("Missing '}'", this.peek().line);
    } else {
      this.expectEnd();
    }

    return { kind: "entry", keyword: first.value, parts, args, block, line };
  }

  private expectEnd(): void {
    const token = this.peek();
    if (token.type === "newline" || token.type === "eof" || token.type === "rbrace") return;
    this.issue(`Unexpected "${token.value || token.type}" — expected end of line`, token.line);
    while (
      this.peek().type !== "newline" &&
      this.peek().type !== "eof" &&
      this.peek().type !== "rbrace"
    ) {
      this.next();
    }
  }

  private parseValue(): Value {
    const token = this.peek();
    if (token.type === "string") return this.next().value;
    if (token.type === "number") return Number(this.next().value);
    if (token.type === "lbracket") {
      this.next();
      const list: Value[] = [];
      for (;;) {
        if (this.peek().type === "rbracket") {
          this.next();
          break;
        }
        if (this.peek().type === "eof") {
          this.issue("Missing ']'", token.line);
          break;
        }
        if (this.peek().type === "comma" || this.peek().type === "newline") {
          this.next();
          continue;
        }
        list.push(this.parseValue());
      }
      return list;
    }
    if (token.type === "ident") {
      const text = this.next().value;
      if (text === "true") return true;
      if (text === "false") return false;
      return text;
    }
    this.issue(`Expected a value but found "${token.value || token.type}"`, token.line);
    this.next();
    return "";
  }
}

export function parse(source: string): { nodes: Node[]; issues: ParseIssue[] } {
  const parser = new Parser(tokenize(source));
  const nodes = parser.parseDocument();
  return { nodes, issues: parser.issues };
}
