/**
 * C -> TypeScript translator for the egame / start / end code files.
 *
 * Produces a first draft that keeps the original structure and names: globals
 * become accesses to the generated data segment (`D.name`), commData/gameData go
 * to the COMM segment, int locals wrap like their C types on assignment, `/`
 * becomes truncating division, casts become wrap helpers, and pointer derefs
 * go through byte-addressed peek/poke helpers. Anything it cannot translate is
 * emitted as a call to an undefined `__c2ts_*` function, so the TypeScript
 * compiler flags every spot that needs a hand fix.
 *
 *   npx tsx tools/c2ts.ts <outDir> <data.c> -- <headers...> -- <code.c ...>
 */
import fs from 'node:fs';
import path from 'node:path';
import {
    type CType, type Global, type Prim, type Tok, PRIMS, Parser, collectDefines, defines, enums, parseData, parseHeader,
    preprocess, sizeOf, structs, tokenize, unescape
} from './cgen';

type Ty = CType | { k: 'void' } | { k: 'fn'; ret: Ty };
const T16: Ty = { k: 'prim', p: 'i16' };
const T32: Ty = { k: 'prim', p: 'i32' };
const VOID: Ty = { k: 'void' };

interface FnSig {
    name: string;
    ret: Ty;
    params: { name: string; type: Ty }[];
    file: string;
    defined: boolean;
}

const QUALIFIERS = new Set(['FAR', 'far', 'NEAR', 'near', 'CDECL', 'cdecl', '_cdecl', '__cdecl', 'HUGE', 'huge', 'pascal', 'interrupt', '_interrupt', 'register', 'volatile', 'inline', '__inline']);
const RESERVED = new Set(['new', 'function', 'var', 'let', 'in', 'of', 'delete', 'this', 'class', 'arguments', 'eval', 'yield', 'await', 'export', 'import', 'super', 'typeof', 'instanceof', 'with', 'package', 'interface', 'private', 'protected', 'public', 'any', 'number', 'string', 'D', 'ADDR', 'mem', 'comm', 'Math', 'Number', 'String', 'Object', 'Array', 'undefined', 'NaN', 'Infinity', 'name', 'length', 'top']);
const jsName = (n: string) => (RESERVED.has(n) ? n + '_' : n);

// ---------------------------------------------------------------- macros
interface Macro { params: string[] | null; body: Tok[] }
const macros = new Map<string, Macro>();
function collectMacros(src: string) {
    src = src.split(String.fromCharCode(13)).join('');
    // join continuation lines
    src = src.replace(/\\\n/g, ' ');
    for (const line of src.split('\n')) {
        const m = /^\s*#\s*define\s+([A-Za-z_]\w*)(\(([^)]*)\))?\s*(.*)$/.exec(line);
        if (!m) continue;
        const [, name, hasParams, plist, body] = m;
        if (['FAR', 'NEAR', 'CDECL', 'HUGE', 'pascal', 'far', 'near'].includes(name)) continue;
        const bodyText = body.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '').trim();
        if (!bodyText && !hasParams) continue;
        try {
            macros.set(name, { params: hasParams ? plist.split(',').map(s => s.trim()).filter(Boolean) : null, body: tokenize(bodyText) });
        } catch { /* ignore */ }
    }
}
function expandMacros(toks: Tok[], depth = 0): Tok[] {
    if (depth > 8) return toks;
    const out: Tok[] = [];
    let changed = false;
    for (let i = 0; i < toks.length; i++) {
        const t = toks[i];
        const prevTok = out[out.length - 1];
        const afterMember = prevTok && prevTok.t === 'p' && (prevTok.v === '.' || prevTok.v === '->');
        const m = t.t === 'id' && (!afterMember || macros.get(t.v)?.body.length === 1) ? macros.get(t.v) : undefined;
        if (!m) {
            out.push(t);
            continue;
        }
        if (m.params === null) {
            // object-like: only expand when it is not a plain number constant we can keep symbolic
            const typeish = m.body.length > 0 && m.body[0].t === 'id' && (PRIMS[m.body[0].v] !== undefined || ['unsigned', 'signed', 'struct', 'union', 'void', 'const', 'static', 'far', 'near'].includes(m.body[0].v));
            if (m.body.length === 1 || typeish) out.push(...m.body);
            else out.push({ t: 'p', v: '(' }, ...m.body, { t: 'p', v: ')' });
            changed = true;
            continue;
        }
        if (toks[i + 1]?.v !== '(') {
            out.push(t);
            continue;
        }
        // collect args
        const args: Tok[][] = [[]];
        let depthP = 0, j = i + 2;
        for (; j < toks.length; j++) {
            const v = toks[j].v;
            if (toks[j].t === 'p' && (v === '(' || v === '[')) depthP++;
            if (toks[j].t === 'p' && (v === ')' || v === ']')) {
                if (depthP === 0) break;
                depthP--;
            }
            if (toks[j].t === 'p' && v === ',' && depthP === 0) {
                args.push([]);
                continue;
            }
            args[args.length - 1].push(toks[j]);
        }
        const sub: Tok[] = [];
        for (const b of m.body) {
            const k = b.t === 'id' ? m.params.indexOf(b.v) : -1;
            const a = args[k] ?? [];
            const argTypeish = a.length > 0 && a[0].t === 'id' && (PRIMS[a[0].v] !== undefined || ['unsigned', 'signed', 'struct', 'union', 'void', 'const'].includes(a[0].v));
            if (k >= 0 && (a.length === 1 || argTypeish)) sub.push(...a);
            else if (k >= 0) sub.push({ t: 'p', v: '(' }, ...a, { t: 'p', v: ')' });
            else sub.push(b);
        }
        if (!sub.length) sub.push({ t: 'num', v: '0' });
        out.push({ t: 'p', v: '(' }, ...sub, { t: 'p', v: ')' });
        i = j;
        changed = true;
    }
    return changed ? expandMacros(out, depth + 1) : out;
}

// ---------------------------------------------------------------- AST
type Expr =
    | { k: 'num'; v: number; raw: string }
    | { k: 'str'; bytes: number[] }
    | { k: 'id'; name: string }
    | { k: 'call'; fn: Expr; args: Expr[] }
    | { k: 'index'; a: Expr; i: Expr }
    | { k: 'member'; a: Expr; name: string; arrow: boolean }
    | { k: 'unary'; op: string; e: Expr }
    | { k: 'postfix'; op: string; e: Expr }
    | { k: 'binary'; op: string; l: Expr; r: Expr }
    | { k: 'assign'; op: string; l: Expr; r: Expr }
    | { k: 'cond'; c: Expr; a: Expr; b: Expr }
    | { k: 'cast'; t: Ty; e: Expr }
    | { k: 'sizeof'; t?: Ty; e?: Expr }
    | { k: 'comma'; list: Expr[] };

type Stmt =
    | { k: 'block'; body: Stmt[] }
    | { k: 'decl'; vars: { name: string; type: Ty; init?: Expr | Expr[]; isStatic: boolean }[] }
    | { k: 'expr'; e: Expr }
    | { k: 'if'; c: Expr; t: Stmt; f?: Stmt }
    | { k: 'while'; c: Expr; body: Stmt }
    | { k: 'do'; c: Expr; body: Stmt }
    | { k: 'for'; init?: Expr | Stmt; c?: Expr; step?: Expr; body: Stmt }
    | { k: 'switch'; e: Expr; body: Stmt }
    | { k: 'case'; e: Expr }
    | { k: 'default' }
    | { k: 'break' }
    | { k: 'continue' }
    | { k: 'return'; e?: Expr }
    | { k: 'goto'; label: string }
    | { k: 'label'; label: string }
    | { k: 'empty' };

class CParser extends Parser {
    constructor(toks: Tok[], readonly typedefs: Map<string, Ty>) {
        super(toks);
    }
    skipQual() {
        while (this.peek() && this.peek().t === 'id' && QUALIFIERS.has(this.peek().v)) this.next();
    }
    isTypeStart(): boolean {
        let o = 0;
        while (this.peek(o) && ['const', 'static', 'extern', 'register', 'volatile', 'unsigned', 'signed'].includes(this.peek(o).v)) {
            if (this.peek(o).v === 'unsigned' || this.peek(o).v === 'signed') return true;
            o++;
        }
        const t = this.peek(o);
        if (!t || t.t !== 'id') return false;
        return t.v === 'void' || t.v === 'struct' || t.v === 'union' || !!PRIMS[t.v] || this.typedefs.has(t.v);
    }
    /** base type incl. void and typedefs. */
    cBase(): { t: Ty; far: boolean; isStatic: boolean } | null {
        let isStatic = false;
        while (this.is('static') || this.is('extern') || this.is('const') || this.is('register') || this.is('volatile')) {
            if (this.is('static')) isStatic = true;
            this.next();
        }
        this.skipQual();
        if (this.is('void')) {
            this.next();
            while (this.is('const')) this.next();
            let far = false;
            while (this.peek()?.t === 'id' && QUALIFIERS.has(this.peek().v)) { far ||= this.peek().v === 'FAR' || this.peek().v === 'far'; this.next(); }
            return { t: VOID, far, isStatic };
        }
        const td = this.peek()?.t === 'id' ? this.typedefs.get(this.peek().v) : undefined;
        if (td) {
            this.next();
            while (this.is('const')) this.next();
            return { t: td, far: false, isStatic };
        }
        const b = this.baseType();
        if (!b) return null;
        this.skipQual();
        return { t: b.t, far: b.far, isStatic };
    }
    /** declarator without the name requirement (abstract declarators in casts/params). */
    cDeclarator(base: Ty, abstract = false): { name: string; type: Ty; fnParams?: { name: string; type: Ty }[] } {
        let t: Ty = base;
        this.skipQual();
        while (this.is('*')) {
            this.next();
            t = { k: 'ptr', to: t as CType, far: false };
            while (this.is('const')) this.next();
            this.skipQual();
        }
        let name = '';
        if (this.is('(') && this.is('*', 1)) {
            // function pointer: (*name)(...)
            this.next(); this.next();
            this.skipQual();
            if (this.peek().t === 'id') name = this.next().v;
            this.eat(')');
            this.skipParens();
            return { name, type: { k: 'ptr', to: { k: 'prim', p: 'u16' }, far: false } };
        }
        if (!abstract || this.peek()?.t === 'id') {
            if (this.peek()?.t === 'id' && !QUALIFIERS.has(this.peek().v)) name = this.next().v;
        }
        let fnParams: { name: string; type: Ty }[] | undefined;
        if (this.is('(') && name) {
            fnParams = this.paramList();
            return { name, type: { k: 'fn', ret: t }, fnParams };
        }
        const dims: number[] = [];
        while (this.is('[')) {
            this.next();
            if (this.is(']')) dims.push(-1);
            else dims.push(this.expr());
            this.eat(']');
        }
        for (let d = dims.length - 1; d >= 0; d--) t = { k: 'arr', of: t as CType, n: dims[d] };
        return { name, type: t };
    }
    skipParens() {
        this.eat('(');
        let d = 1;
        while (d > 0) {
            const v = this.next().v;
            if (v === '(') d++;
            if (v === ')') d--;
        }
    }
    paramList(): { name: string; type: Ty }[] {
        this.eat('(');
        const ps: { name: string; type: Ty }[] = [];
        if (this.is('void') && this.is(')', 1)) { this.next(); this.next(); return ps; }
        while (!this.is(')')) {
            if (this.is('...')) { this.next(); ps.push({ name: '...rest', type: T16 }); continue; }
            // K&R: identifiers only, their types follow the parameter list
            if (this.peek().t === 'id' && !this.isTypeStart() && (this.is(',', 1) || this.is(')', 1))) {
                ps.push({ name: this.next().v, type: T16 });
                if (this.is(',')) this.next();
                continue;
            }
            const b = this.cBase();
            if (!b) throw new Error(`param type expected near ${this.context()}`);
            const d = this.cDeclarator(b.t, true);
            let ty = d.type;
            if (ty.k === 'arr') ty = { k: 'ptr', to: ty.of, far: false };
            ps.push({ name: d.name || `arg${ps.length}`, type: ty });
            if (this.is(',')) this.next();
        }
        this.eat(')');
        return ps;
    }

    // ------------------------------------------------ expressions
    cExpr(): Expr {
        const e = this.assignment();
        if (this.is(',')) {
            const list = [e];
            while (this.is(',')) { this.next(); list.push(this.assignment()); }
            return { k: 'comma', list };
        }
        return e;
    }
    assignment(): Expr {
        const l = this.conditional();
        const t = this.peek();
        if (t && t.t === 'p' && ['=', '+=', '-=', '*=', '/=', '%=', '<<=', '>>=', '&=', '^=', '|='].includes(t.v)) {
            this.next();
            const r = this.assignment();
            return { k: 'assign', op: t.v, l, r };
        }
        return l;
    }
    conditional(): Expr {
        const c = this.bin(0);
        if (this.is('?')) {
            this.next();
            const a = this.cExpr();
            this.eat(':');
            const b = this.conditional();
            return { k: 'cond', c, a, b };
        }
        return c;
    }
    bin(min: number): Expr {
        let l = this.cUnary();
        for (;;) {
            const t = this.peek();
            if (!t || t.t !== 'p') return l;
            const p = Parser.PREC[t.v];
            if (p === undefined || p <= min) return l;
            this.next();
            const r = this.bin(p);
            l = { k: 'binary', op: t.v, l, r };
        }
    }
    isCast(): boolean {
        if (!this.is('(')) return false;
        const save = this.i;
        this.next();
        const r = this.isTypeStart();
        this.i = save;
        return r;
    }
    cUnary(): Expr {
        const t = this.peek();
        if (t.t === 'p') {
            if (['-', '+', '!', '~', '*', '&'].includes(t.v)) { this.next(); return { k: 'unary', op: t.v, e: this.cUnary() }; }
            if (t.v === '++' || t.v === '--') { this.next(); return { k: 'unary', op: t.v, e: this.cUnary() }; }
            if (this.isCast()) {
                this.next();
                const b = this.cBase()!;
                const d = this.cDeclarator(b.t, true);
                this.eat(')');
                return { k: 'cast', t: d.type, e: this.cUnary() };
            }
        }
        if (t.t === 'id' && t.v === 'sizeof') {
            this.next();
            if (this.isCast()) {
                this.next();
                const b = this.cBase()!;
                const d = this.cDeclarator(b.t, true);
                this.eat(')');
                return { k: 'sizeof', t: d.type };
            }
            return { k: 'sizeof', e: this.cUnary() };
        }
        return this.postfix();
    }
    postfix(): Expr {
        let e = this.primary();
        for (;;) {
            if (this.is('[')) { this.next(); const i = this.cExpr(); this.eat(']'); e = { k: 'index', a: e, i }; continue; }
            if (this.is('(')) {
                this.next();
                const args: Expr[] = [];
                while (!this.is(')')) { args.push(this.assignment()); if (this.is(',')) this.next(); }
                this.eat(')');
                e = { k: 'call', fn: e, args };
                continue;
            }
            if (this.is('.') || this.is('->')) { const arrow = this.next().v === '->'; e = { k: 'member', a: e, name: this.next().v, arrow }; continue; }
            if (this.is('++') || this.is('--')) { e = { k: 'postfix', op: this.next().v, e }; continue; }
            return e;
        }
    }
    primary(): Expr {
        const t = this.next();
        if (t.t === 'num') {
            const raw = t.v.replace(/[uUlL]+$/, '');
            return { k: 'num', v: Number(raw.length > 1 && raw[0] === '0' && /^[0-7]+$/.test(raw) ? parseInt(raw, 8) : raw), raw };
        }
        if (t.t === 'chr') return { k: 'num', v: unescape(t.v.slice(1, -1))[0], raw: t.v };
        if (t.t === 'str') {
            const bytes = unescape(t.v.slice(1, -1));
            while (this.peek()?.t === 'str') bytes.push(...unescape(this.next().v.slice(1, -1)));
            return { k: 'str', bytes };
        }
        if (t.t === 'id') return { k: 'id', name: t.v };
        if (t.v === '(') { const e = this.cExpr(); this.eat(')'); return e; }
        throw new Error(`unexpected ${t.v} near ${this.context()}`);
    }

    // ------------------------------------------------ statements
    stmt(): Stmt {
        const t = this.peek();
        if (t.v === '{' && t.t === 'p') return this.block();
        if (t.v === ';') { this.next(); return { k: 'empty' }; }
        if (t.t === 'id') {
            switch (t.v) {
                case 'if': {
                    this.next(); this.eat('(');
                    const c = this.cExpr(); this.eat(')');
                    const th = this.stmt();
                    let f: Stmt | undefined;
                    if (this.is('else')) { this.next(); f = this.stmt(); }
                    return { k: 'if', c, t: th, f };
                }
                case 'while': { this.next(); this.eat('('); const c = this.cExpr(); this.eat(')'); return { k: 'while', c, body: this.stmt() }; }
                case 'do': {
                    this.next();
                    const body = this.stmt();
                    this.eat('while'); this.eat('(');
                    const c = this.cExpr(); this.eat(')'); this.eat(';');
                    return { k: 'do', c, body };
                }
                case 'for': {
                    this.next(); this.eat('(');
                    let init: Expr | Stmt | undefined;
                    if (!this.is(';')) init = this.isTypeStart() ? this.decl() : this.cExpr();
                    if (!init || init.k !== 'decl') this.eat(';');
                    const c = this.is(';') ? undefined : this.cExpr(); this.eat(';');
                    const step = this.is(')') ? undefined : this.cExpr(); this.eat(')');
                    return { k: 'for', init, c, step, body: this.stmt() };
                }
                case 'switch': { this.next(); this.eat('('); const e = this.cExpr(); this.eat(')'); return { k: 'switch', e, body: this.stmt() }; }
                case 'case': { this.next(); const e = this.conditional(); this.eat(':'); return { k: 'case', e }; }
                case 'default': if (this.is(':', 1)) { this.next(); this.next(); return { k: 'default' }; } break;
                case 'break': this.next(); this.eat(';'); return { k: 'break' };
                case 'continue': this.next(); this.eat(';'); return { k: 'continue' };
                case 'return': { this.next(); const e = this.is(';') ? undefined : this.cExpr(); this.eat(';'); return { k: 'return', e }; }
                case 'goto': { this.next(); const label = this.next().v; this.eat(';'); return { k: 'goto', label }; }
            }
            if (t.v === 'enum' || (t.v === 'typedef' && this.is('enum', 1))) { this.enumDecl(); return { k: 'empty' }; }
            if (this.is(':', 1) && !this.is('default')) { this.next(); this.next(); return { k: 'label', label: t.v }; }
            if (this.isTypeStart()) return this.decl();
        }
        const e = this.cExpr();
        this.eat(';');
        return { k: 'expr', e };
    }
    enumDecl() {
        if (this.is('typedef')) this.next();
        this.eat('enum');
        if (this.peek().t === 'id') this.next();
        this.eat('{');
        let v = 0;
        while (!this.is('}')) {
            const n = this.next().v;
            if (this.is('=')) { this.next(); v = this.expr(); }
            enums.set(n, v++);
            if (this.is(',')) this.next();
        }
        this.eat('}');
        while (!this.is(';')) this.next();
        this.eat(';');
    }
    block(): Stmt {
        this.eat('{');
        const body: Stmt[] = [];
        while (!this.is('}')) body.push(this.stmt());
        this.eat('}');
        return { k: 'block', body };
    }
    decl(): Stmt {
        const b = this.cBase();
        if (!b) throw new Error(`decl near ${this.context()}`);
        const vars: { name: string; type: Ty; init?: Expr | Expr[]; isStatic: boolean }[] = [];
        for (;;) {
            const d = this.cDeclarator(b.t);
            let init: Expr | Expr[] | undefined;
            if (this.is('=')) {
                this.next();
                if (this.is('{')) {
                    this.next();
                    const list: Expr[] = [];
                    while (!this.is('}')) { list.push(this.assignment()); if (this.is(',')) this.next(); }
                    this.eat('}');
                    init = list;
                } else init = this.assignment();
            }
            if (d.type.k === 'arr' && d.type.n === -1) {
                const n = Array.isArray(init) ? init.length : init && init.k === 'str' ? init.bytes.length + 1 : 0;
                d.type = { ...d.type, n };
            }
            vars.push({ name: d.name, type: d.type, init, isStatic: b.isStatic });
            if (this.is(',')) { this.next(); continue; }
            break;
        }
        this.eat(';');
        return { k: 'decl', vars };
    }
}

// ---------------------------------------------------------------- world knowledge
const globals = new Map<string, Ty>();
const generatedStructs = new Set<string>();
const fns = new Map<string, FnSig>();
/** Functions that block in the original (key and retrace waits) and everything that calls them: emitted async. */
const asyncNames = new Set<string>();
/** Every function name called anywhere inside an AST node. */
function calledNames(node: unknown, out: Set<string>) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
        for (const n of node) calledNames(n, out);
        return;
    }
    const o = node as { k?: string; fn?: { k: string; name?: string } };
    if (o.k === 'call' && o.fn?.k === 'id' && o.fn.name) out.add(o.fn.name);
    for (const v of Object.values(o)) if (v && typeof v === 'object') calledNames(v, out);
}
const usedStructs = new Set<string>();
/** Variables outside the near data segment (egext X): their C types. */
const XVARS: Record<string, Ty> = { g_world3dData: { k: 'arr', of: { k: 'prim', p: 'u8' }, n: 0x10000 } };
const SPECIAL_GLOBALS: Record<string, string> = { commData: 'comm.commData', gameData: 'comm.gameData' };

function primOf(t: Ty | null | undefined): Prim | null {
    return t && t.k === 'prim' ? t.p : null;
}
const isPtrLike = (t: Ty | null | undefined) => !!t && (t.k === 'ptr' || t.k === 'arr');
const pointee = (t: Ty | null | undefined): Ty | null => (t && t.k === 'ptr' ? t.to : t && t.k === 'arr' ? t.of : null);
function tySize(t: Ty): number {
    if (t.k === 'void' || t.k === 'fn') return 1;
    try { return sizeOf(t); } catch { return 1; }
}
function structOf(t: Ty | null): string | null {
    if (!t) return null;
    if (t.k === 'struct') return t.name;
    return null;
}
const WRAP: Record<Prim, string> = { i8: 'i8', u8: 'u8', i16: 'i16', u16: 'u16', i32: 'i32', u32: 'u32' };

// ---------------------------------------------------------------- emitter
class FnEmitter {
    scopes: Map<string, Ty>[] = [];
    out: string[] = [];
    externs: Set<string>;
    imports: Set<string>;
    statics: string[];
    constructor(readonly fn: FnSig, readonly fileVars: Map<string, Ty>, externs: Set<string>, imports: Set<string>, statics: string[]) {
        this.externs = externs;
        this.imports = imports;
        this.statics = statics;
    }
    local(name: string): Ty | undefined {
        for (let i = this.scopes.length - 1; i >= 0; i--) { const t = this.scopes[i].get(name); if (t) return t; }
        return undefined;
    }
    staticNames = new Map<string, string>();
    /** Scalar locals whose address is taken: kept in a 1-element typed array. */
    boxed = new Set<string>();

    // -------- types
    typeOf(e: Expr): Ty | null {
        switch (e.k) {
            case 'num': return T16;
            case 'str': return { k: 'ptr', to: { k: 'prim', p: 'i8' }, far: false };
            case 'id': {
                const l = this.local(e.name);
                if (l) return l;
                if (this.fileVars.has(e.name)) return this.fileVars.get(e.name)!;
                if (globals.has(e.name)) return globals.get(e.name)!;
                if (XVARS[e.name]) return XVARS[e.name];
                if (enums.has(e.name)) return T16;
                const f = fns.get(e.name);
                if (f) return { k: 'fn', ret: f.ret };
                return null;
            }
            case 'call': {
                if (e.fn.k === 'id') { const f = fns.get(e.fn.name); return f ? f.ret : T16; }
                return T16;
            }
            case 'index': return pointee(this.typeOf(e.a));
            case 'member': {
                let bt = this.typeOf(e.a);
                if (e.arrow) bt = pointee(bt);
                const sn = structOf(bt);
                if (!sn) return null;
                const sd = structs.get(sn);
                const f = sd?.fields.find(f => f.name === e.name);
                if (!f) return null;
                if (f.type.k === 'union') return null;
                return f.type;
            }
            case 'unary': {
                if (e.op === '*') return pointee(this.typeOf(e.e));
                if (e.op === '&') { const t = this.typeOf(e.e); return t && t.k !== 'void' && t.k !== 'fn' ? { k: 'ptr', to: t, far: false } : null; }
                if (e.op === '!') return T16;
                return this.arith(this.typeOf(e.e));
            }
            case 'postfix': return this.typeOf(e.e);
            case 'binary': {
                if (['==', '!=', '<', '>', '<=', '>=', '&&', '||'].includes(e.op)) return T16;
                const l = this.typeOf(e.l), r = this.typeOf(e.r);
                if ((e.op === '+' || e.op === '-') && isPtrLike(l)) return l && l.k === 'arr' ? { k: 'ptr', to: l.of, far: false } : l;
                if (e.op === '+' && isPtrLike(r)) return r;
                if (e.op === '<<' || e.op === '>>') return this.arith(l);
                const pl = primOf(this.arith(l)), pr = primOf(this.arith(r));
                if (pl === 'u32' || pr === 'u32') return { k: 'prim', p: 'u32' };
                if (pl === 'i32' || pr === 'i32') return T32;
                if (pl === 'u16' || pr === 'u16') return { k: 'prim', p: 'u16' };
                return T16;
            }
            case 'assign': return this.typeOf(e.l);
            case 'cond': return this.typeOf(e.a) ?? this.typeOf(e.b);
            case 'cast': return e.t;
            case 'sizeof': return T16;
            case 'comma': return this.typeOf(e.list[e.list.length - 1]);
        }
    }
    /** integer promotion: char -> int (16 bit). */
    arith(t: Ty | null): Ty | null {
        const p = primOf(t);
        if (p === 'i8' || p === 'u8') return T16;
        return t;
    }
    isUnsigned16(e: Expr) {
        return primOf(this.arith(this.typeOf(e))) === 'u16';
    }

    // -------- expressions
    /** ctx 'cond': a JS truthiness context. */
    ex(e: Expr, ctx: 'value' | 'cond' = 'value'): string {
        switch (e.k) {
            case 'num': return e.raw.startsWith("'") ? `${e.v}` : e.raw.toLowerCase().startsWith('0x') ? `0x${e.v.toString(16)}` : `${e.v}`;
            case 'str': return JSON.stringify(String.fromCharCode(...e.bytes)).replace(/[\u0080-ÿ]/g, c => `\\x${c.charCodeAt(0).toString(16)}`);
            case 'id': return this.idName(e.name);
            case 'call': return this.call(e);
            case 'index': return this.indexRead(e);
            case 'member': {
                const base = this.ex(e.a);
                if (e.arrow) {
                    const sn = structOf(pointee(this.typeOf(e.a)));
                    if (sn && !sn.startsWith('Anon') && !(e.a.k === 'id' && SPECIAL_GLOBALS[e.a.name])) {
                        usedStructs.add(sn);
                        return `at(${sn}, ${base}).${e.name}`;
                    }
                }
                return `${base}.${e.name}`;
            }
            case 'unary': return this.unary(e, ctx);
            case 'postfix': return this.incdec(e.e, e.op, true);
            case 'binary': return this.binary(e, ctx);
            case 'assign': return this.assign(e);
            case 'cond': return `(${this.ex(e.c, 'cond')} ? ${this.ex(e.a)} : ${this.ex(e.b)})`;
            case 'cast': return this.cast(e);
            case 'sizeof': {
                if (e.t) return `${tySize(e.t)}`;
                const t = this.typeOf(e.e!);
                return t ? `${tySize(t)}` : `__c2ts_sizeof(${this.ex(e.e!)})`;
            }
            case 'comma': return `(${e.list.map(x => this.ex(x)).join(', ')})`;
        }
    }
    idName(name: string, callee = false): string {
        if (this.local(name)) {
            if (this.boxed.has(name) && primOf(this.local(name))) return `${name}__[0]`;
            return this.staticNames.get(name) ?? jsName(name);
        }
        if (this.fileVars.has(name)) return jsName(name);
        if (SPECIAL_GLOBALS[name]) return SPECIAL_GLOBALS[name];
        if (globals.has(name)) return `D.${name}`;
        if (enums.has(name)) return `${enums.get(name)}`;
        if (name === 'NULL') return '0';
        const f = fns.get(name);
        if (f) {
            if (f.defined) { if (f.file !== this.fn.file) this.imports.add(name); }
            else this.externs.add(name);
            return name;
        }
        if (callee) {
            this.externs.add(name);
            return name;
        }
        this.externs.add('X');
        return `X.${name}`;
    }
    call(e: Extract<Expr, { k: 'call' }>): string {
        if (e.fn.k === 'id') {
            const n = e.fn.name;
            if (/^Log(Warn|Error|Info|Debug|Trace)?$/.test(n)) return 'void 0';
            const f = fns.get(n);
            const args = e.args.map((a, i) => {
                const pt = f?.params[i]?.type;
                // pass struct handles / pointers as-is; numbers as values
                void pt;
                return this.ex(a);
            });
            if (asyncNames.has(n)) return `(await ${this.idName(n, true)}(${args.join(', ')}))`;
            return `${this.idName(n, true)}(${args.join(', ')})`;
        }
        return `__c2ts_fnptr(${this.ex(e.fn)}, ${e.args.map(a => this.ex(a)).join(', ')})`;
    }
    /** a[i]: typed arrays and struct arrays index directly; pointer locals go through peek. */
    indexRead(e: Extract<Expr, { k: 'index' }>): string {
        const at = this.typeOf(e.a);
        if (this.isDirectArray(e.a)) {
            const f = this.flatParts(e);
            const rt = this.typeOf(e);
            if (rt && rt.k === 'arr') return `ptrAdd(${this.ex(f.base)}, (${f.idx}) * ${tySize(rt)})`;
            return `${this.ex(f.base)}[${f.idx}]`;
        }
        const pt = pointee(at);
        if (pt && pt.k === 'struct') return usedStructs.add(pt.name), `at(${pt.name}, ptrAdd(${this.ex(e.a)}, (${this.ex(e.i)}) * ${tySize(pt)}))`;
        const p = primOf(pt);
        if (p) return `peek_${p}(${this.ex(e.a)}, ${this.scaled(e.i, pt!)})`;
        return `__c2ts_index(${this.ex(e.a)}, ${this.ex(e.i)})`;
    }
    /** a[i][j] on a flat multi-dimensional view: base[i * n + j]. */
    flatParts(e: Extract<Expr, { k: 'index' }>): { base: Expr; idx: string } {
        const inner = e.a;
        const innerT = this.typeOf(inner);
        if (inner.k === 'index' && innerT && innerT.k === 'arr' && this.isDirectArray(inner.a)) {
            const p = this.flatParts(inner);
            return { base: p.base, idx: `(${p.idx}) * ${innerT.n} + (${this.ex(e.i)})` };
        }
        return { base: inner, idx: this.ex(e.i) };
    }
    scaled(i: Expr, t: Ty) {
        const s = tySize(t);
        return s === 1 ? this.ex(i) : `(${this.ex(i)}) * ${s}`;
    }
    /** expression that evaluates to a JS typed array / StructArray with C element semantics. */
    isDirectArray(a: Expr): boolean {
        const t = this.typeOf(a);
        if (!t || t.k !== 'arr') return false;
        if (a.k === 'id') return !!globals.get(a.name) || !!this.local(a.name) || this.fileVars.has(a.name);
        if (a.k === 'member') return true;
        if (a.k === 'index') return this.isDirectArray(a.a);
        return false;
    }
    unary(e: Extract<Expr, { k: 'unary' }>, ctx: 'value' | 'cond'): string {
        switch (e.op) {
            case '-': return `-${this.paren(e.e)}`;
            case '+': return this.ex(e.e);
            case '~': return `~${this.paren(e.e)}`;
            case '!': return ctx === 'cond' ? `!${this.parenC(e.e)}` : `(${this.ex(e.e, 'cond')} ? 0 : 1)`;
            case '++': case '--': return this.incdec(e.e, e.op, false);
            case '*': return this.derefRead(e.e);
            case '&': return this.addrOf(e.e);
        }
        return `__c2ts_unary(${this.ex(e.e)})`;
    }
    paren(e: Expr): string {
        const s = this.ex(e);
        return e.k === 'id' || e.k === 'num' || e.k === 'call' || e.k === 'member' || e.k === 'index' ? s : `(${s})`;
    }
    parenC(e: Expr): string {
        const s = this.ex(e, 'cond');
        return e.k === 'id' || e.k === 'num' || e.k === 'call' || e.k === 'member' || e.k === 'index' ? s : `(${s})`;
    }
    addrOf(x: Expr): string {
        const t = this.typeOf(x);
        if (x.k === 'index') {
            // &arr[i]: struct element handle, or a pointer into the array
            const et = this.typeOf(x);
            if (et && et.k === 'struct') return this.ex(x);
            return `ptrAdd(${this.ex(x.a)}, ${this.scaled(x.i, et ?? T16)})`;
        }
        if (t && (t.k === 'struct' || t.k === 'arr')) return this.ex(x);
        if (x.k === 'id' && primOf(this.local(x.name)) && this.boxed.has(x.name)) return `${x.name}__`;
        if (x.k === 'id' && globals.has(x.name) && !this.local(x.name)) return `ADDR.${x.name}`;
        if (x.k === 'member') {
            if (x.arrow) {
                const sn = structOf(pointee(this.typeOf(x.a)));
                if (sn && !sn.startsWith('Anon')) {
                    usedStructs.add(sn);
                    return `addrOf(at(${sn}, ${this.ex(x.a)}), '${x.name}')`;
                }
            }
            return `addrOf(${this.ex(x.a)}, '${x.name}')`;
        }
        return `__c2ts_addr(${this.ex(x)})`;
    }
    /** *(T*)&lvalue patterns become sub-word views of the lvalue. */
    subword(p: Expr): { lv: Expr; prim: Prim } | null {
        if (p.k === 'cast' && p.t.k === 'ptr' && p.t.to.k === 'prim' && p.e.k === 'unary' && p.e.op === '&') {
            const inner = p.e.e;
            const it = this.typeOf(inner);
            if (it && it.k === 'prim' && (inner.k === 'id' || inner.k === 'member' || inner.k === 'index')) return { lv: inner, prim: p.t.to.p };
        }
        return null;
    }
    derefRead(p: Expr): string {
        const sw = this.subword(p);
        if (sw) return `${WRAP[sw.prim]}(${this.ex(sw.lv)})`;
        const t = pointee(this.typeOf(p));
        if (t && t.k === 'struct') return this.ex(p);
        if (p.k === 'id' && this.isDirectArray(p)) return `${this.ex(p)}[0]`;
        const pr = primOf(t);
        if (pr) return `peek_${pr}(${this.ex(p)}, 0)`;
        return `__c2ts_deref(${this.ex(p)})`;
    }
    cast(e: Extract<Expr, { k: 'cast' }>): string {
        const t = e.t;
        if (t.k === 'prim') {
            const st = this.typeOf(e.e);
            const sp = primOf(st);
            const inner = this.ex(e.e);
            // widening casts of same signedness are no-ops
            if (sp && (sp === t.p || (t.p === 'i32' && (sp === 'i16' || sp === 'i8' || sp === 'u8' || sp === 'u16')) || (t.p === 'i16' && (sp === 'i8' || sp === 'u8')) || (t.p === 'u16' && sp === 'u8') || (t.p === 'u32' && (sp === 'u16' || sp === 'u8')))) return inner;
            if (isPtrLike(st)) return `__c2ts_ptrcast(${inner})`;
            return `${WRAP[t.p]}(${inner})`;
        }
        if (t.k === 'void') return this.ex(e.e);
        return this.ex(e.e); // pointer casts: representation is byte-addressed
    }
    binary(e: Extract<Expr, { k: 'binary' }>, ctx: 'value' | 'cond'): string {
        const op = e.op;
        if (op === '&&' || op === '||') {
            const s = `${this.parenC(e.l)} ${op} ${this.parenC(e.r)}`;
            return ctx === 'cond' ? s : `((${s}) ? 1 : 0)`;
        }
        const lt = this.typeOf(e.l), rt = this.typeOf(e.r);
        if (['==', '!=', '<', '>', '<=', '>='].includes(op)) {
            let l = this.paren(e.l), r = this.paren(e.r);
            if (op !== '==' && op !== '!=' && (this.isUnsigned16(e.l) !== this.isUnsigned16(e.r))) {
                if (!this.isUnsigned16(e.l) && !(e.l.k === 'num' && e.l.v >= 0)) l = `u16(${this.ex(e.l)})`;
                if (!this.isUnsigned16(e.r) && !(e.r.k === 'num' && e.r.v >= 0)) r = `u16(${this.ex(e.r)})`;
            }
            const js = op === '==' ? '===' : op === '!=' ? '!==' : op;
            const s = `${l} ${js} ${r}`;
            return ctx === 'cond' ? s : `((${s}) ? 1 : 0)`;
        }
        if ((op === '+' || op === '-') && isPtrLike(lt) && !isPtrLike(rt)) {
            const pt = pointee(lt)!;
            const off = op === '+' ? this.scaled(e.r, pt) : `-(${this.scaled(e.r, pt)})`;
            return `ptrAdd(${this.ex(e.l)}, ${off})`;
        }
        if (op === '+' && isPtrLike(rt)) return `ptrAdd(${this.ex(e.r)}, ${this.scaled(e.l, pointee(rt)!)})`;
        if (op === '-' && isPtrLike(lt) && isPtrLike(rt)) return `(ptrDiff(${this.ex(e.l)}, ${this.ex(e.r)}) / ${tySize(pointee(lt)!)})`;
        if (op === '/') {
            if (e.l.k === 'num' && e.r.k === 'num') return `${Math.trunc(e.l.v / e.r.v)}`;
            return `idiv(${this.ex(e.l)}, ${this.ex(e.r)})`;
        }
        if (op === '>>' && primOf(this.arith(lt)) === 'u32') return `${this.paren(e.l)} >>> ${this.paren(e.r)}`;
        return `${this.paren(e.l)} ${op} ${this.paren(e.r)}`;
    }
    /** how to read and write an lvalue. */
    lvalue(l: Expr): { get: string; set: (v: string) => string; wrap: Prim | null } {
        // *(T*)&x sub-word
        if (l.k === 'unary' && l.op === '*') {
            const sw = this.subword(l.e);
            if (sw) {
                const inner = this.lvalue(sw.lv);
                const mask = sw.prim === 'i8' || sw.prim === 'u8' ? '0xff' : sw.prim === 'i16' || sw.prim === 'u16' ? '0xffff' : '-1';
                if (mask === '-1') return inner;
                return {
                    get: `${WRAP[sw.prim]}(${inner.get})`,
                    set: v => inner.set(`(${inner.get} & ~${mask}) | ((${v}) & ${mask})`),
                    wrap: null
                };
            }
            const t = pointee(this.typeOf(l.e));
            const pr = primOf(t);
            if (l.e.k === 'id' && this.isDirectArray(l.e)) {
                const s = `${this.ex(l.e)}[0]`;
                return { get: s, set: v => `${s} = ${v}`, wrap: null };
            }
            if (pr) {
                const p = this.ex(l.e);
                return { get: `peek_${pr}(${p}, 0)`, set: v => `poke_${pr}(${p}, 0, ${v})`, wrap: null };
            }
        }
        if (l.k === 'index' && !this.isDirectArray(l.a)) {
            const pt = pointee(this.typeOf(l.a));
            const pr = primOf(pt);
            if (pr) {
                const p = this.ex(l.a), i = this.scaled(l.i, pt!);
                return { get: `peek_${pr}(${p}, ${i})`, set: v => `poke_${pr}(${p}, ${i}, ${v})`, wrap: null };
            }
        }
        const s = this.ex(l);
        let wrap: Prim | null = null;
        if (l.k === 'id' && (this.local(l.name) || this.fileVars.has(l.name))) wrap = primOf(this.typeOf(l));
        return { get: s, set: v => `${s} = ${v}`, wrap };
    }
    wrapped(p: Prim | null, v: string) {
        return p ? `${WRAP[p]}(${v})` : v;
    }
    assign(e: Extract<Expr, { k: 'assign' }>): string {
        const lv = this.lvalue(e.l);
        const lt = this.typeOf(e.l);
        if (lt && lt.k === 'struct' && e.op === '=') return `copyStruct(${this.ex(e.l)}, ${this.ex(e.r)}, ${tySize(lt)})`;
        if (e.op === '=') {
            let rhs = this.ex(e.r);
            // an array stored into a pointer variable of the data segment decays to its near address
            const rt = this.typeOf(e.r);
            if (rt && rt.k === 'arr' && lt && lt.k === 'ptr' && !(e.l.k === 'id' && this.local(e.l.name))) rhs = `ptrAdd(${rhs}, 0)`;
            return lv.set(this.wrapped(lv.wrap, rhs));
        }
        const op = e.op.slice(0, -1);
        let v: string;
        if (op === '/') v = `idiv(${lv.get}, ${this.ex(e.r)})`;
        else if ((op === '+' || op === '-') && isPtrLike(lt)) v = `ptrAdd(${lv.get}, ${op === '-' ? '-' : ''}(${this.scaled(e.r, pointee(lt)!)}))`;
        else if (op === '>>' && primOf(lt) === 'u32') v = `${lv.get} >>> ${this.paren(e.r)}`;
        else v = `${lv.get} ${op} ${this.paren(e.r)}`;
        return lv.set(this.wrapped(lv.wrap, v));
    }
    incdec(x: Expr, op: string, post: boolean): string {
        const lv = this.lvalue(x);
        const t = this.typeOf(x);
        const d = op === '++' ? '+' : '-';
        if (isPtrLike(t)) {
            const s = lv.set(`ptrAdd(${lv.get}, ${d}${tySize(pointee(t)!)})`);
            if (!post) return s;
            return `((__t: any) => (${lv.set(`ptrAdd(__t, ${d}${tySize(pointee(t)!)})`)}, __t))(${lv.get})`;
        }
        if (!lv.wrap && (x.k === 'id' || x.k === 'member' || x.k === 'index') && lv.get === this.ex(x) && !lv.get.startsWith('peek_')) return post ? `${lv.get}${op}` : `${op}${lv.get}`;
        if (post) {
            // statement-level use is the common case; value is the old value
            return `((__t) => (${lv.set(this.wrapped(lv.wrap, `__t ${d} 1`))}, __t))(${lv.get})`;
        }
        return lv.set(this.wrapped(lv.wrap, `${lv.get} ${d} 1`));
    }

    // -------- statements
    emit(line: string, ind: number) {
        this.out.push('    '.repeat(ind) + line);
    }
    exprStmt(e: Expr, sep = '; '): string {
        // x++ as a statement: no need for the value
        if (e.k === 'postfix') return this.incdec(e.e, e.op, false);
        if (e.k === 'comma') return e.list.map(x => this.exprStmt(x, sep)).join(sep);
        return this.ex(e);
    }
    defaultInit(t: Ty): string {
        if (t.k === 'arr') {
            const el = t.of;
            if (el.k === 'prim') return `new ${{ i8: 'Int8Array', u8: 'Uint8Array', i16: 'Int16Array', u16: 'Uint16Array', i32: 'Int32Array', u32: 'Uint32Array' }[el.p]}(${t.n})`;
            return `__c2ts_localarray(${t.n})`;
        }
        if (t.k === 'struct') return usedStructs.add(t.name), `localStruct(${t.name}, ${tySize(t)})`;
        return '0';
    }
    tsType(t: Ty): string {
        if (t.k === 'prim') return 'number';
        if (t.k === 'arr' && t.of.k === 'prim') return '';
        return 'any';
    }
    stmt(s: Stmt, ind: number) {
        switch (s.k) {
            case 'block':
                this.scopes.push(new Map());
                for (const x of s.body) this.stmt(x, ind);
                this.scopes.pop();
                return;
            case 'decl':
                for (const v of s.vars) {
                    this.scopes[this.scopes.length - 1].set(v.name, v.type);
                    const p = primOf(v.type);
                    let init: string;
                    if (Array.isArray(v.init)) {
                        const el = v.type.k === 'arr' ? v.type.of : null;
                        init = el && el.k === 'prim' ? `${this.defaultInit(v.type)}.fill(0)` : '[]';
                        init = el && el.k === 'prim' ? `Object.assign(${this.defaultInit(v.type)}, [${v.init.map(x => this.ex(x)).join(', ')}])` : `[${v.init.map(x => this.ex(x)).join(', ')}]`;
                    } else if (v.init) {
                        if (v.type.k === 'arr' && v.init.k === 'str') init = `cstrInit(${v.type.n}, ${this.ex(v.init)})`;
                        else init = this.wrapped(p, this.ex(v.init));
                    } else init = this.defaultInit(v.type);
                    if (v.isStatic) {
                        const mod = `${this.fn.name}_${v.name}`;
                        this.staticNames.set(v.name, mod);
                        this.statics.push(`let ${mod}${this.tsType(v.type) ? ': ' + this.tsType(v.type) : ''} = ${init};`);
                        continue;
                    }
                    const tt = this.tsType(v.type);
                    if (this.boxed.has(v.name) && p) {
                        this.emit(`const ${v.name}__ = new ${TA[p]}(1);`, ind);
                        if (v.init) this.emit(`${v.name}__[0] = ${init};`, ind);
                        continue;
                    }
                    this.emit(`let ${jsName(v.name)}${tt ? ': ' + tt : ''} = ${init};`, ind);
                }
                return;
            case 'expr': {
                const x = this.exprStmt(s.e);
                if (x !== 'void 0') this.emit(`${x};`, ind);
                return;
            }
            case 'if': {
                this.emit(`if (${this.ex(s.c, 'cond')}) {`, ind);
                this.body(s.t, ind + 1);
                let f = s.f;
                while (f && f.k === 'if') {
                    this.emit(`} else if (${this.ex(f.c, 'cond')}) {`, ind);
                    this.body(f.t, ind + 1);
                    f = f.f;
                }
                if (f) {
                    this.emit('} else {', ind);
                    this.body(f, ind + 1);
                }
                this.emit('}', ind);
                return;
            }
            case 'while':
                this.emit(`while (${this.ex(s.c, 'cond')}) {`, ind);
                this.body(s.body, ind + 1);
                this.emit('}', ind);
                return;
            case 'do':
                this.emit('do {', ind);
                this.body(s.body, ind + 1);
                this.emit(`} while (${this.ex(s.c, 'cond')});`, ind);
                return;
            case 'for': {
                this.scopes.push(new Map());
                let init = '';
                if (s.init) {
                    if ('k' in s.init && s.init.k === 'decl') {
                        this.stmt(s.init, ind);
                    } else init = this.exprStmt(s.init as Expr, ', ');
                }
                const step = s.step ? this.exprStmt(s.step, ', ') : '';
                this.emit(`for (${init}; ${s.c ? this.ex(s.c, 'cond') : ''}; ${step}) {`, ind);
                this.body(s.body, ind + 1);
                this.emit('}', ind);
                this.scopes.pop();
                return;
            }
            case 'switch':
                this.emit(`switch (${this.ex(s.e)}) {`, ind);
                this.body(s.body, ind + 1);
                this.emit('}', ind);
                return;
            case 'case': this.emit(`case ${this.ex(s.e)}:`, ind - 1); return;
            case 'default': this.emit('default:', ind - 1); return;
            case 'break': this.emit('break;', ind); return;
            case 'continue': this.emit('continue;', ind); return;
            case 'return': {
                if (!s.e) { this.emit('return;', ind); return; }
                const p = primOf(this.fn.ret);
                this.emit(`return ${this.wrapped(p && (p === 'i16' || p === 'u16' || p === 'i8' || p === 'u8') ? p : null, this.ex(s.e))};`, ind);
                return;
            }
            case 'goto': this.emit(`__c2ts_goto('${s.label}');`, ind); return;
            case 'label': this.emit(`__c2ts_label('${s.label}');`, ind); return;
            case 'empty': return;
        }
    }
    body(s: Stmt, ind: number) {
        if (s.k === 'block') this.stmt(s, ind);
        else {
            this.scopes.push(new Map());
            this.stmt(s, ind);
            this.scopes.pop();
        }
    }
}

/** Names of variables whose address is taken (&name). */
function findBoxed(node: unknown, out: Set<string>) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(n => findBoxed(n, out)); return; }
    const n = node as Record<string, unknown>;
    if (n.k === 'unary' && n.op === '&' && (n.e as Expr).k === 'id') out.add((n.e as { name: string }).name);
    for (const v of Object.values(n)) if (v && typeof v === 'object') findBoxed(v, out);
}
const TA: Record<Prim, string> = { i8: 'Int8Array', u8: 'Uint8Array', i16: 'Int16Array', u16: 'Uint16Array', i32: 'Int32Array', u32: 'Uint32Array' };

// ---------------------------------------------------------------- top level
interface TopFn { sig: FnSig; body: Stmt; }
interface Unit { file: string; fns: TopFn[]; vars: { name: string; type: Ty; init?: Expr | Expr[] }[] }

function parseUnit(file: string, typedefs: Map<string, Ty>): Unit {
    const src = fs.readFileSync(file, 'latin1');
    collectMacros(src);
    const toks = expandMacros(tokenize(preprocess(src)));
    const p = new CParser(toks, typedefs);
    const unit: Unit = { file, fns: [], vars: [] };
    const base = path.basename(file, '.c');
    while (!p.eof()) {
        if (p.is(';')) { p.next(); continue; }
        if (p.is('enum') || (p.is('typedef') && p.is('enum', 1))) { p.enumDecl(); continue; }
        if (p.is('typedef')) {
            // typedef T [far] *Name;  and  typedef R (far *Name)(...);  (a pointer: far ones are 32-bit)
            const st = p.i;
            const ts: Tok[] = [];
            while (!p.is(';')) ts.push(p.next());
            p.next();
            const vs = ts.map(t => t.v);
            const fnp = vs.indexOf('(');
            if (fnp > 0 && vs[fnp + 1] !== undefined) {
                const far = vs[fnp + 1] === 'far' || vs[fnp + 1] === 'FAR';
                const name = ts.slice(fnp).find(t => t.t === 'id' && !['far', 'FAR'].includes(t.v));
                if (name) typedefs.set(name.v, { k: 'prim', p: far ? 'u32' : 'u16' });
            } else if (vs.includes('*') && ts[ts.length - 1].t === 'id') {
                const q = new CParser(ts.slice(1), typedefs);
                const b = q.cBase();
                if (b) {
                    const far = b.far || vs.includes('far') || vs.includes('FAR');
                    typedefs.set(ts[ts.length - 1].v, { k: 'ptr', to: b.t as CType, far });
                }
            }
            void st;
            continue;
        }
        if ((p.is('struct') || p.is('union')) && p.peek(1).t === 'id' && p.is('{', 2)) {
            const isUnion = p.is('union');
            p.next();
            const name = p.next().v;
            structs.set(name, p.structBody(name, isUnion));
            if (p.is(';')) { p.next(); continue; }
        }
        const isExtern = p.is('extern');
        const save = p.i;
        const b = p.cBase();
        if (!b) {
            // unknown: skip statement
            let depth = 0;
            while (!p.eof()) {
                const t = p.next();
                if (t.v === '{') depth++;
                if (t.v === '}') { depth--; if (depth === 0) break; }
                if (t.v === ';' && depth === 0) break;
            }
            void save;
            continue;
        }
        for (;;) {
            const d = p.cDeclarator(b.t);
            if (d.type.k === 'fn') {
                const sig: FnSig = { name: d.name, ret: d.type.ret, params: d.fnParams ?? [], file: base, defined: false };
                // K&R parameter declarations
                while (!p.is('{') && !p.is(';') && !p.is(',') && !p.eof()) {
                    const pb = p.cBase();
                    if (!pb) throw new Error(`K&R parameter type expected near ${p.context()}`);
                    for (;;) {
                        const pd = p.cDeclarator(pb.t);
                        const prm = sig.params.find(x => x.name === pd.name);
                        if (prm) prm.type = pd.type.k === 'arr' ? { k: 'ptr', to: pd.type.of, far: false } : pd.type;
                        if (p.is(',')) { p.next(); continue; }
                        break;
                    }
                    p.eat(';');
                }
                if (p.is('{')) {
                    sig.defined = true;
                    const body = p.block();
                    unit.fns.push({ sig, body });
                    const prev = fns.get(d.name);
                    if (prev?.defined && prev.file !== base) console.warn(`duplicate definition ${d.name} in ${base} and ${prev.file}`);
                    fns.set(d.name, sig);
                    break;
                }
                if (!fns.has(d.name)) fns.set(d.name, sig);
            } else if (!isExtern && d.name) {
                let init: Expr | Expr[] | undefined;
                if (p.is('=')) {
                    p.next();
                    if (p.is('{')) {
                        p.next();
                        const list: Expr[] = [];
                        let depth = 0;
                        while (!(p.is('}') && depth === 0)) {
                            if (p.is('{')) { depth++; p.next(); continue; }
                            if (p.is('}')) { depth--; p.next(); continue; }
                            list.push(p.assignment());
                            if (p.is(',')) p.next();
                        }
                        p.eat('}');
                        init = list;
                    } else init = p.assignment();
                }
                if (!globals.has(d.name)) unit.vars.push({ name: d.name, type: d.type, init });
            } else if (isExtern && d.name && !globals.has(d.name) && (d.type.k as string) !== 'fn') {
                // extern global defined in another code file
            }
            if (p.is(',')) { p.next(); continue; }
            if (p.is(';')) p.next();
            break;
        }
    }
    return unit;
}

function prototypes(file: string, typedefs: Map<string, Ty>) {
    // headers: only prototypes (for return types of extern functions)
    const src = fs.readFileSync(file, 'latin1');
    collectMacros(src);
    let toks: Tok[];
    try { toks = expandMacros(tokenize(preprocess(src))); } catch { return; }
    const p = new CParser(toks, typedefs);
    while (!p.eof()) {
        const save = p.i;
        try {
            if (p.isTypeStart() || p.is('extern')) {
                if (p.is('extern')) p.next();
                const b = p.cBase();
                if (b) {
                    const d = p.cDeclarator(b.t);
                    if (d.type.k === 'fn' && !fns.has(d.name)) fns.set(d.name, { name: d.name, ret: d.type.ret, params: d.fnParams ?? [], file: '', defined: false });
                }
            }
        } catch { p.i = save; }
        if (p.i === save) p.next();
        while (!p.eof() && !p.is(';') && p.i > save) { if (p.is('{')) break; p.next(); }
        if (p.is(';')) p.next();
    }
}

function main() {
    const DATA_MOD = process.env.C2TS_DATA ?? './egdata.generated';
    const COMM_MOD = process.env.C2TS_COMM ?? './comm';
    const EXT_MOD = process.env.C2TS_EXT ?? './egext';
    const args = process.argv.slice(2);
    const s1 = args.indexOf('--'), s2 = args.indexOf('--', s1 + 1);
    const [outDir, ...dataFiles] = args.slice(0, s1);
    const headers = args.slice(s1 + 1, s2);
    const codeFiles = args.slice(s2 + 1);
    for (const h of headers) collectDefines(fs.readFileSync(h, 'latin1'));
    for (const h of headers) collectMacros(fs.readFileSync(h, 'latin1'));
    for (const h of headers) parseHeader(fs.readFileSync(h, 'latin1'));
    let gl: Global[] = [];
    for (const f of dataFiles) gl = gl.concat(parseData(fs.readFileSync(f, 'latin1')));
    for (const g of gl) if (!globals.has(g.name) || g.init !== undefined) globals.set(g.name, g.type);
    // globals typed by vgen.ts (F-117A: the data stays in the player's EXE)
    if (process.env.C2TS_GLOBALS) for (const g of JSON.parse(fs.readFileSync(process.env.C2TS_GLOBALS, 'utf8')) as { name: string; type: CType }[]) globals.set(g.name, g.type);
    void defines;
    const typedefs = new Map<string, Ty>();
    // typedef names of structs (typedef struct { ... } Name;) registered by parseHeader
    for (const [n, def] of structs) if (def.name === n && /^[A-Z]/.test(n)) typedefs.set(n, { k: 'struct', name: n });
    for (const h of headers) prototypes(h, typedefs);

    const units = codeFiles.map(f => parseUnit(f, typedefs));
    for (const n of (process.env.C2TS_ASYNC ?? '').split(',').filter(Boolean)) asyncNames.add(n);
    if (asyncNames.size) {
        const calls = new Map<string, Set<string>>();
        for (const u of units) for (const fn of u.fns) {
            const c = new Set<string>();
            calledNames(fn.body, c);
            calls.set(fn.sig.name, c);
        }
        for (let changed = true; changed;) {
            changed = false;
            for (const [name, c] of calls) {
                if (asyncNames.has(name)) continue;
                if ([...c].some(n => asyncNames.has(n))) {
                    asyncNames.add(name);
                    changed = true;
                }
            }
        }
    }
    for (const u of units) {
        const base = path.basename(u.file, '.c');
        const externs = new Set<string>(), imports = new Set<string>(), statics: string[] = [];
        usedStructs.clear();
        const body: string[] = [];
        const fileVars = new Map<string, Ty>(u.vars.map(v => [v.name, v.type]));
        // file-scope variables
        const varLines: string[] = [];
        for (const v of u.vars) {
            const em = new FnEmitter({ name: '', ret: VOID, params: [], file: base, defined: true }, fileVars, externs, imports, statics);
            em.scopes.push(new Map());
            let init: string;
            if (Array.isArray(v.init)) init = `[${v.init.map(x => em.ex(x)).join(', ')}]`;
            else if (v.init) init = em.ex(v.init);
            else init = em.defaultInit(v.type);
            if (v.type.k === 'arr' && v.type.of.k === 'prim' && Array.isArray(v.init)) init = `Object.assign(${em.defaultInit(v.type)}, ${init})`;
            if (v.type.k === 'arr' && v.init && !Array.isArray(v.init) && v.init.k === 'str') init = `cstrInit(${v.type.n}, ${init})`;
            const tt = em.tsType(v.type);
            varLines.push(`export let ${jsName(v.name)}${tt ? ': ' + tt : ''} = ${init};`);
        }
        for (const f of u.fns) {
            const em = new FnEmitter(f.sig, fileVars, externs, imports, statics);
            em.scopes.push(new Map(f.sig.params.map(p => [p.name, p.type])));
            findBoxed(f.body, em.boxed);
            const params = f.sig.params.map(p => (p.name === '...rest' ? '...rest: any[]' : `${jsName(p.name)}: ${p.type.k === 'prim' ? 'number' : 'any'}${p.type.k === 'prim' ? ' = 0' : ' = 0'}`));
            const ret = f.sig.ret.k === 'void' ? 'void' : f.sig.ret.k === 'prim' ? 'number' : 'any';
            if (asyncNames.has(f.sig.name)) em.emit(`export async function ${f.sig.name}(${params.join(', ')}): Promise<${ret}> {`, 0);
            else em.emit(`export function ${f.sig.name}(${params.join(', ')}): ${ret} {`, 0);
            for (const p of f.sig.params) {
                const pr = primOf(p.type);
                if (pr && em.boxed.has(p.name)) em.emit(`const ${p.name}__ = new ${TA[pr]}([${jsName(p.name)}]);`, 1);
                else if (pr && pr !== 'i32' && pr !== 'u32' && p.name !== '...rest') em.emit(`${jsName(p.name)} = ${WRAP[pr]}(${jsName(p.name)});`, 1);
            }
            em.stmt(f.body, 1);
            em.emit('}', 0);
            em.emit('', 0);
            body.push(...em.out);
        }
        const L: string[] = [];
        L.push(`/* Translated from ${base}.c by tools/c2ts.ts, then fixed by hand. */`);
        L.push('/* eslint-disable */');
        L.push(`import { D, ADDR, mem, at${[...usedStructs].sort().map(n => ', ' + n).join('')} } from '${DATA_MOD}';`);
        L.push(`import { comm } from '${COMM_MOD}';`);
        L.push(`import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '${process.env.C2TS_LIB ?? '../c'}/cstd';`);
        const byFile = new Map<string, string[]>();
        for (const n of imports) {
            const f = fns.get(n)!.file;
            if (!byFile.has(f)) byFile.set(f, []);
            byFile.get(f)!.push(n);
        }
        for (const [f, names] of [...byFile].sort()) L.push(`import { ${names.sort().join(', ')} } from './${f}';`);
        const ext = [...externs].filter(n => !fns.get(n)?.defined).sort();
        if (ext.length) L.push(`import { ${ext.join(', ')} } from '${EXT_MOD}';`);
        L.push('void D; void ADDR; void mem; void comm; void at;');
        L.push('');
        L.push(...varLines);
        L.push(...statics);
        if (varLines.length || statics.length) L.push('');
        L.push(...body);
        fs.writeFileSync(path.join(outDir, `${base}.ts`), L.join('\n'));
        console.log(`${base}: ${u.fns.length} functions, ${ext.length} externs, ${body.join('\n').split('__c2ts_').length - 1} manual spots`);
    }
}
main();
