/**
 * C data-segment generator.
 *
 * Parses struct definitions and #defines from the reconstruction's headers and
 * the global definitions (with initialisers) from a data translation unit such
 * as egdata.c, then emits a TypeScript module that reproduces the program's
 * DGROUP: every global gets an offset in one ArrayBuffer, the initial bytes are
 * embedded, structs become accessor classes over that memory, and pointers are
 * near offsets into it. This keeps the original's byte-level behaviour (unions,
 * struct reinterpretation, word access into byte tables, int16 wrap-around).
 *
 *   npx tsx tools/cgen.ts <out.ts> <data.c> [extra.c ...] -- <header.h ...>
 */
import fs from 'node:fs';
import path from 'node:path';

// ---------------------------------------------------------------- lexing
export function stripComments(src: string): string {
    src = src.split(String.fromCharCode(13)).join('');
    let out = '';
    let i = 0;
    while (i < src.length) {
        const c = src[i], n = src[i + 1];
        if (c === '/' && n === '*') {
            const e = src.indexOf('*/', i + 2);
            i = e < 0 ? src.length : e + 2;
            out += ' ';
        } else if (c === '/' && n === '/') {
            const e = src.indexOf('\n', i);
            i = e < 0 ? src.length : e;
        } else if (c === '"' || c === "'") {
            let j = i + 1;
            while (j < src.length && src[j] !== c) j += src[j] === '\\' ? 2 : 1;
            out += src.slice(i, j + 1);
            i = j + 1;
        } else {
            out += c;
            i++;
        }
    }
    return out;
}

export type Tok = { t: 'id' | 'num' | 'str' | 'chr' | 'p'; v: string };
export function tokenize(src: string): Tok[] {
    const toks: Tok[] = [];
    const re = /\s+|([A-Za-z_]\w*)|(0[xX][0-9a-fA-F]+[uUlL]*|\d+[uUlL]*)|("(?:[^"\\]|\\.)*")|('(?:[^'\\]|\\.)*')|(<<=|>>=|\+\+|--|\+=|-=|\*=|\/=|%=|&=|\|=|\^=|<<|>>|==|!=|<=|>=|&&|\|\||->|\.\.\.|[{}()\[\];,=*&|^~!<>+\-\/%.?:#])/gy;
    let m: RegExpExecArray | null;
    re.lastIndex = 0;
    while (re.lastIndex < src.length) {
        const start = re.lastIndex;
        m = re.exec(src);
        if (!m) throw new Error(`lex error at ${src.slice(start, start + 40)}`);
        if (m[1]) toks.push({ t: 'id', v: m[1] });
        else if (m[2]) toks.push({ t: 'num', v: m[2] });
        else if (m[3]) toks.push({ t: 'str', v: m[3] });
        else if (m[4]) toks.push({ t: 'chr', v: m[4] });
        else if (m[5]) toks.push({ t: 'p', v: m[5] });
    }
    return toks;
}

export function unescape(s: string): number[] {
    const out: number[] = [];
    for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (c !== '\\') {
            out.push(c.charCodeAt(0) & 0xff);
            continue;
        }
        const n = s[++i];
        if (n === 'n') out.push(10);
        else if (n === 't') out.push(9);
        else if (n === 'r') out.push(13);
        else if (n === '0' && !/[0-7]/.test(s[i + 1] ?? '')) out.push(0);
        else if (n === 'x') {
            const h = /^[0-9a-fA-F]{1,2}/.exec(s.slice(i + 1))![0];
            out.push(parseInt(h, 16));
            i += h.length;
        } else if (/[0-7]/.test(n)) {
            const o = /^[0-7]{1,3}/.exec(s.slice(i))![0];
            out.push(parseInt(o, 8) & 0xff);
            i += o.length - 1;
        } else out.push(n.charCodeAt(0));
    }
    return out;
}

// ---------------------------------------------------------------- preprocessing
export const defines = new Map<string, string>();
export function collectDefines(src: string) {
    src = src.split(String.fromCharCode(13)).join('');
    for (const line of src.split('\n')) {
        const m = /^\s*#\s*define\s+([A-Za-z_]\w*)(?!\()\s+(.*)$/.exec(line);
        if (m) defines.set(m[1], m[2].trim());
    }
}
export function preprocess(src: string): string {
    // drop preprocessor lines; keep #ifdef-free text (data files use only trivial conditionals)
    const lines = stripComments(src).split('\n');
    const out: string[] = [];
    const stack: boolean[] = [];
    const active = () => stack.every(Boolean);
    for (const line of lines) {
        const d = /^\s*#\s*(\w+)\s*(.*)$/.exec(line);
        if (d) {
            const [, kw, rest] = d;
            if (kw === 'ifdef') stack.push(defines.has(rest.trim()));
            else if (kw === 'ifndef') stack.push(!defines.has(rest.trim()));
            else if (kw === 'if') stack.push(rest.trim() !== '0');
            else if (kw === 'else') stack[stack.length - 1] = !stack[stack.length - 1];
            else if (kw === 'endif') stack.pop();
            else if (kw === 'define' && active()) {
                const m = /^([A-Za-z_]\w*)(?!\()\s+(.*)$/.exec(rest);
                if (m) defines.set(m[1], m[2].trim());
            }
            out.push('');
            continue;
        }
        out.push(active() ? line : '');
    }
    return out.join('\n');
}

// ---------------------------------------------------------------- types
export type Prim = 'i8' | 'u8' | 'i16' | 'u16' | 'i32' | 'u32';
export type CType =
    | { k: 'prim'; p: Prim }
    | { k: 'ptr'; to: CType; far: boolean }
    | { k: 'arr'; of: CType; n: number }
    | { k: 'struct'; name: string }
    | { k: 'union'; fields: Field[] };
export interface Field {
    name: string;
    type: CType;
    off: number;
}
export interface StructDef {
    name: string;
    fields: Field[];
    size: number;
    union?: boolean;
}
export const structs = new Map<string, StructDef>();
export const enums = new Map<string, number>();

export const PRIMS: Record<string, Prim> = {
    int8: 'i8', uint8: 'u8', char: 'i8', int16: 'i16', uint16: 'u16', int32: 'i32', uint32: 'u32',
    int: 'i16', short: 'i16', long: 'i32', ViewMode: 'i16', size_t: 'u16', FILE: 'u16', bool: 'i16'
};
const PRIM_SIZE: Record<Prim, number> = { i8: 1, u8: 1, i16: 2, u16: 2, i32: 4, u32: 4 };

export function sizeOf(t: CType): number {
    switch (t.k) {
        case 'prim': return PRIM_SIZE[t.p];
        case 'ptr': return t.far ? 4 : 2;
        case 'arr': return sizeOf(t.of) * t.n;
        case 'struct': {
            const s = structs.get(t.name);
            if (!s) throw new Error(`unknown struct ${t.name}`);
            return s.size;
        }
        case 'union': return Math.max(...t.fields.map(f => sizeOf(f.type)));
    }
}

// ---------------------------------------------------------------- expression evaluation
export class Parser {
    i = 0;
    constructor(readonly toks: Tok[]) {}
    peek(o = 0) { return this.toks[this.i + o]; }
    next() { return this.toks[this.i++]; }
    is(v: string, o = 0) { const t = this.peek(o); return !!t && t.v === v && (t.t === 'p' || t.t === 'id'); }
    eat(v: string) { if (!this.is(v)) throw new Error(`expected ${v} got ${this.peek()?.v} near ${this.context()}`); return this.next(); }
    eof() { return this.i >= this.toks.length; }
    context() { return this.toks.slice(Math.max(0, this.i - 8), this.i + 8).map(t => t.v).join(' '); }

    // constant expressions
    expr(): number { return this.ternary(); }
    ternary(): number {
        const c = this.binary(0);
        if (this.is('?')) { this.next(); const a = this.expr(); this.eat(':'); const b = this.expr(); return c ? a : b; }
        return c;
    }
    static PREC: Record<string, number> = { '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5, '==': 6, '!=': 6, '<': 7, '>': 7, '<=': 7, '>=': 7, '<<': 8, '>>': 8, '+': 9, '-': 9, '*': 10, '/': 10, '%': 10 };
    binary(min: number): number {
        let l = this.unary();
        for (;;) {
            const t = this.peek();
            if (!t || t.t !== 'p') return l;
            const p = Parser.PREC[t.v];
            if (p === undefined || p <= min) return l;
            this.next();
            const r = this.binary(p);
            switch (t.v) {
                case '||': l = l || r ? 1 : 0; break;
                case '&&': l = l && r ? 1 : 0; break;
                case '|': l = l | r; break;
                case '^': l = l ^ r; break;
                case '&': l = l & r; break;
                case '==': l = l === r ? 1 : 0; break;
                case '!=': l = l !== r ? 1 : 0; break;
                case '<': l = l < r ? 1 : 0; break;
                case '>': l = l > r ? 1 : 0; break;
                case '<=': l = l <= r ? 1 : 0; break;
                case '>=': l = l >= r ? 1 : 0; break;
                case '<<': l = l * 2 ** r; break;
                case '>>': l = Math.floor(l / 2 ** r); break;
                case '+': l = l + r; break;
                case '-': l = l - r; break;
                case '*': l = l * r; break;
                case '/': l = Math.trunc(l / r); break;
                case '%': l = l % r; break;
            }
        }
    }
    unary(): number {
        const t = this.peek();
        if (t.t === 'p') {
            if (t.v === '-') { this.next(); return -this.unary(); }
            if (t.v === '+') { this.next(); return this.unary(); }
            if (t.v === '~') { this.next(); return ~this.unary(); }
            if (t.v === '!') { this.next(); return this.unary() ? 0 : 1; }
            if (t.v === '(') {
                // cast or parenthesised
                if (this.peek(1).t === 'id' && (PRIMS[this.peek(1).v] || ['unsigned', 'signed', 'const', 'struct'].includes(this.peek(1).v))) {
                    let j = 1;
                    while (this.peek(j).v !== ')') j++;
                    this.i += j + 1;
                    return this.unary();
                }
                this.next();
                const v = this.expr();
                this.eat(')');
                return v;
            }
        }
        if (t.t === 'num') {
            this.next();
            return Number(t.v.replace(/[uUlL]+$/, ''));
        }
        if (t.t === 'chr') {
            this.next();
            return unescape(t.v.slice(1, -1))[0];
        }
        if (t.t === 'id') {
            if (t.v === 'sizeof') {
                this.next();
                this.eat('(');
                const ty = this.typeName();
                this.eat(')');
                return sizeOf(ty);
            }
            if (defines.has(t.v)) {
                this.next();
                const sub = new Parser(tokenize(defines.get(t.v)!));
                return sub.expr();
            }
            if (enums.has(t.v)) {
                this.next();
                return enums.get(t.v)!;
            }
        }
        throw new Error(`bad constant expression near ${this.context()}`);
    }

    // type specifiers
    baseType(): { t: CType; far: boolean } | null {
        let unsigned = false, signed = false;
        const save = this.i;
        while (this.is('const') || this.is('static') || this.is('extern') || this.is('volatile') || this.is('register')) this.next();
        if (this.is('unsigned')) { unsigned = true; this.next(); }
        else if (this.is('signed')) { signed = true; this.next(); }
        const t = this.peek();
        if (!t || t.t !== 'id') { this.i = save; return null; }
        let ty: CType;
        if ((t.v === 'struct' || t.v === 'union') && this.is('{', 1)) {
            this.next();
            const body = this.structBody('', t.v === 'union');
            // anonymous struct/union: register under a synthetic name
            const name = `Anon${structs.size}`;
            structs.set(name, { ...body, name });
            ty = { k: 'struct', name };
        } else if (t.v === 'struct' || t.v === 'union') {
            this.next();
            const name = this.next().v;
            if (this.is('{')) {
                const def = this.structBody(name, t.v === 'union');
                structs.set(name, def);
            }
            ty = { k: 'struct', name };
        } else if (PRIMS[t.v]) {
            this.next();
            let p = PRIMS[t.v];
            if (unsigned) p = ('u' + p.slice(1)) as Prim;
            if (t.v === 'char' && unsigned) p = 'u8';
            ty = { k: 'prim', p };
            if (this.is('int') && (t.v === 'short' || t.v === 'long')) this.next();
        } else if (unsigned || signed) {
            ty = { k: 'prim', p: unsigned ? 'u16' : 'i16' };
        } else if (structs.has(t.v)) {
            // a typedef name of a struct
            this.next();
            ty = { k: 'struct', name: structs.get(t.v)!.name || t.v };
        } else {
            this.i = save;
            return null;
        }
        while (this.is('const')) this.next();
        let far = false;
        while (this.is('FAR') || this.is('far') || this.is('HUGE') || this.is('NEAR')) { far ||= !this.is('NEAR'); this.next(); }
        return { t: ty, far };
    }
    typeName(): CType {
        const b = this.baseType();
        if (!b) throw new Error(`type expected near ${this.context()}`);
        let t = b.t;
        while (this.is('*')) { this.next(); t = { k: 'ptr', to: t, far: b.far }; while (this.is('FAR') || this.is('const')) this.next(); }
        return t;
    }
    /** declarator: pointers, name, array dims. */
    declarator(base: CType, far: boolean): { name: string; type: CType } {
        let t = base;
        let ptrFar = far;
        while (this.is('far') || this.is('FAR')) { this.next(); ptrFar = true; }
        while (this.is('*')) {
            this.next();
            t = { k: 'ptr', to: t, far: ptrFar };
            ptrFar = false;
            while (this.is('const') || this.is('FAR') || this.is('far')) { if (!this.is('const')) ptrFar = true; this.next(); }
        }
        const name = this.next().v;
        const dims: number[] = [];
        while (this.is('[')) {
            this.next();
            if (this.is(']')) dims.push(-1);
            else dims.push(this.expr());
            this.eat(']');
        }
        for (let d = dims.length - 1; d >= 0; d--) t = { k: 'arr', of: t, n: dims[d] };
        return { name, type: t };
    }
    structBody(name: string, isUnion: boolean): StructDef {
        this.eat('{');
        const fields: Field[] = [];
        let off = 0;
        while (!this.is('}')) {
            // function pointer field: R (far *name)(params);  (16 or 32 bits)
            {
                let j = 0;
                while (this.peek(j) && !this.is('(', j) && !this.is(';', j)) j++;
                if (this.is('(', j) && (this.is('*', j + 1) || this.is('*', j + 2))) {
                    const far = this.is('far', j + 1) || this.is('FAR', j + 1);
                    this.i += j + 1;
                    while (!this.is(')')) this.next();
                    const fname = this.toks[this.i - 1].v;
                    this.next();
                    this.eat('(');
                    for (let d = 1; d > 0;) { const v = this.next().v; if (v === '(') d++; if (v === ')') d--; }
                    this.eat(';');
                    const type: CType = { k: 'prim', p: far ? 'u32' : 'u16' };
                    fields.push({ name: fname, type, off: isUnion ? 0 : off });
                    if (!isUnion) off += sizeOf(type);
                    continue;
                }
            }
            const b = this.baseType();
            if (!b) throw new Error(`struct ${name}: field type expected near ${this.context()}`);
            for (;;) {
                const d = this.declarator(b.t, b.far);
                fields.push({ name: d.name, type: d.type, off: isUnion ? 0 : off });
                if (!isUnion) off += sizeOf(d.type);
                if (this.is(',')) { this.next(); continue; }
                break;
            }
            this.eat(';');
        }
        this.eat('}');
        const size = isUnion ? Math.max(...fields.map(f => sizeOf(f.type))) : off;
        return { name, fields, size, union: isUnion };
    }
}

// ---------------------------------------------------------------- headers
export function parseHeader(src: string) {
    const toks = tokenize(preprocess(src));
    const p = new Parser(toks);
    while (!p.eof()) {
        if (p.is('typedef') && p.is('enum', 1)) {
            p.next(); p.next();
            p.eat('{');
            let v = 0;
            while (!p.is('}')) {
                const n = p.next().v;
                if (p.is('=')) { p.next(); v = p.expr(); }
                enums.set(n, v++);
                if (p.is(',')) p.next();
            }
            p.eat('}');
            p.next();
            p.eat(';');
            continue;
        }
        // typedef struct { ... } Name;
        if (p.is('typedef') && (p.is('struct', 1) || p.is('union', 1)) && p.is('{', 2)) {
            p.next();
            const isUnion = p.is('union');
            p.next();
            const at = p.i;
            p.structBody('', isUnion);
            const name = p.peek().v;
            p.i = at;
            structs.set(name, { ...p.structBody(name, isUnion), name });
            p.next();
            p.eat(';');
            continue;
        }
        // typedef uint16 Name;  (an alias of a primitive type)
        if (p.is('typedef') && PRIMS[p.peek(1).v] && p.peek(2).t === 'id' && p.is(';', 3)) {
            PRIMS[p.peek(2).v] = PRIMS[p.peek(1).v];
            p.next(); p.next(); p.next(); p.next();
            continue;
        }
        if ((p.is('struct') || p.is('union')) && p.peek(1).t === 'id' && p.is('{', 2)) {
            const isUnion = p.is('union');
            p.next();
            const name = p.next().v;
            const def = p.structBody(name, isUnion);
            structs.set(name, def);
            // typedef struct Name { ... } Alias;
            if (p.peek().t === 'id') structs.set(p.next().v, def);
            p.eat(';');
            continue;
        }
        if (p.is('STATIC_ASSERT')) {
            p.next();
            p.eat('(');
            const start = p.i;
            let depth = 1;
            while (depth > 0) { const t = p.next(); if (t.v === '(') depth++; if (t.v === ')') depth--; }
            const inner = new Parser(p.toks.slice(start, p.i - 1));
            try {
                if (!inner.expr()) console.warn(`STATIC_ASSERT failed: ${p.toks.slice(start, p.i - 1).map(t => t.v).join(' ')}`);
            } catch { /* unknown sizes (pointers to undeclared) */ }
            if (p.is(';')) p.next();
            continue;
        }
        p.next();
    }
}

// ---------------------------------------------------------------- globals
type Init = number | string | { ref: string; addr: boolean; index?: number } | Init[] | { str: number[] };
export interface Global {
    name: string;
    type: CType;
    init?: Init;
    off: number;
}

function parseInit(p: Parser): Init {
    if (p.is('{')) {
        p.next();
        const items: Init[] = [];
        while (!p.is('}')) {
            if (p.is('.') || p.is('[')) throw new Error('designated initialisers not supported');
            items.push(parseInit(p));
            if (p.is(',')) p.next();
        }
        p.eat('}');
        return items;
    }
    // pointer casts: (T *)expr
    while (p.is('(') && p.peek(1).t === 'id' && (PRIMS[p.peek(1).v] || ['unsigned', 'signed', 'const', 'struct', 'char'].includes(p.peek(1).v))) {
        let j = 1;
        while (p.peek(j).v !== ')') j++;
        p.i += j + 1;
    }
    const t = p.peek();
    if (t.t === 'str') {
        const bytes: number[] = [];
        while (p.peek()?.t === 'str') bytes.push(...unescape(p.next().v.slice(1, -1)));
        return { str: bytes };
    }
    if (t.t === 'p' && t.v === '&') {
        p.next();
        const name = p.next().v;
        if (p.is('[')) {
            p.next();
            const index = p.expr();
            p.eat(']');
            return { ref: name, addr: true, index };
        }
        return { ref: name, addr: true };
    }
    if (t.t === 'id' && !defines.has(t.v) && !enums.has(t.v) && t.v !== 'sizeof') {
        p.next();
        let name = t.v;
        // allow `array + n` style is not needed in practice
        return { ref: name, addr: false };
    }
    return p.expr();
}

export function parseData(src: string): Global[] {
    const p = new Parser(tokenize(preprocess(src)));
    const globals: Global[] = [];
    while (!p.eof()) {
        if (p.is(';')) { p.next(); continue; }
        if (p.is('typedef')) { while (!p.is(';')) p.next(); p.next(); continue; }
        if ((p.is('struct') || p.is('union')) && p.peek(1).t === 'id' && p.is('{', 2)) {
            const isUnion = p.is('union');
            p.next();
            const name = p.next().v;
            structs.set(name, p.structBody(name, isUnion));
            if (p.is(';')) { p.next(); continue; }
            // struct definition followed by a declarator: rewind to treat as a declaration
        }
        const save = p.i;
        const b = p.baseType();
        if (!b) {
            // unknown leading token (function, macro use...): skip to ; or matching }
            skipStatement(p);
            continue;
        }
        let ok = true;
        for (;;) {
            if (p.is('(') || (p.peek(1) && p.is('(', 1) && !p.is('*'))) {
                // function prototype or definition
                ok = false;
                break;
            }
            const d = p.declarator(b.t, b.far);
            if (p.is('(')) { ok = false; break; }
            let init: Init | undefined;
            if (p.is('=')) { p.next(); init = parseInit(p); }
            // incomplete arrays take their length from the initialiser
            if (d.type.k === 'arr' && d.type.n === -1) {
                const n = Array.isArray(init) ? init.length : init && typeof init === 'object' && 'str' in init ? init.str.length + 1 : 0;
                d.type = { ...d.type, n };
            }
            globals.push({ name: d.name, type: d.type, init, off: 0 });
            if (p.is(',')) { p.next(); continue; }
            break;
        }
        if (!ok) { p.i = save; skipStatement(p); continue; }
        p.eat(';');
    }
    return globals;
}
function skipStatement(p: Parser) {
    let depth = 0;
    while (!p.eof()) {
        const t = p.next();
        if (t.v === '{') depth++;
        if (t.v === '}') { depth--; if (depth === 0) { if (p.is(';')) p.next(); return; } }
        if (t.v === ';' && depth === 0) return;
    }
}

// ---------------------------------------------------------------- layout + image
function align(t: CType): number {
    return sizeOf(t) >= 2 ? 2 : 1;
}

/** Struct classes, the DataSegment class (one accessor per global at g.off), ADDR and ENUMS. */
export function emitAccessors(L: string[], globals: Global[], dsInit = 'export const D = new DataSegment(mem, 0);', skipStructs: RegExp | null = /^Terrain/) {
    const used = new Set<string>();
    const collect = (t: CType) => {
        if (t.k === 'struct' && !used.has(t.name)) {
            used.add(t.name);
            for (const f of structs.get(t.name)!.fields) collect(f.type);
        } else if (t.k === 'arr') collect(t.of);
        else if (t.k === 'union') t.fields.forEach(f => collect(f.type));
    };
    for (const g of globals) collect(g.type);
    // struct classes for every struct (also those only used by code; F-15 leaves out its Terrain ones)
    for (const s of structs.values()) if (s.name && !(skipStructs && skipStructs.test(s.name))) collect({ k: 'struct', name: s.name });

    const tsPrimGet = (p: Prim, o: string) => ({ i8: `this.dv.getInt8(${o})`, u8: `this.dv.getUint8(${o})`, i16: `this.dv.getInt16(${o}, true)`, u16: `this.dv.getUint16(${o}, true)`, i32: `this.dv.getInt32(${o}, true)`, u32: `this.dv.getUint32(${o}, true)` })[p];
    const tsPrimSet = (p: Prim, o: string) => ({ i8: `this.dv.setInt8(${o}, v)`, u8: `this.dv.setUint8(${o}, v)`, i16: `this.dv.setInt16(${o}, v, true)`, u16: `this.dv.setUint16(${o}, v, true)`, i32: `this.dv.setInt32(${o}, v, true)`, u32: `this.dv.setUint32(${o}, v, true)` })[p];
    const typedArray = (p: Prim) => ({ i8: 'Int8Array', u8: 'Uint8Array', i16: 'Int16Array', u16: 'Uint16Array', i32: 'Int32Array', u32: 'Uint32Array' })[p];
    const flatPrim = (t: CType): { p: Prim; n: number } | null => {
        if (t.k === 'prim') return { p: t.p, n: 1 };
        if (t.k === 'ptr') return { p: t.far ? 'u32' : 'u16', n: 1 };
        if (t.k === 'arr') { const e = flatPrim(t.of); return e ? { p: e.p, n: e.n * t.n } : null; }
        return null;
    };

    function accessor(name: string, t: CType, base: string, indent: string, cacheHost: string): string[] {
        const out: string[] = [];
        if (t.k === 'prim' || t.k === 'ptr') {
            const p: Prim = t.k === 'prim' ? t.p : t.far ? 'u32' : 'u16';
            out.push(`${indent}get ${name}(): number { return ${tsPrimGet(p, base)}; }`);
            out.push(`${indent}set ${name}(v: number) { ${tsPrimSet(p, base)}; }`);
        } else if (t.k === 'arr' && flatPrim(t)) {
            const fp = flatPrim(t)!;
            const ta = typedArray(fp.p);
            // typed array views need natural alignment; fall back to unaligned-safe helper
            out.push(`${indent}get ${name}(): ${ta} { return ${cacheHost}.view('${name}', ${ta}, ${base}, ${fp.n}); }`);
        } else if (t.k === 'arr' && t.of.k === 'struct') {
            const sz = sizeOf(t.of);
            // `items[1]` closing a struct is C's variable-length idiom: allow indexing past it
            const n = t.n === 1 ? 64 : t.n;
            out.push(`${indent}get ${name}(): StructArray<${t.of.name}> { return ${cacheHost}.structs('${name}', ${t.of.name}, ${base}, ${n}, ${sz}); }`);
        } else if (t.k === 'arr' && t.of.k === 'arr' && t.of.of.k === 'struct') {
            throw new Error('nested struct arrays unsupported');
        } else if (t.k === 'struct') {
            out.push(`${indent}get ${name}(): ${t.name} { return ${cacheHost}.struct('${name}', ${t.name}, ${base}); }`);
        } else if (t.k === 'union') {
            const big = sizeOf(t) === 4;
            const wf = t.fields.find(f => f.type.k === 'prim' || f.type.k === 'ptr');
            const signed = wf && wf.type.k === 'prim' && wf.type.p.startsWith('i');
            out.push(`${indent}get ${name}(): ${big ? 'Union32' : 'Union16'} { return ${cacheHost}.union('${name}', ${big ? 'Union32' : 'Union16'}, ${base}, ${signed ? 'true' : 'false'}); }`);
        } else {
            out.push(`${indent}/* ${name}: unsupported type */`);
        }
        return out;
    }

    for (const name of [...used].sort()) {
        const s = structs.get(name)!;
        L.push(`export class ${name} extends Struct {`);
        L.push(`    static readonly SIZE = ${s.size};`);
        L.push(`    static readonly OFFSETS: Record<string, number> = { ${s.fields.map(f => `${f.name}: ${f.off}`).join(', ')} };`);
        for (const f of s.fields) {
            L.push(`    /** +0x${f.off.toString(16)} */`);
            L.push(...accessor(f.name, f.type, `this.o + ${f.off}`, '    ', 'this'));
        }
        L.push('}');
        L.push('');
    }

    L.push('/** Every global of the data segment, by its C name. */');
    L.push('export class DataSegment extends Struct {');
    for (const g of globals) {
        L.push(`    /** ${g.name} @0x${g.off.toString(16)} */`);
        L.push(...accessor(g.name, g.type, `${g.off}`, '    ', 'this'));
    }
    L.push('}');
    L.push(dsInit);
    L.push('');
    L.push('/** Near address of each global (for pointer arithmetic / &global). */');
    L.push('export const ADDR = {');
    for (const g of globals) L.push(`    ${g.name}: 0x${g.off.toString(16)},`);
    L.push('} as const;');
    L.push('');
    L.push('export const ENUMS = {');
    for (const [k, v] of enums) L.push(`    ${k}: ${v},`);
    L.push('} as const;');
    return used.size;
}

function main() {
    const args = process.argv.slice(2);
    const sep = args.indexOf('--');
    const [out, ...dataFiles] = args.slice(0, sep);
    const headers = args.slice(sep + 1);
    for (const h of headers) collectDefines(fs.readFileSync(h, 'latin1'));
    for (const h of headers) parseHeader(fs.readFileSync(h, 'latin1'));
    let globals: Global[] = [];
    for (const f of dataFiles) globals = globals.concat(parseData(fs.readFileSync(f, 'latin1')));

    // dedupe (extern + definition): keep the one with an initialiser / complete type
    const byName = new Map<string, Global>();
    for (const g of globals) {
        const prev = byName.get(g.name);
        if (!prev || g.init !== undefined || (prev.type.k === 'arr' && prev.type.n <= 0)) byName.set(g.name, g);
    }
    globals = [...byName.values()].filter(g => {
        try {
            sizeOf(g.type);
            return true;
        } catch (e) {
            console.warn(`skipping ${g.name}: ${(e as Error).message}`);
            return false;
        }
    });

    // lay out: 2-byte aligned like MSC near data; leave offset 0 unused (NULL)
    let off = 16;
    for (const g of globals) {
        const a = align(g.type);
        off = (off + a - 1) & ~(a - 1);
        g.off = off;
        off += Math.max(1, sizeOf(g.type));
    }
    const offsets = new Map(globals.map(g => [g.name, g]));
    // string literals used by pointer initialisers go after the globals
    const rodata: { off: number; bytes: number[] }[] = [];
    const strLit = (bytes: number[]) => {
        off = (off + 1) & ~1;
        const o = off;
        rodata.push({ off: o, bytes: [...bytes, 0] });
        off += bytes.length + 1;
        return o;
    };
    // writes
    const image = new Uint8Array(0x20000);
    const dv = new DataView(image.buffer);
    const writePrim = (p: Prim, o: number, v: number) => {
        switch (p) {
            case 'i8': case 'u8': dv.setUint8(o, v & 0xff); break;
            case 'i16': case 'u16': dv.setUint16(o, v & 0xffff, true); break;
            case 'i32': case 'u32': dv.setUint32(o, v >>> 0, true); break;
        }
    };
    const refValue = (r: { ref: string; addr: boolean; index?: number }): number => {
        const g = offsets.get(r.ref);
        if (g && r.index) return g.off + r.index * (g.type.k === 'arr' ? sizeOf(g.type.of) : 1);
        if (g) return g.off; // array decay or &global
        if (defines.has(r.ref) || enums.has(r.ref)) return new Parser(tokenize(r.ref)).expr();
        if (r.ref === 'NULL') return 0;
        console.warn(`unresolved reference ${r.ref}`);
        return 0;
    };

    // write an initialiser; returns how many items of `items` were consumed (brace elision)
    function writeInit(t: CType, o: number, items: Init[], idx: number): number {
        if (idx >= items.length) return idx;
        const it = items[idx];
        switch (t.k) {
            case 'prim':
                if (Array.isArray(it)) { writeInit(t, o, it, 0); return idx + 1; }
                if (typeof it === 'number') writePrim(t.p, o, it);
                else if (typeof it === 'object' && 'ref' in it) writePrim(t.p, o, refValue(it));
                return idx + 1;
            case 'ptr':
                if (Array.isArray(it)) { writeInit(t, o, it, 0); return idx + 1; }
                if (typeof it === 'number') writePrim(t.far ? 'u32' : 'u16', o, it);
                else if (typeof it === 'object' && 'str' in it) writePrim(t.far ? 'u32' : 'u16', o, strLit(it.str));
                else if (typeof it === 'object' && 'ref' in it) writePrim(t.far ? 'u32' : 'u16', o, refValue(it));
                return idx + 1;
            case 'arr': {
                if (typeof it === 'object' && !Array.isArray(it) && 'str' in it && t.of.k === 'prim' && PRIM_SIZE[t.of.p] === 1) {
                    it.str.slice(0, t.n).forEach((b, k) => image[o + k] = b);
                    return idx + 1;
                }
                const es = sizeOf(t.of);
                if (Array.isArray(it)) {
                    let j = 0;
                    for (let k = 0; k < t.n && j < it.length; k++) j = writeInit(t.of, o + k * es, it, j);
                    return idx + 1;
                }
                let j = idx;
                for (let k = 0; k < t.n && j < items.length; k++) j = writeInit(t.of, o + k * es, items, j);
                return j;
            }
            case 'struct': {
                const s = structs.get(t.name)!;
                if (Array.isArray(it)) {
                    let j = 0;
                    for (const f of s.union ? s.fields.slice(0, 1) : s.fields) { if (j >= it.length) break; j = writeInit(f.type, o + f.off, it, j); }
                    return idx + 1;
                }
                let j = idx;
                for (const f of s.union ? s.fields.slice(0, 1) : s.fields) { if (j >= items.length) break; j = writeInit(f.type, o + f.off, items, j); }
                return j;
            }
            case 'union':
                return writeInit(t.fields[0].type, o, items, idx);
        }
    }
    for (const g of globals) if (g.init !== undefined) writeInit(g.type, g.off, [g.init], 0);
    for (const r of rodata) r.bytes.forEach((b, k) => image[r.off + k] = b);
    const memSize = (off + 0xff) & ~0xff;

    // ------------------------------------------------------------ emit TS
    const L: string[] = [];
    L.push(`/* Generated by tools/cgen.ts from ${dataFiles.map(f => path.basename(f)).join(', ')} — do not edit. */`);
    L.push(`/* eslint-disable */`);
    L.push(`import { Mem, Struct, StructArray, Union16, Union32 } from '../c/mem';
import { setNearSegment } from '../c/cstd';`);
    L.push('');
    L.push(`export const MEM_SIZE = 0x${memSize.toString(16)};`);
    L.push(`const IMAGE = '${Buffer.from(image.subarray(0, memSize)).toString('base64')}';`);
    L.push(`export const mem = Mem.fromBase64(IMAGE, MEM_SIZE);`);
    L.push(`const dv = mem.dv;`);
    L.push(`setNearSegment(mem.buf);`);
    L.push('const atCache = new Map<Function, Map<number, Struct>>();');
    L.push('/** A struct accessor for a near pointer (or the accessor itself). */');
    L.push('export function at<T extends Struct>(cls: new (m: Mem, o: number) => T, p: number | T): T {');
    L.push('    // a struct array (as C passes one): its first element');
    L.push('    if (Array.isArray(p)) return (p as unknown as T[])[0];');
    L.push("    if (typeof p !== 'number') return p;");
    L.push('    let c = atCache.get(cls);');
    L.push('    if (!c) atCache.set(cls, (c = new Map()));');
    L.push('    let s = c.get(p & 0xffff) as T | undefined;');
    L.push('    if (!s) c.set(p & 0xffff, (s = new cls(mem, p & 0xffff)));');
    L.push('    return s;');
    L.push('}');
    L.push('');

    const nStructs = emitAccessors(L, globals);
    fs.writeFileSync(out, L.join('\n') + '\n');
    console.log(`${globals.length} globals, ${nStructs} structs, ${memSize} bytes -> ${out}`);
}
if (process.argv[1] && /cgen.ts$/.test(process.argv[1])) main();
