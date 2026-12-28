import type { PythonCase, PythonResult } from "./python-runner";

// ---------------------------------------------------------------------------
// Sandboxed, zero-dependency, 100% offline Python interpreter for Snowball
// Studio's End-to-End RL track. Supports standard Python 3 constructs plus
// shims for math, json, re, copy, typing, statistics, collections, and
// Pydantic v2 (BaseModel, Field, ConfigDict, ValidationError, field_validator).
// ---------------------------------------------------------------------------

type TokKind =
  | "NUMBER"
  | "STRING"
  | "FSTRING"
  | "IDENT"
  | "OP"
  | "NEWLINE"
  | "INDENT"
  | "DEDENT"
  | "EOF";

interface Token {
  kind: TokKind;
  value: string;
  line: number;
}

const KEYWORDS = new Set([
  "def",
  "class",
  "return",
  "if",
  "elif",
  "else",
  "for",
  "in",
  "not",
  "and",
  "or",
  "is",
  "while",
  "break",
  "continue",
  "pass",
  "raise",
  "try",
  "except",
  "finally",
  "as",
  "import",
  "from",
  "assert",
  "lambda",
  "True",
  "False",
  "None",
  "with",
]);

const TWO_CHAR_OPS = new Set([
  "==",
  "!=",
  "<=",
  ">=",
  "//",
  "**",
  "->",
  "+=",
  "-=",
  "*=",
  "/=",
  "|=",
  "&=",
]);

class PyError extends Error {
  readonly pyType: string;
  constructor(pyType: string, message: string) {
    super(`${pyType}: ${message}`);
    this.pyType = pyType;
  }
}

function unescapeString(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "\\" && i + 1 < raw.length) {
      const next = raw[++i];
      switch (next) {
        case "n":
          out += "\n";
          break;
        case "t":
          out += "\t";
          break;
        case "r":
          out += "\r";
          break;
        case "\\":
          out += "\\";
          break;
        case "'":
          out += "'";
          break;
        case '"':
          out += '"';
          break;
        default:
          out += "\\" + next;
      }
    } else {
      out += ch;
    }
  }
  return out;
}

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  const src = source.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  let i = 0;
  let line = 1;
  let parenDepth = 0;
  const indents: number[] = [0];
  let atLineStart = true;

  while (i < src.length) {
    if (atLineStart) {
      let spaces = 0;
      let j = i;
      while (j < src.length && (src[j] === " " || src[j] === "\t")) {
        spaces += src[j] === "\t" ? 4 : 1;
        j++;
      }
      if (j >= src.length) {
        i = j;
        break;
      }
      if (src[j] === "\n") {
        i = j + 1;
        line++;
        continue;
      }
      if (src[j] === "#") {
        while (j < src.length && src[j] !== "\n") j++;
        i = j;
        if (i < src.length && src[i] === "\n") {
          i++;
          line++;
        }
        continue;
      }
      i = j;
      atLineStart = false;
      if (parenDepth === 0) {
        const current = indents[indents.length - 1];
        if (spaces > current) {
          indents.push(spaces);
          tokens.push({ kind: "INDENT", value: "", line });
        } else if (spaces < current) {
          while (indents.length > 1 && indents[indents.length - 1] > spaces) {
            indents.pop();
            tokens.push({ kind: "DEDENT", value: "", line });
          }
          if (indents[indents.length - 1] !== spaces) {
            throw new PyError("IndentationError", `unindent does not match on line ${line}`);
          }
        }
      }
      continue;
    }

    const ch = src[i];
    if (ch === " " || ch === "\t") {
      i++;
      continue;
    }
    if (ch === "\\" && src[i + 1] === "\n") {
      i += 2;
      line++;
      continue;
    }
    if (ch === "#") {
      while (i < src.length && src[i] !== "\n") i++;
      continue;
    }
    if (ch === "\n") {
      i++;
      line++;
      if (parenDepth === 0) {
        if (tokens.length > 0 && tokens[tokens.length - 1].kind !== "NEWLINE") {
          tokens.push({ kind: "NEWLINE", value: "\n", line });
        }
        atLineStart = true;
      }
      continue;
    }

    // String prefixes: r, f, rf, fr, b
    const prefixMatch = /^([rRfFbB]{1,2})(["'])/.exec(src.slice(i, i + 4));
    if (prefixMatch || ch === '"' || ch === "'") {
      const prefix = prefixMatch ? prefixMatch[1].toLowerCase() : "";
      if (prefixMatch) i += prefix.length;
      const quote = src[i];
      const triple = src.slice(i, i + 3) === quote.repeat(3);
      const delim = triple ? quote.repeat(3) : quote;
      i += delim.length;
      const startLine = line;
      let raw = "";
      let closed = false;
      while (i < src.length) {
        if (src.slice(i, i + delim.length) === delim) {
          i += delim.length;
          closed = true;
          break;
        }
        if (src[i] === "\\" && !prefix.includes("r") && i + 1 < src.length) {
          raw += src[i] + src[i + 1];
          if (src[i + 1] === "\n") line++;
          i += 2;
          continue;
        }
        if (src[i] === "\n") {
          if (!triple) throw new PyError("SyntaxError", `unterminated string literal on line ${startLine}`);
          line++;
        }
        raw += src[i++];
      }
      if (!closed) {
        throw new PyError("SyntaxError", `unterminated string literal on line ${startLine}`);
      }
      const isF = prefix.includes("f");
      const value = prefix.includes("r") || isF ? raw : unescapeString(raw);
      tokens.push({ kind: isF ? "FSTRING" : "STRING", value, line: startLine });
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      const numMatch = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(src.slice(i));
      if (numMatch) {
        tokens.push({ kind: "NUMBER", value: numMatch[0], line });
        i += numMatch[0].length;
        continue;
      }
    }

    // Identifiers / keywords
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
      const word = src.slice(i, j);
      tokens.push({ kind: "IDENT", value: word, line });
      i = j;
      continue;
    }

    // Operators & punctuation
    if (ch === "(" || ch === "[" || ch === "{") parenDepth++;
    if (ch === ")" || ch === "]" || ch === "}") parenDepth = Math.max(0, parenDepth - 1);

    const two = src.slice(i, i + 2);
    if (TWO_CHAR_OPS.has(two)) {
      tokens.push({ kind: "OP", value: two, line });
      i += 2;
      continue;
    }
    tokens.push({ kind: "OP", value: ch, line });
    i++;
  }

  if (tokens.length > 0 && tokens[tokens.length - 1].kind !== "NEWLINE") {
    tokens.push({ kind: "NEWLINE", value: "\n", line });
  }
  while (indents.length > 1) {
    indents.pop();
    tokens.push({ kind: "DEDENT", value: "", line });
  }
  tokens.push({ kind: "EOF", value: "", line });
  return tokens;
}

// ---------------------------------------------------------------------------
// AST
// ---------------------------------------------------------------------------

type Target =
  | { kind: "name"; name: string }
  | { kind: "attr"; obj: Expr; attr: string }
  | { kind: "index"; obj: Expr; index: Expr }
  | { kind: "tuple"; items: Target[] };

interface ParamDef {
  name: string;
  defaultVal?: Expr;
  vararg?: boolean;
  kwarg?: boolean;
}

interface CompClause {
  target: Target;
  iter: Expr;
  ifs: Expr[];
}

type Expr =
  | { kind: "num"; value: number; isFloat: boolean }
  | { kind: "str"; value: string }
  | { kind: "fstr"; raw: string }
  | { kind: "bool"; value: boolean }
  | { kind: "none" }
  | { kind: "name"; name: string }
  | { kind: "unary"; op: string; expr: Expr }
  | { kind: "binary"; op: string; left: Expr; right: Expr }
  | { kind: "boolop"; op: "and" | "or"; values: Expr[] }
  | { kind: "compare"; left: Expr; ops: string[]; comparators: Expr[] }
  | { kind: "ifexpr"; cond: Expr; body: Expr; orelse: Expr }
  | { kind: "list"; items: Expr[] }
  | { kind: "tuple"; items: Expr[] }
  | { kind: "set"; items: Expr[] }
  | { kind: "dict"; entries: { key: Expr | null; value: Expr }[] }
  | { kind: "listcomp"; elt: Expr; clauses: CompClause[] }
  | { kind: "setcomp"; elt: Expr; clauses: CompClause[] }
  | { kind: "dictcomp"; key: Expr; value: Expr; clauses: CompClause[] }
  | { kind: "attr"; obj: Expr; attr: string }
  | { kind: "index"; obj: Expr; index: Expr }
  | { kind: "slice"; obj: Expr; start?: Expr; stop?: Expr; step?: Expr }
  | {
      kind: "call";
      callee: Expr;
      args: { value: Expr; star?: boolean }[];
      kwargs: { name?: string; value: Expr; doubleStar?: boolean }[];
    }
  | { kind: "lambda"; params: ParamDef[]; body: Expr };

type Stmt =
  | { kind: "expr"; expr: Expr }
  | { kind: "assign"; targets: Target[]; value: Expr; annotation?: Expr }
  | { kind: "ann"; target: Target; annotation: Expr; value?: Expr }
  | { kind: "augassign"; target: Target; op: string; value: Expr }
  | { kind: "return"; value?: Expr }
  | { kind: "if"; branches: { cond: Expr; body: Stmt[] }[]; orelse: Stmt[] }
  | { kind: "for"; target: Target; iter: Expr; body: Stmt[]; orelse: Stmt[] }
  | { kind: "while"; cond: Expr; body: Stmt[] }
  | { kind: "break" }
  | { kind: "continue" }
  | { kind: "pass" }
  | { kind: "assert"; test: Expr; msg?: Expr }
  | { kind: "raise"; expr?: Expr }
  | { kind: "import"; names: { name: string; alias?: string }[] }
  | { kind: "fromimport"; module: string; names: { name: string; alias?: string }[] }
  | {
      kind: "def";
      name: string;
      params: ParamDef[];
      body: Stmt[];
      decorators: Expr[];
    }
  | { kind: "class"; name: string; bases: Expr[]; body: Stmt[]; decorators: Expr[] }
  | {
      kind: "try";
      body: Stmt[];
      handlers: { excType?: Expr; name?: string; body: Stmt[] }[];
      finallyBody: Stmt[];
    }
  | { kind: "with"; expr: Expr; asName?: string; body: Stmt[] };

class Parser {
  private pos = 0;
  constructor(private readonly tokens: Token[]) {}

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
  }
  private next(): Token {
    return this.tokens[this.pos++];
  }
  private match(kind: TokKind, value?: string): boolean {
    const t = this.peek();
    if (t.kind === kind && (value === undefined || t.value === value)) {
      this.pos++;
      return true;
    }
    return false;
  }
  private expect(kind: TokKind, value?: string): Token {
    const t = this.peek();
    if (t.kind !== kind || (value !== undefined && t.value !== value)) {
      throw new PyError(
        "SyntaxError",
        `expected ${value ?? kind} but got '${t.value || t.kind}' on line ${t.line}`,
      );
    }
    this.pos++;
    return t;
  }

  parseModule(): Stmt[] {
    const stmts: Stmt[] = [];
    while (this.peek().kind !== "EOF") {
      if (this.match("NEWLINE")) continue;
      stmts.push(...this.parseStmt());
    }
    return stmts;
  }

  private parseSuite(): Stmt[] {
    if (this.match("NEWLINE")) {
      this.expect("INDENT");
      const stmts: Stmt[] = [];
      while (this.peek().kind !== "DEDENT" && this.peek().kind !== "EOF") {
        if (this.match("NEWLINE")) continue;
        stmts.push(...this.parseStmt());
      }
      this.expect("DEDENT");
      return stmts;
    }
    const single = this.parseSimpleLine();
    return single;
  }

  private parseStmt(): Stmt[] {
    const t = this.peek();
    if (t.kind === "OP" && t.value === "@") {
      const decorators: Expr[] = [];
      while (this.match("OP", "@")) {
        decorators.push(this.parseExpr());
        this.expect("NEWLINE");
      }
      if (this.peek().kind === "IDENT" && this.peek().value === "def") {
        return [this.parseDef(decorators)];
      }
      if (this.peek().kind === "IDENT" && this.peek().value === "class") {
        return [this.parseClass(decorators)];
      }
      throw new PyError("SyntaxError", `decorator must precede def or class on line ${t.line}`);
    }
    if (t.kind === "IDENT") {
      if (t.value === "def") return [this.parseDef([])];
      if (t.value === "class") return [this.parseClass([])];
      if (t.value === "if") return [this.parseIf()];
      if (t.value === "for") return [this.parseFor()];
      if (t.value === "while") return [this.parseWhile()];
      if (t.value === "try") return [this.parseTry()];
      if (t.value === "with") return [this.parseWith()];
    }
    return this.parseSimpleLine();
  }

  private parseSimpleLine(): Stmt[] {
    const stmts: Stmt[] = [this.parseSimpleStmt()];
    while (this.match("OP", ";")) {
      if (this.peek().kind === "NEWLINE" || this.peek().kind === "EOF") break;
      stmts.push(this.parseSimpleStmt());
    }
    if (this.peek().kind !== "EOF") this.expect("NEWLINE");
    return stmts;
  }

  private parseSimpleStmt(): Stmt {
    const t = this.peek();
    if (t.kind === "IDENT") {
      if (t.value === "pass") {
        this.next();
        return { kind: "pass" };
      }
      if (t.value === "break") {
        this.next();
        return { kind: "break" };
      }
      if (t.value === "continue") {
        this.next();
        return { kind: "continue" };
      }
      if (t.value === "return") {
        this.next();
        if (
          this.peek().kind === "NEWLINE" ||
          this.peek().kind === "EOF" ||
          (this.peek().kind === "OP" && this.peek().value === ";")
        ) {
          return { kind: "return" };
        }
        return { kind: "return", value: this.parseTupleOrExpr() };
      }
      if (t.value === "assert") {
        this.next();
        const test = this.parseExpr();
        const msg = this.match("OP", ",") ? this.parseExpr() : undefined;
        return { kind: "assert", test, msg };
      }
      if (t.value === "raise") {
        this.next();
        if (
          this.peek().kind === "NEWLINE" ||
          this.peek().kind === "EOF" ||
          (this.peek().kind === "OP" && this.peek().value === ";")
        ) {
          return { kind: "raise" };
        }
        const expr = this.parseExpr();
        if (this.peek().kind === "IDENT" && this.peek().value === "from") {
          this.next();
          this.parseExpr();
        }
        return { kind: "raise", expr };
      }
      if (t.value === "import") {
        this.next();
        const names: { name: string; alias?: string }[] = [];
        do {
          let name = this.expect("IDENT").value;
          while (this.match("OP", ".")) name += "." + this.expect("IDENT").value;
          const alias =
            this.peek().kind === "IDENT" && this.peek().value === "as"
              ? (this.next(), this.expect("IDENT").value)
              : undefined;
          names.push({ name, alias });
        } while (this.match("OP", ","));
        return { kind: "import", names };
      }
      if (t.value === "from") {
        this.next();
        let mod = this.expect("IDENT").value;
        while (this.match("OP", ".")) mod += "." + this.expect("IDENT").value;
        this.expect("IDENT", "import");
        const hasParen = this.match("OP", "(");
        const names: { name: string; alias?: string }[] = [];
        do {
          if (hasParen && this.peek().kind === "OP" && this.peek().value === ")") break;
          const name = this.match("OP", "*") ? "*" : this.expect("IDENT").value;
          const alias =
            this.peek().kind === "IDENT" && this.peek().value === "as"
              ? (this.next(), this.expect("IDENT").value)
              : undefined;
          names.push({ name, alias });
        } while (this.match("OP", ","));
        if (hasParen) this.expect("OP", ")");
        return { kind: "fromimport", module: mod, names };
      }
    }

    const first = this.parseTupleOrExpr();

    // Annotated assignment: x: Type = value  or  x: Type
    if (this.match("OP", ":")) {
      const annotation = this.parseExpr();
      const value = this.match("OP", "=") ? this.parseTupleOrExpr() : undefined;
      return { kind: "ann", target: this.exprToTarget(first), annotation, value };
    }

    // Augmented assignment
    const augOps = ["+=", "-=", "*=", "/=", "|=", "&="];
    if (this.peek().kind === "OP" && augOps.includes(this.peek().value)) {
      const op = this.next().value;
      const value = this.parseTupleOrExpr();
      return { kind: "augassign", target: this.exprToTarget(first), op, value };
    }

    // Normal or chained assignment
    if (this.match("OP", "=")) {
      const exprs: Expr[] = [first, this.parseTupleOrExpr()];
      while (this.match("OP", "=")) {
        exprs.push(this.parseTupleOrExpr());
      }
      const value = exprs.pop()!;
      const targets = exprs.map((e) => this.exprToTarget(e));
      return { kind: "assign", targets, value };
    }

    return { kind: "expr", expr: first };
  }

  private exprToTarget(expr: Expr): Target {
    if (expr.kind === "name") return { kind: "name", name: expr.name };
    if (expr.kind === "attr") return { kind: "attr", obj: expr.obj, attr: expr.attr };
    if (expr.kind === "index") return { kind: "index", obj: expr.obj, index: expr.index };
    if (expr.kind === "tuple" || expr.kind === "list") {
      return { kind: "tuple", items: expr.items.map((e) => this.exprToTarget(e)) };
    }
    throw new PyError("SyntaxError", "cannot assign to expression");
  }

  private parseDef(decorators: Expr[]): Stmt {
    this.expect("IDENT", "def");
    const name = this.expect("IDENT").value;
    this.expect("OP", "(");
    const params = this.parseParams(")");
    this.expect("OP", ")");
    if (this.match("OP", "->")) {
      this.parseExpr(); // ignore return type annotation
    }
    this.expect("OP", ":");
    const body = this.parseSuite();
    return { kind: "def", name, params, body, decorators };
  }

  private parseParams(endTok: string): ParamDef[] {
    const params: ParamDef[] = [];
    while (!(this.peek().kind === "OP" && this.peek().value === endTok)) {
      let vararg = false;
      let kwarg = false;
      if (this.match("OP", "**")) kwarg = true;
      else if (this.match("OP", "*")) vararg = true;
      if (this.peek().kind === "OP" && this.peek().value === ",") {
        this.next();
        continue;
      }
      if (this.peek().kind === "OP" && this.peek().value === "/") {
        this.next();
        this.match("OP", ",");
        continue;
      }
      const name = this.expect("IDENT").value;
      if (this.match("OP", ":")) {
        this.parseExpr(); // ignore parameter type annotation
      }
      const defaultVal = this.match("OP", "=") ? this.parseExpr() : undefined;
      params.push({ name, defaultVal, vararg, kwarg });
      if (!this.match("OP", ",")) break;
    }
    return params;
  }

  private parseClass(decorators: Expr[]): Stmt {
    this.expect("IDENT", "class");
    const name = this.expect("IDENT").value;
    const bases: Expr[] = [];
    if (this.match("OP", "(")) {
      while (!(this.peek().kind === "OP" && this.peek().value === ")")) {
        bases.push(this.parseExpr());
        if (!this.match("OP", ",")) break;
      }
      this.expect("OP", ")");
    }
    this.expect("OP", ":");
    const body = this.parseSuite();
    return { kind: "class", name, bases, body, decorators };
  }

  private parseIf(): Stmt {
    this.expect("IDENT", "if");
    const cond = this.parseExpr();
    this.expect("OP", ":");
    const branches = [{ cond, body: this.parseSuite() }];
    while (this.peek().kind === "IDENT" && this.peek().value === "elif") {
      this.next();
      const c = this.parseExpr();
      this.expect("OP", ":");
      branches.push({ cond: c, body: this.parseSuite() });
    }
    let orelse: Stmt[] = [];
    if (this.peek().kind === "IDENT" && this.peek().value === "else") {
      this.next();
      this.expect("OP", ":");
      orelse = this.parseSuite();
    }
    return { kind: "if", branches, orelse };
  }

  private parseFor(): Stmt {
    this.expect("IDENT", "for");
    const target = this.parseTargetList();
    this.expect("IDENT", "in");
    const iter = this.parseTupleOrExpr();
    this.expect("OP", ":");
    const body = this.parseSuite();
    let orelse: Stmt[] = [];
    if (this.peek().kind === "IDENT" && this.peek().value === "else") {
      this.next();
      this.expect("OP", ":");
      orelse = this.parseSuite();
    }
    return { kind: "for", target, iter, body, orelse };
  }

  private parseTargetList(): Target {
    const items: Target[] = [this.parseTargetAtom()];
    while (this.match("OP", ",")) {
      if (this.peek().kind === "IDENT" && this.peek().value === "in") break;
      items.push(this.parseTargetAtom());
    }
    return items.length === 1 ? items[0] : { kind: "tuple", items };
  }

  private parseTargetAtom(): Target {
    if (this.match("OP", "(")) {
      const inner = this.parseTargetList();
      this.expect("OP", ")");
      return inner;
    }
    return { kind: "name", name: this.expect("IDENT").value };
  }

  private parseWhile(): Stmt {
    this.expect("IDENT", "while");
    const cond = this.parseExpr();
    this.expect("OP", ":");
    const body = this.parseSuite();
    return { kind: "while", cond, body };
  }

  private parseTry(): Stmt {
    this.expect("IDENT", "try");
    this.expect("OP", ":");
    const body = this.parseSuite();
    const handlers: { excType?: Expr; name?: string; body: Stmt[] }[] = [];
    while (this.peek().kind === "IDENT" && this.peek().value === "except") {
      this.next();
      let excType: Expr | undefined;
      let name: string | undefined;
      if (!(this.peek().kind === "OP" && this.peek().value === ":")) {
        excType = this.parseExpr();
        if (this.peek().kind === "IDENT" && this.peek().value === "as") {
          this.next();
          name = this.expect("IDENT").value;
        }
      }
      this.expect("OP", ":");
      handlers.push({ excType, name, body: this.parseSuite() });
    }
    let finallyBody: Stmt[] = [];
    if (this.peek().kind === "IDENT" && this.peek().value === "finally") {
      this.next();
      this.expect("OP", ":");
      finallyBody = this.parseSuite();
    }
    return { kind: "try", body, handlers, finallyBody };
  }

  private parseWith(): Stmt {
    this.expect("IDENT", "with");
    const expr = this.parseExpr();
    let asName: string | undefined;
    if (this.peek().kind === "IDENT" && this.peek().value === "as") {
      this.next();
      asName = this.expect("IDENT").value;
    }
    this.expect("OP", ":");
    const body = this.parseSuite();
    return { kind: "with", expr, asName, body };
  }

  private parseTupleOrExpr(): Expr {
    const first = this.parseExpr();
    if (!this.match("OP", ",")) return first;
    const items = [first];
    while (
      this.peek().kind !== "NEWLINE" &&
      this.peek().kind !== "EOF" &&
      !(this.peek().kind === "OP" && [":", "=", ")", "]", "}", ";"].includes(this.peek().value))
    ) {
      items.push(this.parseExpr());
      if (!this.match("OP", ",")) break;
    }
    return { kind: "tuple", items };
  }

  parseExpr(): Expr {
    if (this.peek().kind === "IDENT" && this.peek().value === "lambda") {
      this.next();
      const params: ParamDef[] = [];
      if (!(this.peek().kind === "OP" && this.peek().value === ":")) {
        while (true) {
          const name = this.expect("IDENT").value;
          const defaultVal = this.match("OP", "=") ? this.parseExpr() : undefined;
          params.push({ name, defaultVal });
          if (!this.match("OP", ",")) break;
        }
      }
      this.expect("OP", ":");
      return { kind: "lambda", params, body: this.parseExpr() };
    }
    const body = this.parseOr();
    if (this.peek().kind === "IDENT" && this.peek().value === "if") {
      this.next();
      const cond = this.parseOr();
      this.expect("IDENT", "else");
      const orelse = this.parseExpr();
      return { kind: "ifexpr", cond, body, orelse };
    }
    return body;
  }

  private parseOr(): Expr {
    const values = [this.parseAnd()];
    while (this.peek().kind === "IDENT" && this.peek().value === "or") {
      this.next();
      values.push(this.parseAnd());
    }
    return values.length === 1 ? values[0] : { kind: "boolop", op: "or", values };
  }

  private parseAnd(): Expr {
    const values = [this.parseNot()];
    while (this.peek().kind === "IDENT" && this.peek().value === "and") {
      this.next();
      values.push(this.parseNot());
    }
    return values.length === 1 ? values[0] : { kind: "boolop", op: "and", values };
  }

  private parseNot(): Expr {
    if (this.peek().kind === "IDENT" && this.peek().value === "not") {
      this.next();
      return { kind: "unary", op: "not", expr: this.parseNot() };
    }
    return this.parseCompare();
  }

  private parseCompare(): Expr {
    const left = this.parseBitOr();
    const ops: string[] = [];
    const comparators: Expr[] = [];
    while (true) {
      const t = this.peek();
      if (t.kind === "OP" && ["==", "!=", "<", "<=", ">", ">="].includes(t.value)) {
        ops.push(this.next().value);
        comparators.push(this.parseBitOr());
      } else if (t.kind === "IDENT" && t.value === "in") {
        this.next();
        ops.push("in");
        comparators.push(this.parseBitOr());
      } else if (
        t.kind === "IDENT" &&
        t.value === "not" &&
        this.peek(1).kind === "IDENT" &&
        this.peek(1).value === "in"
      ) {
        this.next();
        this.next();
        ops.push("not in");
        comparators.push(this.parseBitOr());
      } else if (t.kind === "IDENT" && t.value === "is") {
        this.next();
        if (this.peek().kind === "IDENT" && this.peek().value === "not") {
          this.next();
          ops.push("is not");
        } else {
          ops.push("is");
        }
        comparators.push(this.parseBitOr());
      } else {
        break;
      }
    }
    return ops.length === 0 ? left : { kind: "compare", left, ops, comparators };
  }

  private parseBitOr(): Expr {
    let left = this.parseBitXor();
    while (this.match("OP", "|")) {
      left = { kind: "binary", op: "|", left, right: this.parseBitXor() };
    }
    return left;
  }

  private parseBitXor(): Expr {
    let left = this.parseBitAnd();
    while (this.match("OP", "^")) {
      left = { kind: "binary", op: "^", left, right: this.parseBitAnd() };
    }
    return left;
  }

  private parseBitAnd(): Expr {
    let left = this.parseAdd();
    while (this.match("OP", "&")) {
      left = { kind: "binary", op: "&", left, right: this.parseAdd() };
    }
    return left;
  }

  private parseAdd(): Expr {
    let left = this.parseMul();
    while (this.peek().kind === "OP" && (this.peek().value === "+" || this.peek().value === "-")) {
      const op = this.next().value;
      left = { kind: "binary", op, left, right: this.parseMul() };
    }
    return left;
  }

  private parseMul(): Expr {
    let left = this.parseUnary();
    while (
      this.peek().kind === "OP" &&
      ["*", "/", "//", "%"].includes(this.peek().value)
    ) {
      const op = this.next().value;
      left = { kind: "binary", op, left, right: this.parseUnary() };
    }
    return left;
  }

  private parseUnary(): Expr {
    if (this.peek().kind === "OP" && ["-", "+", "~"].includes(this.peek().value)) {
      const op = this.next().value;
      return { kind: "unary", op, expr: this.parseUnary() };
    }
    return this.parsePower();
  }

  private parsePower(): Expr {
    const base = this.parsePostfix();
    if (this.match("OP", "**")) {
      return { kind: "binary", op: "**", left: base, right: this.parseUnary() };
    }
    return base;
  }

  private parsePostfix(): Expr {
    let expr = this.parseAtom();
    while (true) {
      if (this.match("OP", ".")) {
        const attr = this.expect("IDENT").value;
        expr = { kind: "attr", obj: expr, attr };
      } else if (this.match("OP", "(")) {
        const args: { value: Expr; star?: boolean }[] = [];
        const kwargs: { name?: string; value: Expr; doubleStar?: boolean }[] = [];
        while (!(this.peek().kind === "OP" && this.peek().value === ")")) {
          if (this.match("OP", "**")) {
            kwargs.push({ value: this.parseExpr(), doubleStar: true });
          } else if (this.match("OP", "*")) {
            args.push({ value: this.parseExpr(), star: true });
          } else if (
            this.peek().kind === "IDENT" &&
            this.peek(1).kind === "OP" &&
            this.peek(1).value === "="
          ) {
            const name = this.next().value;
            this.next();
            kwargs.push({ name, value: this.parseExpr() });
          } else {
            const arg = this.parseExpr();
            // Generator expression as sole argument: sum(x for x in xs)
            if (this.peek().kind === "IDENT" && this.peek().value === "for") {
              const clauses = this.parseCompClauses();
              args.push({ value: { kind: "listcomp", elt: arg, clauses } });
            } else {
              args.push({ value: arg });
            }
          }
          if (!this.match("OP", ",")) break;
        }
        this.expect("OP", ")");
        expr = { kind: "call", callee: expr, args, kwargs };
      } else if (this.match("OP", "[")) {
        if (this.match("OP", ":")) {
          const stop =
            this.peek().kind === "OP" && (this.peek().value === "]" || this.peek().value === ":")
              ? undefined
              : this.parseExpr();
          const step = this.match("OP", ":")
            ? this.peek().kind === "OP" && this.peek().value === "]"
              ? undefined
              : this.parseExpr()
            : undefined;
          this.expect("OP", "]");
          expr = { kind: "slice", obj: expr, start: undefined, stop, step };
        } else {
          const first = this.parseExpr();
          if (this.match("OP", ":")) {
            const stop =
              this.peek().kind === "OP" &&
              (this.peek().value === "]" || this.peek().value === ":")
                ? undefined
                : this.parseExpr();
            const step = this.match("OP", ":")
              ? this.peek().kind === "OP" && this.peek().value === "]"
                ? undefined
                : this.parseExpr()
              : undefined;
            this.expect("OP", "]");
            expr = { kind: "slice", obj: expr, start: first, stop, step };
          } else if (this.match("OP", ",")) {
            // Tuple index like Literal["a", "b"]
            const items = [first];
            while (!(this.peek().kind === "OP" && this.peek().value === "]")) {
              items.push(this.parseExpr());
              if (!this.match("OP", ",")) break;
            }
            this.expect("OP", "]");
            expr = { kind: "index", obj: expr, index: { kind: "tuple", items } };
          } else {
            this.expect("OP", "]");
            expr = { kind: "index", obj: expr, index: first };
          }
        }
      } else {
        break;
      }
    }
    return expr;
  }

  private parseCompClauses(): CompClause[] {
    const clauses: CompClause[] = [];
    while (this.peek().kind === "IDENT" && this.peek().value === "for") {
      this.next();
      const target = this.parseTargetList();
      this.expect("IDENT", "in");
      const iter = this.parseOr();
      const ifs: Expr[] = [];
      while (this.peek().kind === "IDENT" && this.peek().value === "if") {
        this.next();
        ifs.push(this.parseOr());
      }
      clauses.push({ target, iter, ifs });
    }
    return clauses;
  }

  private parseAtom(): Expr {
    const t = this.peek();
    if (t.kind === "NUMBER") {
      this.next();
      const isFloat = t.value.includes(".") || /[eE]/.test(t.value);
      return { kind: "num", value: Number(t.value), isFloat };
    }
    if (t.kind === "STRING") {
      this.next();
      let combined = t.value;
      while (this.peek().kind === "STRING") {
        combined += this.next().value;
      }
      return { kind: "str", value: combined };
    }
    if (t.kind === "FSTRING") {
      this.next();
      return { kind: "fstr", raw: t.value };
    }
    if (t.kind === "IDENT") {
      this.next();
      if (t.value === "True") return { kind: "bool", value: true };
      if (t.value === "False") return { kind: "bool", value: false };
      if (t.value === "None") return { kind: "none" };
      if (KEYWORDS.has(t.value)) {
        throw new PyError("SyntaxError", `unexpected keyword '${t.value}' on line ${t.line}`);
      }
      return { kind: "name", name: t.value };
    }
    if (this.match("OP", "(")) {
      if (this.match("OP", ")")) return { kind: "tuple", items: [] };
      const first = this.parseExpr();
      if (this.peek().kind === "IDENT" && this.peek().value === "for") {
        const clauses = this.parseCompClauses();
        this.expect("OP", ")");
        return { kind: "listcomp", elt: first, clauses };
      }
      if (this.match("OP", ",")) {
        const items = [first];
        while (!(this.peek().kind === "OP" && this.peek().value === ")")) {
          items.push(this.parseExpr());
          if (!this.match("OP", ",")) break;
        }
        this.expect("OP", ")");
        return { kind: "tuple", items };
      }
      this.expect("OP", ")");
      return first;
    }
    if (this.match("OP", "[")) {
      if (this.match("OP", "]")) return { kind: "list", items: [] };
      const first = this.parseExpr();
      if (this.peek().kind === "IDENT" && this.peek().value === "for") {
        const clauses = this.parseCompClauses();
        this.expect("OP", "]");
        return { kind: "listcomp", elt: first, clauses };
      }
      const items = [first];
      while (this.match("OP", ",")) {
        if (this.peek().kind === "OP" && this.peek().value === "]") break;
        items.push(this.parseExpr());
      }
      this.expect("OP", "]");
      return { kind: "list", items };
    }
    if (this.match("OP", "{")) {
      if (this.match("OP", "}")) return { kind: "dict", entries: [] };
      if (this.match("OP", "**")) {
        const entries: { key: Expr | null; value: Expr }[] = [
          { key: null, value: this.parseExpr() },
        ];
        while (this.match("OP", ",")) {
          if (this.peek().kind === "OP" && this.peek().value === "}") break;
          if (this.match("OP", "**")) {
            entries.push({ key: null, value: this.parseExpr() });
          } else {
            const k = this.parseExpr();
            this.expect("OP", ":");
            entries.push({ key: k, value: this.parseExpr() });
          }
        }
        this.expect("OP", "}");
        return { kind: "dict", entries };
      }
      const first = this.parseExpr();
      if (this.match("OP", ":")) {
        const firstVal = this.parseExpr();
        if (this.peek().kind === "IDENT" && this.peek().value === "for") {
          const clauses = this.parseCompClauses();
          this.expect("OP", "}");
          return { kind: "dictcomp", key: first, value: firstVal, clauses };
        }
        const entries: { key: Expr | null; value: Expr }[] = [{ key: first, value: firstVal }];
        while (this.match("OP", ",")) {
          if (this.peek().kind === "OP" && this.peek().value === "}") break;
          if (this.match("OP", "**")) {
            entries.push({ key: null, value: this.parseExpr() });
          } else {
            const k = this.parseExpr();
            this.expect("OP", ":");
            entries.push({ key: k, value: this.parseExpr() });
          }
        }
        this.expect("OP", "}");
        return { kind: "dict", entries };
      }
      if (this.peek().kind === "IDENT" && this.peek().value === "for") {
        const clauses = this.parseCompClauses();
        this.expect("OP", "}");
        return { kind: "setcomp", elt: first, clauses };
      }
      const items = [first];
      while (this.match("OP", ",")) {
        if (this.peek().kind === "OP" && this.peek().value === "}") break;
        items.push(this.parseExpr());
      }
      this.expect("OP", "}");
      return { kind: "set", items };
    }
    throw new PyError("SyntaxError", `unexpected token '${t.value || t.kind}' on line ${t.line}`);
  }
}

// ---------------------------------------------------------------------------
// Runtime values
// ---------------------------------------------------------------------------

interface PyTuple {
  readonly __pyType: "tuple";
  readonly items: PyVal[];
}

interface PySet {
  readonly __pyType: "set";
  readonly items: PyVal[];
}

interface PyDict {
  readonly __pyType: "dict";
  readonly entries: [PyVal, PyVal][];
}

interface PyModule {
  readonly __pyType: "module";
  readonly name: string;
  readonly exports: Record<string, PyVal>;
}

interface PyCallable {
  readonly __pyType: "callable";
  readonly name: string;
  readonly call: (args: PyVal[], kwargs: Record<string, PyVal>) => PyVal;
  readonly meta?: Record<string, PyVal>;
}

interface PyFieldSpec {
  readonly __pyType: "field_spec";
  readonly hasDefault: boolean;
  readonly defaultVal?: PyVal;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly ge?: number;
  readonly le?: number;
  readonly gt?: number;
  readonly lt?: number;
  readonly pattern?: string;
}

interface PyTypeHint {
  readonly __pyType: "type_hint";
  readonly kind: "literal" | "optional" | "list" | "dict" | "tuple" | "set" | "any" | "union";
  readonly args: PyVal[];
}

interface PyClass {
  readonly __pyType: "class";
  readonly name: string;
  readonly bases: PyVal[];
  readonly attrs: Map<string, PyVal>;
  readonly annotations: Map<string, PyVal>;
  readonly isPydanticModel: boolean;
}

interface PyInstance {
  readonly __pyType: "instance";
  readonly cls: PyClass;
  readonly attrs: Map<string, PyVal>;
}

type PyVal =
  | null
  | boolean
  | number
  | string
  | PyVal[]
  | PyTuple
  | PySet
  | PyDict
  | PyModule
  | PyCallable
  | PyFieldSpec
  | PyTypeHint
  | PyClass
  | PyInstance;

function isObj(v: PyVal): v is Exclude<PyVal, null | boolean | number | string | PyVal[]> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isTuple(v: PyVal): v is PyTuple {
  return isObj(v) && v.__pyType === "tuple";
}
function isSet(v: PyVal): v is PySet {
  return isObj(v) && v.__pyType === "set";
}
function isDict(v: PyVal): v is PyDict {
  return isObj(v) && v.__pyType === "dict";
}
function isCallable(v: PyVal): v is PyCallable {
  return isObj(v) && v.__pyType === "callable";
}
function isClass(v: PyVal): v is PyClass {
  return isObj(v) && v.__pyType === "class";
}
function isInstance(v: PyVal): v is PyInstance {
  return isObj(v) && v.__pyType === "instance";
}
function isModule(v: PyVal): v is PyModule {
  return isObj(v) && v.__pyType === "module";
}
function isFieldSpec(v: PyVal): v is PyFieldSpec {
  return isObj(v) && v.__pyType === "field_spec";
}
function isTypeHint(v: PyVal): v is PyTypeHint {
  return isObj(v) && v.__pyType === "type_hint";
}

function makeDict(entries: [PyVal, PyVal][] = []): PyDict {
  const out: [PyVal, PyVal][] = [];
  for (const [k, v] of entries) {
    const idx = out.findIndex(([ek]) => pyEqual(ek, k));
    if (idx >= 0) out[idx][1] = v;
    else out.push([k, v]);
  }
  return { __pyType: "dict", entries: out };
}

function dictGet(d: PyDict, k: PyVal): [boolean, PyVal] {
  const found = d.entries.find(([ek]) => pyEqual(ek, k));
  return found ? [true, found[1]] : [false, null];
}

function dictSet(d: PyDict, k: PyVal, v: PyVal): void {
  const idx = d.entries.findIndex(([ek]) => pyEqual(ek, k));
  if (idx >= 0) d.entries[idx][1] = v;
  else d.entries.push([k, v]);
}

function makeSet(items: PyVal[] = []): PySet {
  const unique: PyVal[] = [];
  for (const item of items) {
    if (!unique.some((u) => pyEqual(u, item))) unique.push(item);
  }
  return { __pyType: "set", items: unique };
}

function pyTruthy(v: PyVal): boolean {
  if (v === null || v === false) return false;
  if (v === true) return true;
  if (typeof v === "number") return v !== 0;
  if (typeof v === "string") return v.length > 0;
  if (Array.isArray(v)) return v.length > 0;
  if (isTuple(v) || isSet(v)) return v.items.length > 0;
  if (isDict(v)) return v.entries.length > 0;
  return true;
}

function pyEqual(a: PyVal, b: PyVal): boolean {
  if (a === b) return true;
  if (typeof a === "boolean" && typeof b === "number") return Number(a) === b;
  if (typeof a === "number" && typeof b === "boolean") return a === Number(b);
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((x, i) => pyEqual(x, b[i]));
  }
  if (isTuple(a) && isTuple(b)) {
    return a.items.length === b.items.length && a.items.every((x, i) => pyEqual(x, b.items[i]));
  }
  if (isSet(a) && isSet(b)) {
    return (
      a.items.length === b.items.length &&
      a.items.every((x) => b.items.some((y) => pyEqual(x, y)))
    );
  }
  if (isDict(a) && isDict(b)) {
    if (a.entries.length !== b.entries.length) return false;
    return a.entries.every(([k, v]) => {
      const [found, bv] = dictGet(b, k);
      return found && pyEqual(v, bv);
    });
  }
  if (isInstance(a) && isInstance(b) && a.cls === b.cls && a.cls.isPydanticModel) {
    if (a.attrs.size !== b.attrs.size) return false;
    for (const [k, v] of a.attrs) {
      if (!b.attrs.has(k) || !pyEqual(v, b.attrs.get(k) ?? null)) return false;
    }
    return true;
  }
  return false;
}

function pyCompare(a: PyVal, b: PyVal): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" && typeof b === "number") return Number(a) - b;
  if (typeof a === "number" && typeof b === "boolean") return a - Number(b);
  if (typeof a === "string" && typeof b === "string") return a < b ? -1 : a > b ? 1 : 0;
  if ((Array.isArray(a) || isTuple(a)) && (Array.isArray(b) || isTuple(b))) {
    const la = Array.isArray(a) ? a : a.items;
    const lb = Array.isArray(b) ? b : b.items;
    for (let i = 0; i < Math.min(la.length, lb.length); i++) {
      const c = pyCompare(la[i], lb[i]);
      if (c !== 0) return c;
    }
    return la.length - lb.length;
  }
  throw new PyError("TypeError", "unorderable types in comparison");
}

function pyRepr(v: PyVal): string {
  if (v === null) return "None";
  if (v === true) return "True";
  if (v === false) return "False";
  if (typeof v === "number") return Object.is(v, -0) ? "0" : String(v);
  if (typeof v === "string") return JSON.stringify(v);
  if (Array.isArray(v)) return "[" + v.map(pyRepr).join(", ") + "]";
  if (isTuple(v)) {
    return "(" + v.items.map(pyRepr).join(", ") + (v.items.length === 1 ? "," : "") + ")";
  }
  if (isSet(v)) {
    return v.items.length === 0 ? "set()" : "{" + v.items.map(pyRepr).join(", ") + "}";
  }
  if (isDict(v)) {
    return "{" + v.entries.map(([k, val]) => `${pyRepr(k)}: ${pyRepr(val)}`).join(", ") + "}";
  }
  if (isInstance(v)) {
    const pairs = [...v.attrs.entries()].map(([k, val]) => `${k}=${pyRepr(val)}`);
    return `${v.cls.name}(${pairs.join(", ")})`;
  }
  if (isClass(v)) return `<class '${v.name}'>`;
  if (isCallable(v)) return `<function ${v.name}>`;
  return String(v);
}

function pyStr(v: PyVal): string {
  if (typeof v === "string") return v;
  return pyRepr(v);
}

function toIterable(v: PyVal): PyVal[] {
  if (Array.isArray(v)) return v;
  if (isTuple(v) || isSet(v)) return v.items;
  if (isDict(v)) return v.entries.map(([k]) => k);
  if (typeof v === "string") return [...v];
  throw new PyError("TypeError", `object is not iterable: ${pyRepr(v)}`);
}

function toJsonVal(v: PyVal): unknown {
  if (v === null || typeof v === "boolean" || typeof v === "number" || typeof v === "string") {
    return v;
  }
  if (Array.isArray(v)) return v.map(toJsonVal);
  if (isTuple(v)) return v.items.map(toJsonVal);
  if (isDict(v)) {
    const out: Record<string, unknown> = {};
    for (const [k, val] of v.entries) {
      out[pyStr(k)] = toJsonVal(val);
    }
    return out;
  }
  if (isInstance(v) && v.cls.isPydanticModel) {
    const out: Record<string, unknown> = {};
    for (const [k, val] of v.attrs) out[k] = toJsonVal(val);
    return out;
  }
  throw new PyError("TypeError", `Object of type ${typeof v} is not JSON serializable`);
}

function fromJsonVal(v: unknown): PyVal {
  if (v === null || typeof v === "boolean" || typeof v === "number" || typeof v === "string") {
    return v;
  }
  if (Array.isArray(v)) return v.map(fromJsonVal);
  if (typeof v === "object") {
    return makeDict(
      Object.entries(v as Record<string, unknown>).map(([k, val]) => [k, fromJsonVal(val)]),
    );
  }
  return null;
}

function deepCopyVal(v: PyVal): PyVal {
  if (v === null || typeof v === "boolean" || typeof v === "number" || typeof v === "string") {
    return v;
  }
  if (Array.isArray(v)) return v.map(deepCopyVal);
  if (isTuple(v)) return { __pyType: "tuple", items: v.items.map(deepCopyVal) };
  if (isSet(v)) return makeSet(v.items.map(deepCopyVal));
  if (isDict(v)) {
    return makeDict(v.entries.map(([k, val]) => [deepCopyVal(k), deepCopyVal(val)]));
  }
  if (isInstance(v)) {
    const attrs = new Map<string, PyVal>();
    for (const [k, val] of v.attrs) attrs.set(k, deepCopyVal(val));
    return { __pyType: "instance", cls: v.cls, attrs };
  }
  return v;
}

function mathComb(n: number, k: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0) {
    throw new PyError("ValueError", "n and k must be non-negative integers");
  }
  if (k > n) return 0;
  const m = Math.min(k, n - k);
  let res = 1;
  for (let i = 1; i <= m; i++) {
    res = (res * (n - m + i)) / i;
  }
  return Math.round(res);
}

// ---------------------------------------------------------------------------
// Control flow signals
// ---------------------------------------------------------------------------

class ReturnSignal {
  constructor(readonly value: PyVal) {}
}
class BreakSignal {}
class ContinueSignal {}

// ---------------------------------------------------------------------------
// Environment & Evaluator
// ---------------------------------------------------------------------------

class Scope {
  readonly vars = new Map<string, PyVal>();
  constructor(readonly parent?: Scope) {}
  get(name: string): PyVal {
    if (this.vars.has(name)) return this.vars.get(name)!;
    if (this.parent) return this.parent.get(name);
    throw new PyError("NameError", `name '${name}' is not defined`);
  }
  has(name: string): boolean {
    return this.vars.has(name) || (this.parent ? this.parent.has(name) : false);
  }
  set(name: string, val: PyVal): void {
    this.vars.set(name, val);
  }
}

class Interpreter {
  private steps = 0;
  private readonly maxSteps = 120_000;
  private output = "";
  readonly globalScope: Scope;
  private readonly modules: Record<string, PyModule>;
  private readonly baseModelCls: PyClass;

  constructor() {
    this.globalScope = new Scope();
    this.baseModelCls = {
      __pyType: "class",
      name: "BaseModel",
      bases: [],
      attrs: new Map(),
      annotations: new Map(),
      isPydanticModel: true,
    };
    this.modules = this.buildModules();
    this.installBuiltins();
  }

  getOutput(): string {
    return this.output;
  }

  private tick(): void {
    if (++this.steps > this.maxSteps) {
      throw new PyError(
        "TimeoutError",
        "Execution stopped: step limit exceeded (check for an infinite loop).",
      );
    }
  }

  private makeFn(
    name: string,
    call: (args: PyVal[], kwargs: Record<string, PyVal>) => PyVal,
    meta?: Record<string, PyVal>,
  ): PyCallable {
    return { __pyType: "callable", name, call, meta };
  }

  private buildModules(): Record<string, PyModule> {
    const mathMod: PyModule = {
      __pyType: "module",
      name: "math",
      exports: {
        comb: this.makeFn("comb", (args) => mathComb(Number(args[0]), Number(args[1]))),
        sqrt: this.makeFn("sqrt", (args) => Math.sqrt(Number(args[0]))),
        fabs: this.makeFn("fabs", (args) => Math.abs(Number(args[0]))),
        floor: this.makeFn("floor", (args) => Math.floor(Number(args[0]))),
        ceil: this.makeFn("ceil", (args) => Math.ceil(Number(args[0]))),
        isnan: this.makeFn("isnan", (args) => Number.isNaN(Number(args[0]))),
        isinf: this.makeFn("isinf", (args) => !Number.isFinite(Number(args[0]))),
        inf: Infinity,
        isclose: this.makeFn("isclose", (args, kw) => {
          const a = Number(args[0]);
          const b = Number(args[1]);
          const relTol = kw.rel_tol !== undefined ? Number(kw.rel_tol) : 1e-9;
          const absTol = kw.abs_tol !== undefined ? Number(kw.abs_tol) : 0.0;
          return Math.abs(a - b) <= Math.max(relTol * Math.max(Math.abs(a), Math.abs(b)), absTol);
        }),
      },
    };

    const jsonMod: PyModule = {
      __pyType: "module",
      name: "json",
      exports: {
        dumps: this.makeFn("dumps", (args, kw) => {
          const val = toJsonVal(args[0] ?? null);
          const sortKeys = kw.sort_keys ? pyTruthy(kw.sort_keys) : false;
          if (sortKeys && val && typeof val === "object" && !Array.isArray(val)) {
            const sorted: Record<string, unknown> = {};
            for (const k of Object.keys(val as Record<string, unknown>).sort()) {
              sorted[k] = (val as Record<string, unknown>)[k];
            }
            return JSON.stringify(sorted);
          }
          return JSON.stringify(val);
        }),
        loads: this.makeFn("loads", (args) => {
          try {
            return fromJsonVal(JSON.parse(String(args[0])));
          } catch (err) {
            throw new PyError("ValueError", String(err));
          }
        }),
      },
    };

    const reMod: PyModule = {
      __pyType: "module",
      name: "re",
      exports: {
        sub: this.makeFn("sub", (args) => {
          const pattern = String(args[0]);
          const repl = String(args[1]);
          const text = String(args[2]);
          return text.replace(new RegExp(pattern, "g"), repl);
        }),
        search: this.makeFn("search", (args) => {
          const m = new RegExp(String(args[0])).exec(String(args[1]));
          return m ? m[0] : null;
        }),
        match: this.makeFn("match", (args) => {
          const m = new RegExp("^(?:" + String(args[0]) + ")").exec(String(args[1]));
          return m ? m[0] : null;
        }),
        fullmatch: this.makeFn("fullmatch", (args) => {
          const m = new RegExp("^(?:" + String(args[0]) + ")$").exec(String(args[1]));
          return m ? m[0] : null;
        }),
        findall: this.makeFn("findall", (args) => {
          const rx = new RegExp(String(args[0]), "g");
          return [...String(args[1]).matchAll(rx)].map((m) => (m[1] ?? m[0]) as PyVal);
        }),
        escape: this.makeFn("escape", (args) =>
          String(args[0]).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        ),
      },
    };

    const copyMod: PyModule = {
      __pyType: "module",
      name: "copy",
      exports: {
        copy: this.makeFn("copy", (args) => deepCopyVal(args[0] ?? null)),
        deepcopy: this.makeFn("deepcopy", (args) => deepCopyVal(args[0] ?? null)),
      },
    };

    const statsMod: PyModule = {
      __pyType: "module",
      name: "statistics",
      exports: {
        mean: this.makeFn("mean", (args) => {
          const items = toIterable(args[0]).map(Number);
          if (items.length === 0) throw new PyError("ValueError", "mean requires at least one data point");
          return items.reduce((a, b) => a + b, 0) / items.length;
        }),
        pstdev: this.makeFn("pstdev", (args) => {
          const items = toIterable(args[0]).map(Number);
          if (items.length === 0) throw new PyError("ValueError", "pstdev requires at least one data point");
          const mu = items.reduce((a, b) => a + b, 0) / items.length;
          return Math.sqrt(items.reduce((a, x) => a + (x - mu) ** 2, 0) / items.length);
        }),
      },
    };

    const typingMod: PyModule = {
      __pyType: "module",
      name: "typing",
      exports: {
        Literal: { __pyType: "type_hint", kind: "literal", args: [] },
        Optional: { __pyType: "type_hint", kind: "optional", args: [] },
        List: { __pyType: "type_hint", kind: "list", args: [] },
        Dict: { __pyType: "type_hint", kind: "dict", args: [] },
        Tuple: { __pyType: "type_hint", kind: "tuple", args: [] },
        Set: { __pyType: "type_hint", kind: "set", args: [] },
        Any: { __pyType: "type_hint", kind: "any", args: [] },
        Union: { __pyType: "type_hint", kind: "union", args: [] },
      },
    };

    const pydanticMod: PyModule = {
      __pyType: "module",
      name: "pydantic",
      exports: {
        BaseModel: this.baseModelCls,
        ValidationError: this.makeFn("ValidationError", (args) => {
          throw new PyError("ValidationError", args.map(pyStr).join(" "));
        }),
        ConfigDict: this.makeFn("ConfigDict", (_args, kw) => {
          return makeDict(Object.entries(kw).map(([k, v]) => [k, v]));
        }),
        Field: this.makeFn("Field", (args, kw): PyFieldSpec => {
          const hasPos = args.length > 0 && args[0] !== "...";
          const hasDefault = hasPos || Object.prototype.hasOwnProperty.call(kw, "default");
          return {
            __pyType: "field_spec",
            hasDefault,
            defaultVal: hasPos ? args[0] : kw.default,
            minLength: kw.min_length !== undefined ? Number(kw.min_length) : undefined,
            maxLength: kw.max_length !== undefined ? Number(kw.max_length) : undefined,
            ge: kw.ge !== undefined ? Number(kw.ge) : undefined,
            le: kw.le !== undefined ? Number(kw.le) : undefined,
            gt: kw.gt !== undefined ? Number(kw.gt) : undefined,
            lt: kw.lt !== undefined ? Number(kw.lt) : undefined,
            pattern: kw.pattern !== undefined ? String(kw.pattern) : undefined,
          };
        }),
        field_validator: this.makeFn("field_validator", (fields) => {
          return this.makeFn("field_validator_decorator", (fnArgs) => {
            const fn = fnArgs[0];
            if (!isCallable(fn)) return fn;
            return {
              ...fn,
              meta: {
                ...(fn.meta ?? {}),
                __validator_fields: fields.map(String),
              },
            };
          });
        }),
      },
    };

    return {
      math: mathMod,
      json: jsonMod,
      re: reMod,
      copy: copyMod,
      statistics: statsMod,
      typing: typingMod,
      pydantic: pydanticMod,
    };
  }

  private installBuiltins(): void {
    const g = this.globalScope;
    g.set(
      "len",
      this.makeFn("len", (args) => {
        const v = args[0];
        if (typeof v === "string" || Array.isArray(v)) return v.length;
        if (isTuple(v) || isSet(v)) return v.items.length;
        if (isDict(v)) return v.entries.length;
        throw new PyError("TypeError", `object has no len(): ${pyRepr(v)}`);
      }),
    );
    g.set(
      "sum",
      this.makeFn("sum", (args) => {
        const items = toIterable(args[0]);
        let acc = args.length > 1 ? Number(args[1]) : 0;
        for (const item of items) acc += Number(item);
        return acc;
      }),
    );
    g.set(
      "min",
      this.makeFn("min", (args) => {
        const items = args.length === 1 ? toIterable(args[0]) : args;
        if (items.length === 0) throw new PyError("ValueError", "min() arg is an empty sequence");
        return items.reduce((best, cur) => (pyCompare(cur, best) < 0 ? cur : best));
      }),
    );
    g.set(
      "max",
      this.makeFn("max", (args) => {
        const items = args.length === 1 ? toIterable(args[0]) : args;
        if (items.length === 0) throw new PyError("ValueError", "max() arg is an empty sequence");
        return items.reduce((best, cur) => (pyCompare(cur, best) > 0 ? cur : best));
      }),
    );
    g.set("abs", this.makeFn("abs", (args) => Math.abs(Number(args[0]))));
    g.set(
      "round",
      this.makeFn("round", (args) => {
        const x = Number(args[0]);
        const ndigits = args[1] !== undefined ? Number(args[1]) : 0;
        const factor = 10 ** ndigits;
        const scaled = x * factor;
        // Banker's rounding (round half to even) to match Python 3
        const floor = Math.floor(scaled);
        const diff = scaled - floor;
        let rounded: number;
        if (Math.abs(diff - 0.5) < 1e-12) {
          rounded = floor % 2 === 0 ? floor : floor + 1;
        } else {
          rounded = Math.round(scaled);
        }
        return ndigits === 0 ? rounded : Number((rounded / factor).toFixed(Math.max(0, ndigits)));
      }),
    );
    g.set(
      "sorted",
      this.makeFn("sorted", (args, kw) => {
        const items = [...toIterable(args[0])];
        const keyFn = kw.key;
        const reverse = kw.reverse ? pyTruthy(kw.reverse) : false;
        items.sort((a, b) => {
          const ka = keyFn && isCallable(keyFn) ? keyFn.call([a], {}) : a;
          const kb = keyFn && isCallable(keyFn) ? keyFn.call([b], {}) : b;
          const c = pyCompare(ka, kb);
          return reverse ? -c : c;
        });
        return items;
      }),
    );
    g.set(
      "reversed",
      this.makeFn("reversed", (args) => [...toIterable(args[0])].reverse()),
    );
    g.set(
      "enumerate",
      this.makeFn("enumerate", (args, kw) => {
        const start = args[1] !== undefined ? Number(args[1]) : kw.start !== undefined ? Number(kw.start) : 0;
        return toIterable(args[0]).map(
          (item, i): PyTuple => ({ __pyType: "tuple", items: [start + i, item] }),
        );
      }),
    );
    g.set(
      "zip",
      this.makeFn("zip", (args) => {
        if (args.length === 0) return [];
        const lists = args.map(toIterable);
        const n = Math.min(...lists.map((l) => l.length));
        const out: PyTuple[] = [];
        for (let i = 0; i < n; i++) {
          out.push({ __pyType: "tuple", items: lists.map((l) => l[i]) });
        }
        return out;
      }),
    );
    g.set(
      "range",
      this.makeFn("range", (args) => {
        let start = 0;
        let stop = 0;
        let step = 1;
        if (args.length === 1) stop = Number(args[0]);
        else if (args.length === 2) {
          start = Number(args[0]);
          stop = Number(args[1]);
        } else {
          start = Number(args[0]);
          stop = Number(args[1]);
          step = Number(args[2]);
        }
        if (step === 0) throw new PyError("ValueError", "range() arg 3 must not be zero");
        const out: number[] = [];
        if (step > 0) {
          for (let x = start; x < stop; x += step) out.push(x);
        } else {
          for (let x = start; x > stop; x += step) out.push(x);
        }
        return out;
      }),
    );
    g.set("list", this.makeFn("list", (args) => (args.length === 0 ? [] : [...toIterable(args[0])])));
    g.set(
      "tuple",
      this.makeFn("tuple", (args): PyTuple => ({
        __pyType: "tuple",
        items: args.length === 0 ? [] : [...toIterable(args[0])],
      })),
    );
    g.set("set", this.makeFn("set", (args) => makeSet(args.length === 0 ? [] : toIterable(args[0]))));
    g.set(
      "dict",
      this.makeFn("dict", (args, kw) => {
        const entries: [PyVal, PyVal][] = [];
        if (args.length === 1) {
          const src = args[0];
          if (isDict(src)) {
            for (const [k, v] of src.entries) entries.push([k, v]);
          } else {
            for (const item of toIterable(src)) {
              const pair = toIterable(item);
              entries.push([pair[0], pair[1]]);
            }
          }
        }
        for (const [k, v] of Object.entries(kw)) entries.push([k, v]);
        return makeDict(entries);
      }),
    );
    g.set("str", this.makeFn("str", (args) => (args.length === 0 ? "" : pyStr(args[0]))));
    g.set("int", this.makeFn("int", (args) => {
      const v = args[0];
      if (typeof v === "boolean") return v ? 1 : 0;
      const n = Math.trunc(Number(v));
      if (Number.isNaN(n)) throw new PyError("ValueError", `invalid literal for int(): ${pyRepr(v)}`);
      return n;
    }));
    g.set("float", this.makeFn("float", (args) => {
      const n = Number(args[0]);
      if (Number.isNaN(n)) throw new PyError("ValueError", `could not convert to float: ${pyRepr(args[0])}`);
      return n;
    }));
    g.set("bool", this.makeFn("bool", (args) => pyTruthy(args[0] ?? false)));
    g.set("any", this.makeFn("any", (args) => toIterable(args[0]).some(pyTruthy)));
    g.set("all", this.makeFn("all", (args) => toIterable(args[0]).every(pyTruthy)));
    g.set("repr", this.makeFn("repr", (args) => pyRepr(args[0] ?? null)));
    g.set(
      "print",
      this.makeFn("print", (args, kw) => {
        const sep = kw.sep !== undefined ? pyStr(kw.sep) : " ";
        const end = kw.end !== undefined ? pyStr(kw.end) : "\n";
        this.output += args.map(pyStr).join(sep) + end;
        return null;
      }),
    );
    g.set(
      "isinstance",
      this.makeFn("isinstance", (args) => {
        const obj = args[0];
        const cls = args[1];
        const targets = isTuple(cls) ? cls.items : [cls];
        return targets.some((t) => this.matchesType(obj, t));
      }),
    );
    g.set(
      "classmethod",
      this.makeFn("classmethod", (args) => args[0]),
    );
    for (const excName of [
      "Exception",
      "ValueError",
      "TypeError",
      "KeyError",
      "IndexError",
      "AssertionError",
      "RuntimeError",
      "ZeroDivisionError",
      "AttributeError",
    ]) {
      g.set(
        excName,
        this.makeFn(excName, (args) => {
          throw new PyError(excName, args.map(pyStr).join(" "));
        }),
      );
    }
  }

  private matchesType(val: PyVal, target: PyVal): boolean {
    if (isCallable(target)) {
      switch (target.name) {
        case "str":
          return typeof val === "string";
        case "int":
          return (typeof val === "number" && Number.isInteger(val)) || typeof val === "boolean";
        case "float":
          return typeof val === "number";
        case "bool":
          return typeof val === "boolean";
        case "list":
          return Array.isArray(val);
        case "tuple":
          return isTuple(val);
        case "dict":
          return isDict(val);
        case "set":
          return isSet(val);
        default:
          return false;
      }
    }
    if (isClass(target)) {
      if (!isInstance(val)) return false;
      return val.cls === target || val.cls.bases.includes(target);
    }
    if (isTypeHint(target)) {
      if (target.kind === "any") return true;
      if (target.kind === "literal") return target.args.some((lit) => pyEqual(val, lit));
      if (target.kind === "optional") {
        return val === null || (target.args[0] ? this.matchesType(val, target.args[0]) : true);
      }
      if (target.kind === "union") {
        return target.args.some((sub) => this.matchesType(val, sub));
      }
      if (target.kind === "list") {
        if (!Array.isArray(val)) return false;
        return target.args[0] ? val.every((x) => this.matchesType(x, target.args[0])) : true;
      }
      if (target.kind === "set") {
        if (!isSet(val)) return false;
        return target.args[0] ? val.items.every((x) => this.matchesType(x, target.args[0])) : true;
      }
      if (target.kind === "dict") {
        return isDict(val);
      }
      if (target.kind === "tuple") {
        return isTuple(val);
      }
    }
    return false;
  }

  exec(source: string): void {
    const tokens = tokenize(source);
    const parser = new Parser(tokens);
    const stmts = parser.parseModule();
    this.execBlock(stmts, this.globalScope);
  }

  evalExpr(source: string): PyVal {
    const tokens = tokenize(source);
    const parser = new Parser(tokens);
    const expr = parser.parseExpr();
    return this.eval(expr, this.globalScope);
  }

  private execBlock(stmts: Stmt[], scope: Scope): void {
    for (const stmt of stmts) {
      this.execStmt(stmt, scope);
    }
  }

  private execStmt(stmt: Stmt, scope: Scope): void {
    this.tick();
    switch (stmt.kind) {
      case "pass":
        return;
      case "break":
        throw new BreakSignal();
      case "continue":
        throw new ContinueSignal();
      case "expr":
        this.eval(stmt.expr, scope);
        return;
      case "return":
        throw new ReturnSignal(stmt.value ? this.eval(stmt.value, scope) : null);
      case "assign": {
        const val = this.eval(stmt.value, scope);
        for (const t of stmt.targets) this.assignTarget(t, val, scope);
        return;
      }
      case "ann": {
        if (stmt.value) {
          this.assignTarget(stmt.target, this.eval(stmt.value, scope), scope);
        }
        return;
      }
      case "augassign": {
        const cur = this.readTarget(stmt.target, scope);
        const rhs = this.eval(stmt.value, scope);
        const op = stmt.op.slice(0, -1);
        const next = this.applyBinary(op, cur, rhs);
        this.assignTarget(stmt.target, next, scope);
        return;
      }
      case "if": {
        for (const br of stmt.branches) {
          if (pyTruthy(this.eval(br.cond, scope))) {
            this.execBlock(br.body, scope);
            return;
          }
        }
        this.execBlock(stmt.orelse, scope);
        return;
      }
      case "for": {
        const items = toIterable(this.eval(stmt.iter, scope));
        let broke = false;
        for (const item of items) {
          this.tick();
          this.assignTarget(stmt.target, item, scope);
          try {
            this.execBlock(stmt.body, scope);
          } catch (sig) {
            if (sig instanceof ContinueSignal) continue;
            if (sig instanceof BreakSignal) {
              broke = true;
              break;
            }
            throw sig;
          }
        }
        if (!broke) this.execBlock(stmt.orelse, scope);
        return;
      }
      case "while": {
        while (pyTruthy(this.eval(stmt.cond, scope))) {
          this.tick();
          try {
            this.execBlock(stmt.body, scope);
          } catch (sig) {
            if (sig instanceof ContinueSignal) continue;
            if (sig instanceof BreakSignal) break;
            throw sig;
          }
        }
        return;
      }
      case "assert": {
        const ok = pyTruthy(this.eval(stmt.test, scope));
        if (!ok) {
          const msg = stmt.msg ? pyStr(this.eval(stmt.msg, scope)) : "assertion failed";
          throw new PyError("AssertionError", msg);
        }
        return;
      }
      case "raise": {
        if (!stmt.expr) throw new PyError("RuntimeError", "re-raise");
        const val = this.eval(stmt.expr, scope);
        if (isCallable(val)) {
          val.call([], {});
          return;
        }
        throw new PyError("RuntimeError", pyStr(val));
      }
      case "import": {
        for (const { name, alias } of stmt.names) {
          const mod = this.modules[name];
          if (!mod) throw new PyError("ImportError", `No module named '${name}'`);
          scope.set(alias ?? name, mod);
        }
        return;
      }
      case "fromimport": {
        const mod = this.modules[stmt.module];
        if (!mod) throw new PyError("ImportError", `No module named '${stmt.module}'`);
        for (const { name, alias } of stmt.names) {
          if (name === "*") {
            for (const [k, v] of Object.entries(mod.exports)) scope.set(k, v);
          } else {
            if (!(name in mod.exports)) {
              throw new PyError("ImportError", `cannot import name '${name}' from '${stmt.module}'`);
            }
            scope.set(alias ?? name, mod.exports[name]);
          }
        }
        return;
      }
      case "def": {
        const fn = this.buildFunction(stmt.name, stmt.params, stmt.body, scope);
        let bound: PyVal = fn;
        for (let i = stmt.decorators.length - 1; i >= 0; i--) {
          const dec = this.eval(stmt.decorators[i], scope);
          if (isCallable(dec)) bound = dec.call([bound], {});
        }
        scope.set(stmt.name, bound);
        return;
      }
      case "class": {
        const bases = stmt.bases.map((b) => this.eval(b, scope));
        const clsScope = new Scope(scope);
        const annotations = new Map<string, PyVal>();
        const isPydanticModel = bases.some(
          (b) => isClass(b) && (b === this.baseModelCls || b.isPydanticModel),
        );
        // Inherit annotations & attrs from parent classes
        for (const b of bases) {
          if (isClass(b)) {
            for (const [k, v] of b.annotations) annotations.set(k, v);
            for (const [k, v] of b.attrs) clsScope.set(k, v);
          }
        }
        for (const s of stmt.body) {
          if (s.kind === "ann" && s.target.kind === "name") {
            annotations.set(s.target.name, this.eval(s.annotation, clsScope));
            if (s.value) clsScope.set(s.target.name, this.eval(s.value, clsScope));
          } else {
            this.execStmt(s, clsScope);
          }
        }
        const cls: PyClass = {
          __pyType: "class",
          name: stmt.name,
          bases,
          attrs: clsScope.vars,
          annotations,
          isPydanticModel,
        };
        scope.set(stmt.name, cls);
        return;
      }
      case "try": {
        try {
          this.execBlock(stmt.body, scope);
        } catch (err) {
          if (!(err instanceof PyError)) throw err;
          let handled = false;
          for (const h of stmt.handlers) {
            let matches = !h.excType;
            if (h.excType) {
              const target = this.eval(h.excType, scope);
              const list = isTuple(target) ? target.items : [target];
              matches = list.some((t) => {
                if (isCallable(t)) {
                  return t.name === "Exception" || t.name === err.pyType;
                }
                return false;
              });
            }
            if (matches) {
              if (h.name) scope.set(h.name, err.message);
              this.execBlock(h.body, scope);
              handled = true;
              break;
            }
          }
          if (!handled) throw err;
        } finally {
          this.execBlock(stmt.finallyBody, scope);
        }
        return;
      }
      case "with": {
        const ctx = this.eval(stmt.expr, scope);
        if (stmt.asName) scope.set(stmt.asName, ctx);
        this.execBlock(stmt.body, scope);
        return;
      }
    }
  }

  private buildFunction(
    name: string,
    params: ParamDef[],
    body: Stmt[],
    closure: Scope,
  ): PyCallable {
    // Evaluate default parameter values at definition time (matches Python)
    const defaults = params.map((p) => (p.defaultVal ? this.eval(p.defaultVal, closure) : undefined));
    return this.makeFn(name, (args, kwargs) => {
      const local = new Scope(closure);
      let argIdx = 0;
      const usedKw = new Set<string>();
      for (let i = 0; i < params.length; i++) {
        const p = params[i];
        if (p.vararg) {
          local.set(p.name, { __pyType: "tuple", items: args.slice(argIdx) });
          argIdx = args.length;
        } else if (p.kwarg) {
          const rest: [PyVal, PyVal][] = [];
          for (const [k, v] of Object.entries(kwargs)) {
            if (!usedKw.has(k)) rest.push([k, v]);
          }
          local.set(p.name, makeDict(rest));
        } else if (argIdx < args.length) {
          local.set(p.name, args[argIdx++]);
        } else if (Object.prototype.hasOwnProperty.call(kwargs, p.name)) {
          local.set(p.name, kwargs[p.name]);
          usedKw.add(p.name);
        } else if (defaults[i] !== undefined) {
          local.set(p.name, defaults[i]!);
        } else {
          throw new PyError("TypeError", `${name}() missing required argument '${p.name}'`);
        }
      }
      try {
        this.execBlock(body, local);
        return null;
      } catch (sig) {
        if (sig instanceof ReturnSignal) return sig.value;
        throw sig;
      }
    });
  }

  private readTarget(target: Target, scope: Scope): PyVal {
    if (target.kind === "name") return scope.get(target.name);
    if (target.kind === "attr") {
      return this.getAttr(this.eval(target.obj, scope), target.attr);
    }
    if (target.kind === "index") {
      return this.getIndex(this.eval(target.obj, scope), this.eval(target.index, scope));
    }
    throw new PyError("SyntaxError", "invalid augmented assignment target");
  }

  private assignTarget(target: Target, value: PyVal, scope: Scope): void {
    if (target.kind === "name") {
      scope.set(target.name, value);
      return;
    }
    if (target.kind === "attr") {
      const obj = this.eval(target.obj, scope);
      if (isInstance(obj)) {
        obj.attrs.set(target.attr, value);
        return;
      }
      throw new PyError("AttributeError", `cannot set attribute '${target.attr}'`);
    }
    if (target.kind === "index") {
      const obj = this.eval(target.obj, scope);
      const idx = this.eval(target.index, scope);
      if (Array.isArray(obj)) {
        const n = Number(idx);
        const real = n < 0 ? obj.length + n : n;
        if (real < 0 || real >= obj.length) throw new PyError("IndexError", "list assignment index out of range");
        obj[real] = value;
        return;
      }
      if (isDict(obj)) {
        dictSet(obj, idx, value);
        return;
      }
      throw new PyError("TypeError", "object does not support item assignment");
    }
    if (target.kind === "tuple") {
      const items = toIterable(value);
      if (items.length !== target.items.length) {
        throw new PyError(
          "ValueError",
          `expected ${target.items.length} values to unpack, got ${items.length}`,
        );
      }
      for (let i = 0; i < target.items.length; i++) {
        this.assignTarget(target.items[i], items[i], scope);
      }
    }
  }

  private eval(expr: Expr, scope: Scope): PyVal {
    this.tick();
    switch (expr.kind) {
      case "num":
        return expr.value;
      case "str":
        return expr.value;
      case "fstr":
        return this.evalFString(expr.raw, scope);
      case "bool":
        return expr.value;
      case "none":
        return null;
      case "name":
        return scope.get(expr.name);
      case "unary": {
        const v = this.eval(expr.expr, scope);
        if (expr.op === "not") return !pyTruthy(v);
        if (expr.op === "-") return -Number(v);
        if (expr.op === "+") return +Number(v);
        if (expr.op === "~") return ~Number(v);
        throw new PyError("SyntaxError", `unknown unary op ${expr.op}`);
      }
      case "binary":
        return this.applyBinary(expr.op, this.eval(expr.left, scope), this.eval(expr.right, scope));
      case "boolop": {
        let last: PyVal = null;
        for (const v of expr.values) {
          last = this.eval(v, scope);
          if (expr.op === "and" && !pyTruthy(last)) return last;
          if (expr.op === "or" && pyTruthy(last)) return last;
        }
        return last;
      }
      case "compare": {
        let left = this.eval(expr.left, scope);
        for (let i = 0; i < expr.ops.length; i++) {
          const right = this.eval(expr.comparators[i], scope);
          if (!this.applyCompare(expr.ops[i], left, right)) return false;
          left = right;
        }
        return true;
      }
      case "ifexpr":
        return pyTruthy(this.eval(expr.cond, scope))
          ? this.eval(expr.body, scope)
          : this.eval(expr.orelse, scope);
      case "list":
        return expr.items.map((item) => this.eval(item, scope));
      case "tuple":
        return { __pyType: "tuple", items: expr.items.map((item) => this.eval(item, scope)) };
      case "set":
        return makeSet(expr.items.map((item) => this.eval(item, scope)));
      case "dict": {
        const entries: [PyVal, PyVal][] = [];
        for (const entry of expr.entries) {
          if (entry.key === null) {
            const unpacked = this.eval(entry.value, scope);
            if (!isDict(unpacked)) throw new PyError("TypeError", "dict unpacking requires a dict");
            for (const pair of unpacked.entries) entries.push(pair);
          } else {
            entries.push([this.eval(entry.key, scope), this.eval(entry.value, scope)]);
          }
        }
        return makeDict(entries);
      }
      case "listcomp": {
        const out: PyVal[] = [];
        this.runComp(expr.clauses, 0, new Scope(scope), (s) => {
          out.push(this.eval(expr.elt, s));
        });
        return out;
      }
      case "setcomp": {
        const out: PyVal[] = [];
        this.runComp(expr.clauses, 0, new Scope(scope), (s) => {
          out.push(this.eval(expr.elt, s));
        });
        return makeSet(out);
      }
      case "dictcomp": {
        const entries: [PyVal, PyVal][] = [];
        this.runComp(expr.clauses, 0, new Scope(scope), (s) => {
          entries.push([this.eval(expr.key, s), this.eval(expr.value, s)]);
        });
        return makeDict(entries);
      }
      case "attr":
        return this.getAttr(this.eval(expr.obj, scope), expr.attr);
      case "index":
        return this.getIndex(this.eval(expr.obj, scope), this.eval(expr.index, scope));
      case "slice": {
        const obj = this.eval(expr.obj, scope);
        const start = expr.start ? this.eval(expr.start, scope) : null;
        const stop = expr.stop ? this.eval(expr.stop, scope) : null;
        const step = expr.step ? this.eval(expr.step, scope) : null;
        return this.applySlice(obj, start, stop, step);
      }
      case "call": {
        const callee = this.eval(expr.callee, scope);
        const args: PyVal[] = [];
        for (const a of expr.args) {
          const val = this.eval(a.value, scope);
          if (a.star) args.push(...toIterable(val));
          else args.push(val);
        }
        const kwargs: Record<string, PyVal> = {};
        for (const kw of expr.kwargs) {
          const val = this.eval(kw.value, scope);
          if (kw.doubleStar) {
            if (!isDict(val)) throw new PyError("TypeError", "argument after ** must be a mapping");
            for (const [k, v] of val.entries) kwargs[pyStr(k)] = v;
          } else if (kw.name) {
            kwargs[kw.name] = val;
          }
        }
        if (isCallable(callee)) return callee.call(args, kwargs);
        if (isClass(callee)) return this.instantiateClass(callee, args, kwargs);
        throw new PyError("TypeError", `object is not callable: ${pyRepr(callee)}`);
      }
      case "lambda": {
        return this.buildFunction("<lambda>", expr.params, [{ kind: "return", value: expr.body }], scope);
      }
    }
  }

  private evalFString(raw: string, scope: Scope): string {
    let out = "";
    let i = 0;
    while (i < raw.length) {
      if (raw[i] === "{" && raw[i + 1] === "{") {
        out += "{";
        i += 2;
      } else if (raw[i] === "}" && raw[i + 1] === "}") {
        out += "}";
        i += 2;
      } else if (raw[i] === "{") {
        let depth = 1;
        let j = i + 1;
        while (j < raw.length && depth > 0) {
          if (raw[j] === "{") depth++;
          else if (raw[j] === "}") depth--;
          j++;
        }
        const inner = raw.slice(i + 1, j - 1);
        const colonIdx = inner.lastIndexOf(":");
        let exprSrc = inner;
        let fmt = "";
        if (colonIdx > 0 && !inner.slice(colonIdx).includes("'") && !inner.slice(colonIdx).includes('"') && !inner.slice(colonIdx).includes("]")) {
          exprSrc = inner.slice(0, colonIdx);
          fmt = inner.slice(colonIdx + 1);
        }
        const parsed = new Parser(tokenize(exprSrc)).parseExpr();
        const val = this.eval(parsed, scope);
        if (fmt) {
          const fixMatch = /^\.(\d+)f$/.exec(fmt);
          if (fixMatch) {
            out += Number(val).toFixed(Number(fixMatch[1]));
          } else {
            out += pyStr(val);
          }
        } else {
          out += pyStr(val);
        }
        i = j;
      } else if (raw[i] === "\\" && i + 1 < raw.length) {
        out += unescapeString(raw.slice(i, i + 2));
        i += 2;
      } else {
        out += raw[i++];
      }
    }
    return out;
  }

  private runComp(clauses: CompClause[], idx: number, scope: Scope, emit: (s: Scope) => void): void {
    if (idx >= clauses.length) {
      emit(scope);
      return;
    }
    const clause = clauses[idx];
    const items = toIterable(this.eval(clause.iter, scope));
    for (const item of items) {
      this.tick();
      this.assignTarget(clause.target, item, scope);
      if (clause.ifs.every((cond) => pyTruthy(this.eval(cond, scope)))) {
        this.runComp(clauses, idx + 1, scope, emit);
      }
    }
  }

  private instantiateClass(
    cls: PyClass,
    args: PyVal[],
    kwargs: Record<string, PyVal>,
  ): PyInstance {
    if (cls.isPydanticModel) {
      return this.instantiatePydantic(cls, kwargs);
    }
    const inst: PyInstance = { __pyType: "instance", cls, attrs: new Map() };
    const init = cls.attrs.get("__init__");
    if (init && isCallable(init)) {
      init.call([inst, ...args], kwargs);
    }
    return inst;
  }

  private instantiatePydantic(
    cls: PyClass,
    kwargs: Record<string, PyVal>,
  ): PyInstance {
    const modelConfig = cls.attrs.get("model_config");
    let extraPolicy = "ignore";
    if (modelConfig && isDict(modelConfig)) {
      const [found, val] = dictGet(modelConfig, "extra");
      if (found && typeof val === "string") extraPolicy = val;
    }

    const declared = new Set<string>(cls.annotations.keys());
    if (extraPolicy === "forbid") {
      for (const k of Object.keys(kwargs)) {
        if (!declared.has(k)) {
          throw new PyError("ValidationError", `Extra inputs are not permitted: '${k}'`);
        }
      }
    }

    const attrs = new Map<string, PyVal>();
    for (const [fieldName, annotation] of cls.annotations) {
      const defaultEntry = cls.attrs.get(fieldName);
      let val: PyVal;
      const provided = Object.prototype.hasOwnProperty.call(kwargs, fieldName);
      if (provided) {
        val = kwargs[fieldName];
      } else if (defaultEntry && isFieldSpec(defaultEntry)) {
        if (!defaultEntry.hasDefault) {
          throw new PyError("ValidationError", `Field required: '${fieldName}'`);
        }
        val = defaultEntry.defaultVal ?? null;
      } else if (defaultEntry !== undefined) {
        val = defaultEntry;
      } else {
        throw new PyError("ValidationError", `Field required: '${fieldName}'`);
      }

      // Validate type annotation
      if (!this.matchesType(val, annotation)) {
        throw new PyError(
          "ValidationError",
          `Invalid type/value for field '${fieldName}': got ${pyRepr(val)}`,
        );
      }

      // Validate Field constraints
      if (defaultEntry && isFieldSpec(defaultEntry)) {
        if (typeof val === "string") {
          if (defaultEntry.minLength !== undefined && val.length < defaultEntry.minLength) {
            throw new PyError("ValidationError", `Field '${fieldName}' shorter than min_length=${defaultEntry.minLength}`);
          }
          if (defaultEntry.maxLength !== undefined && val.length > defaultEntry.maxLength) {
            throw new PyError("ValidationError", `Field '${fieldName}' longer than max_length=${defaultEntry.maxLength}`);
          }
          if (defaultEntry.pattern !== undefined) {
            const rx = new RegExp("^(?:" + defaultEntry.pattern + ")$");
            if (!rx.test(val)) {
              throw new PyError("ValidationError", `Field '${fieldName}' does not match pattern '${defaultEntry.pattern}'`);
            }
          }
        }
        if (typeof val === "number") {
          if (defaultEntry.ge !== undefined && val < defaultEntry.ge) {
            throw new PyError("ValidationError", `Field '${fieldName}' must be >= ${defaultEntry.ge}`);
          }
          if (defaultEntry.le !== undefined && val > defaultEntry.le) {
            throw new PyError("ValidationError", `Field '${fieldName}' must be <= ${defaultEntry.le}`);
          }
          if (defaultEntry.gt !== undefined && val <= defaultEntry.gt) {
            throw new PyError("ValidationError", `Field '${fieldName}' must be > ${defaultEntry.gt}`);
          }
          if (defaultEntry.lt !== undefined && val >= defaultEntry.lt) {
            throw new PyError("ValidationError", `Field '${fieldName}' must be < ${defaultEntry.lt}`);
          }
        }
      }

      // Run @field_validator hooks matching fieldName
      for (const attrVal of cls.attrs.values()) {
        if (isCallable(attrVal) && attrVal.meta?.__validator_fields) {
          const fields = attrVal.meta.__validator_fields as PyVal[];
          if (fields.some((f) => f === fieldName || f === "*")) {
            val = attrVal.call([cls, val], {});
          }
        }
      }

      attrs.set(fieldName, val);
    }

    if (extraPolicy === "allow") {
      for (const [k, v] of Object.entries(kwargs)) {
        if (!declared.has(k)) attrs.set(k, v);
      }
    }

    return { __pyType: "instance", cls, attrs };
  }

  private applyBinary(op: string, a: PyVal, b: PyVal): PyVal {
    if (op === "+") {
      if (typeof a === "string" && typeof b === "string") return a + b;
      if (Array.isArray(a) && Array.isArray(b)) return [...a, ...b];
      if (isTuple(a) && isTuple(b)) return { __pyType: "tuple", items: [...a.items, ...b.items] };
      return Number(a) + Number(b);
    }
    if (op === "-") {
      if (isSet(a) && isSet(b)) {
        return makeSet(a.items.filter((x) => !b.items.some((y) => pyEqual(x, y))));
      }
      return Number(a) - Number(b);
    }
    if (op === "*") {
      if (typeof a === "string" && typeof b === "number") return a.repeat(Math.max(0, b));
      if (typeof b === "string" && typeof a === "number") return b.repeat(Math.max(0, a));
      if (Array.isArray(a) && typeof b === "number") {
        const out: PyVal[] = [];
        for (let i = 0; i < Math.max(0, b); i++) out.push(...a);
        return out;
      }
      return Number(a) * Number(b);
    }
    if (op === "/") {
      const denom = Number(b);
      if (denom === 0) throw new PyError("ZeroDivisionError", "division by zero");
      return Number(a) / denom;
    }
    if (op === "//") {
      const denom = Number(b);
      if (denom === 0) throw new PyError("ZeroDivisionError", "integer division by zero");
      return Math.floor(Number(a) / denom);
    }
    if (op === "%") {
      const denom = Number(b);
      if (denom === 0) throw new PyError("ZeroDivisionError", "modulo by zero");
      return ((Number(a) % denom) + denom) % denom;
    }
    if (op === "**") return Number(a) ** Number(b);
    if (op === "&") {
      if (isSet(a) && isSet(b)) {
        return makeSet(a.items.filter((x) => b.items.some((y) => pyEqual(x, y))));
      }
      return Number(a) & Number(b);
    }
    if (op === "|") {
      if (isSet(a) && isSet(b)) return makeSet([...a.items, ...b.items]);
      if (isDict(a) && isDict(b)) return makeDict([...a.entries, ...b.entries]);
      if (isCallable(a) || isClass(a) || isTypeHint(a) || a === null || b === null) {
        return { __pyType: "type_hint", kind: "union", args: [a, b] };
      }
      return Number(a) | Number(b);
    }
    if (op === "^") {
      if (isSet(a) && isSet(b)) {
        const onlyA = a.items.filter((x) => !b.items.some((y) => pyEqual(x, y)));
        const onlyB = b.items.filter((x) => !a.items.some((y) => pyEqual(x, y)));
        return makeSet([...onlyA, ...onlyB]);
      }
      return Number(a) ^ Number(b);
    }
    throw new PyError("TypeError", `unsupported operator '${op}'`);
  }

  private applyCompare(op: string, a: PyVal, b: PyVal): boolean {
    switch (op) {
      case "==":
        return pyEqual(a, b);
      case "!=":
        return !pyEqual(a, b);
      case "<":
        return pyCompare(a, b) < 0;
      case "<=":
        return pyCompare(a, b) <= 0;
      case ">":
        return pyCompare(a, b) > 0;
      case ">=":
        return pyCompare(a, b) >= 0;
      case "is":
        return a === b;
      case "is not":
        return a !== b;
      case "in":
        return this.contains(b, a);
      case "not in":
        return !this.contains(b, a);
      default:
        throw new PyError("SyntaxError", `unknown compare op ${op}`);
    }
  }

  private contains(container: PyVal, item: PyVal): boolean {
    if (typeof container === "string") return container.includes(String(item));
    if (Array.isArray(container)) return container.some((x) => pyEqual(x, item));
    if (isTuple(container) || isSet(container)) return container.items.some((x) => pyEqual(x, item));
    if (isDict(container)) return dictGet(container, item)[0];
    throw new PyError("TypeError", "argument is not iterable");
  }

  private getIndex(obj: PyVal, idx: PyVal): PyVal {
    if (isTypeHint(obj)) {
      const args = isTuple(idx) ? idx.items : [idx];
      return { __pyType: "type_hint", kind: obj.kind, args };
    }
    if (isCallable(obj) && ["list", "dict", "set", "tuple"].includes(obj.name)) {
      const kind = obj.name as "list" | "dict" | "set" | "tuple";
      const args = isTuple(idx) ? idx.items : [idx];
      return { __pyType: "type_hint", kind, args };
    }
    if (isDict(obj)) {
      const [found, val] = dictGet(obj, idx);
      if (!found) throw new PyError("KeyError", pyRepr(idx));
      return val;
    }
    if (Array.isArray(obj) || isTuple(obj) || typeof obj === "string") {
      const n = Number(idx);
      const len = typeof obj === "string" ? obj.length : Array.isArray(obj) ? obj.length : obj.items.length;
      const real = n < 0 ? len + n : n;
      if (real < 0 || real >= len) throw new PyError("IndexError", "index out of range");
      if (typeof obj === "string") return obj[real];
      return Array.isArray(obj) ? obj[real] : obj.items[real];
    }
    throw new PyError("TypeError", `object is not subscriptable: ${pyRepr(obj)}`);
  }

  private applySlice(obj: PyVal, startVal: PyVal, stopVal: PyVal, stepVal: PyVal): PyVal {
    const seq = typeof obj === "string" ? [...obj] : Array.isArray(obj) ? obj : isTuple(obj) ? obj.items : null;
    if (!seq) throw new PyError("TypeError", "object is not sliceable");
    const len = seq.length;
    const step = stepVal === null ? 1 : Number(stepVal);
    if (step === 0) throw new PyError("ValueError", "slice step cannot be zero");
    const clampIdx = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    let start: number;
    let stop: number;
    if (step > 0) {
      start = startVal === null ? 0 : Number(startVal) < 0 ? len + Number(startVal) : Number(startVal);
      stop = stopVal === null ? len : Number(stopVal) < 0 ? len + Number(stopVal) : Number(stopVal);
      start = clampIdx(start, 0, len);
      stop = clampIdx(stop, 0, len);
    } else {
      start = startVal === null ? len - 1 : Number(startVal) < 0 ? len + Number(startVal) : Number(startVal);
      stop = stopVal === null ? -1 : Number(stopVal) < 0 ? len + Number(stopVal) : Number(stopVal);
      start = clampIdx(start, -1, len - 1);
      stop = clampIdx(stop, -1, len - 1);
    }
    const out: PyVal[] = [];
    if (step > 0) {
      for (let i = start; i < stop; i += step) out.push(seq[i]);
    } else {
      for (let i = start; i > stop; i += step) out.push(seq[i]);
    }
    if (typeof obj === "string") return out.join("");
    if (isTuple(obj)) return { __pyType: "tuple", items: out };
    return out;
  }

  private getAttr(obj: PyVal, attr: string): PyVal {
    if (isModule(obj)) {
      if (attr in obj.exports) return obj.exports[attr];
      throw new PyError("AttributeError", `module '${obj.name}' has no attribute '${attr}'`);
    }
    if (isClass(obj)) {
      if (obj.isPydanticModel && attr === "model_validate") {
        return this.makeFn("model_validate", (args) => {
          const input = args[0];
          if (!isDict(input)) throw new PyError("ValidationError", "Input should be a valid dictionary");
          const kw: Record<string, PyVal> = {};
          for (const [k, v] of input.entries) kw[pyStr(k)] = v;
          return this.instantiatePydantic(obj, kw);
        });
      }
      if (obj.attrs.has(attr)) return obj.attrs.get(attr)!;
      throw new PyError("AttributeError", `type '${obj.name}' has no attribute '${attr}'`);
    }
    if (isInstance(obj)) {
      if (obj.cls.isPydanticModel && attr === "model_dump") {
        return this.makeFn("model_dump", () =>
          makeDict([...obj.attrs.entries()].map(([k, v]) => [k, deepCopyVal(v)])),
        );
      }
      if (obj.attrs.has(attr)) return obj.attrs.get(attr)!;
      const method = obj.cls.attrs.get(attr);
      if (method && isCallable(method)) {
        return this.makeFn(attr, (args, kw) => method.call([obj, ...args], kw));
      }
      throw new PyError("AttributeError", `'${obj.cls.name}' object has no attribute '${attr}'`);
    }
    if (typeof obj === "string") return this.getStringMethod(obj, attr);
    if (Array.isArray(obj)) return this.getListMethod(obj, attr);
    if (isDict(obj)) return this.getDictMethod(obj, attr);
    if (isSet(obj)) return this.getSetMethod(obj, attr);
    throw new PyError("AttributeError", `object has no attribute '${attr}'`);
  }

  private getStringMethod(s: string, attr: string): PyVal {
    switch (attr) {
      case "strip":
        return this.makeFn("strip", (a) => {
          if (!a[0]) return s.trim();
          const chars = String(a[0]).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          return s.replace(new RegExp(`^[${chars}]+|[${chars}]+$`, "g"), "");
        });
      case "lstrip":
        return this.makeFn("lstrip", () => s.trimStart());
      case "rstrip":
        return this.makeFn("rstrip", () => s.trimEnd());
      case "lower":
        return this.makeFn("lower", () => s.toLowerCase());
      case "upper":
        return this.makeFn("upper", () => s.toUpperCase());
      case "startswith":
        return this.makeFn("startswith", (a) => {
          const p = a[0];
          if (isTuple(p)) return p.items.some((x) => s.startsWith(String(x)));
          return s.startsWith(String(p));
        });
      case "endswith":
        return this.makeFn("endswith", (a) => {
          const p = a[0];
          if (isTuple(p)) return p.items.some((x) => s.endsWith(String(x)));
          return s.endsWith(String(p));
        });
      case "replace":
        return this.makeFn("replace", (a) => {
          const from = String(a[0]);
          const to = String(a[1]);
          if (a[2] !== undefined) {
            let count = Number(a[2]);
            let res = s;
            let idx = 0;
            while (count > 0 && (idx = res.indexOf(from, idx)) !== -1) {
              res = res.slice(0, idx) + to + res.slice(idx + from.length);
              idx += to.length;
              count--;
            }
            return res;
          }
          return s.split(from).join(to);
        });
      case "split":
        return this.makeFn("split", (a) => {
          if (a[0] === undefined || a[0] === null) {
            const trimmed = s.trim();
            return trimmed ? trimmed.split(/\s+/) : [];
          }
          const sep = String(a[0]);
          if (a[1] !== undefined) {
            const max = Number(a[1]);
            const parts = s.split(sep);
            if (parts.length <= max) return parts;
            return [...parts.slice(0, max), parts.slice(max).join(sep)];
          }
          return s.split(sep);
        });
      case "splitlines":
        return this.makeFn("splitlines", () => (s === "" ? [] : s.split(/\r?\n/)));
      case "join":
        return this.makeFn("join", (a) => toIterable(a[0]).map(String).join(s));
      case "count":
        return this.makeFn("count", (a) => {
          const sub = String(a[0]);
          if (!sub) return s.length + 1;
          return s.split(sub).length - 1;
        });
      case "find":
        return this.makeFn("find", (a) => s.indexOf(String(a[0])));
      case "isdigit":
        return this.makeFn("isdigit", () => /^\d+$/.test(s));
      case "isalnum":
        return this.makeFn("isalnum", () => /^[A-Za-z0-9]+$/.test(s));
      default:
        throw new PyError("AttributeError", `'str' object has no attribute '${attr}'`);
    }
  }

  private getListMethod(arr: PyVal[], attr: string): PyVal {
    switch (attr) {
      case "append":
        return this.makeFn("append", (a) => {
          arr.push(a[0]);
          return null;
        });
      case "extend":
        return this.makeFn("extend", (a) => {
          arr.push(...toIterable(a[0]));
          return null;
        });
      case "pop":
        return this.makeFn("pop", (a) => {
          if (arr.length === 0) throw new PyError("IndexError", "pop from empty list");
          const idx = a[0] === undefined ? arr.length - 1 : Number(a[0]);
          const real = idx < 0 ? arr.length + idx : idx;
          return arr.splice(real, 1)[0];
        });
      case "copy":
        return this.makeFn("copy", () => [...arr]);
      case "count":
        return this.makeFn("count", (a) => arr.filter((x) => pyEqual(x, a[0])).length);
      case "sort":
        return this.makeFn("sort", (_a, kw) => {
          const reverse = kw.reverse ? pyTruthy(kw.reverse) : false;
          const keyFn = kw.key;
          arr.sort((a, b) => {
            const ka = keyFn && isCallable(keyFn) ? keyFn.call([a], {}) : a;
            const kb = keyFn && isCallable(keyFn) ? keyFn.call([b], {}) : b;
            const c = pyCompare(ka, kb);
            return reverse ? -c : c;
          });
          return null;
        });
      default:
        throw new PyError("AttributeError", `'list' object has no attribute '${attr}'`);
    }
  }

  private getDictMethod(d: PyDict, attr: string): PyVal {
    switch (attr) {
      case "get":
        return this.makeFn("get", (a) => {
          const [found, val] = dictGet(d, a[0]);
          return found ? val : (a[1] ?? null);
        });
      case "keys":
        return this.makeFn("keys", () => d.entries.map(([k]) => k));
      case "values":
        return this.makeFn("values", () => d.entries.map(([, v]) => v));
      case "items":
        return this.makeFn("items", () =>
          d.entries.map(([k, v]): PyTuple => ({ __pyType: "tuple", items: [k, v] })),
        );
      case "copy":
        return this.makeFn("copy", () => makeDict(d.entries.map(([k, v]) => [k, v])));
      case "update":
        return this.makeFn("update", (a) => {
          if (a[0] && isDict(a[0])) {
            for (const [k, v] of a[0].entries) dictSet(d, k, v);
          }
          return null;
        });
      case "pop":
        return this.makeFn("pop", (a) => {
          const idx = d.entries.findIndex(([ek]) => pyEqual(ek, a[0]));
          if (idx >= 0) return d.entries.splice(idx, 1)[0][1];
          if (a.length > 1) return a[1];
          throw new PyError("KeyError", pyRepr(a[0]));
        });
      default:
        throw new PyError("AttributeError", `'dict' object has no attribute '${attr}'`);
    }
  }

  private getSetMethod(s: PySet, attr: string): PyVal {
    switch (attr) {
      case "add":
        return this.makeFn("add", (a) => {
          if (!s.items.some((x) => pyEqual(x, a[0]))) s.items.push(a[0]);
          return null;
        });
      case "discard":
        return this.makeFn("discard", (a) => {
          const idx = s.items.findIndex((x) => pyEqual(x, a[0]));
          if (idx >= 0) s.items.splice(idx, 1);
          return null;
        });
      case "intersection":
        return this.makeFn("intersection", (a) => {
          const other = toIterable(a[0]);
          return makeSet(s.items.filter((x) => other.some((y) => pyEqual(x, y))));
        });
      case "union":
        return this.makeFn("union", (a) => makeSet([...s.items, ...toIterable(a[0])]));
      case "difference":
        return this.makeFn("difference", (a) => {
          const other = toIterable(a[0]);
          return makeSet(s.items.filter((x) => !other.some((y) => pyEqual(x, y))));
        });
      default:
        throw new PyError("AttributeError", `'set' object has no attribute '${attr}'`);
    }
  }
}

/**
 * Execute learner Python code against deterministic assertion checks 100% offline.
 * Each check runs in a fresh interpreter instance so tests cannot leak mutable state.
 */
export function runOfflinePythonChecks(
  source: string,
  checks: readonly string[],
  prelude = "",
): PythonResult {
  const fullSource = prelude ? `${prelude}\n${source}` : source;

  // First syntax-check & load once to surface compile/import errors cleanly.
  try {
    const probe = new Interpreter();
    probe.exec(fullSource);
  } catch (err) {
    return {
      cases: [],
      output: "",
      error: err instanceof Error ? err.message : String(err),
    };
  }

  const cases: PythonCase[] = [];
  let combinedOutput = "";

  for (const check of checks) {
    const item: PythonCase = { test: check, passed: false };
    try {
      const interp = new Interpreter();
      interp.exec(fullSource);
      interp.exec(check);
      item.passed = true;
      if (interp.getOutput()) combinedOutput += interp.getOutput();
    } catch (err) {
      item.passed = false;
      item.error = err instanceof Error ? err.message : String(err);
    }
    cases.push(item);
  }

  return {
    cases,
    output: combinedOutput.slice(0, 2500),
  };
}
