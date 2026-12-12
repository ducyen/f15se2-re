/**
 * Data segment accessors for F-117A's VGAME (or START), from the f117-re sources.
 *
 * Unlike cgen.ts (F-15, whose data segment is rebuilt from egdata.c), the data of
 * F-117A stays in the player's own executable: the C there names DGROUP offsets
 * through a symbol file (`data ADDR name`) and declares them `extern`. This tool
 * takes the types from those declarations and the offsets from the symbol file,
 * and writes the same kind of module as cgen.ts (struct classes, DataSegment,
 * ADDR), whose memory is filled at run time from the unpacked EXE
 * (`loadDataSegment`). No game data goes into the generated file.
 *
 *   [VGEN_GLOBALS=globals.json] npx tsx tools/vgen.ts <out.ts> <name.sym> -- <header.h ...> <code.c ...>
 */
import fs from 'node:fs';
import path from 'node:path';
import { type CType, type Global, collectDefines, emitAccessors, parseData, parseHeader, sizeOf } from './cgen';

/** Top-level statements (declarations end at ';', bodies at their closing brace). */
function statements(s: string): string[] {
    const out: string[] = [];
    let depth = 0, start = 0;
    s = s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/.*$/gm, '').replace(/^\s*#.*$/gm, '');
    for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (c === '{') depth++;
        else if (c === '}') {
            depth--;
            if (depth === 0) { out.push(s.slice(start, i + 1)); start = i + 1; }
        } else if (c === ';' && depth === 0) { out.push(s.slice(start, i + 1)); start = i + 1; }
    }
    return out;
}

function main() {
    const args = process.argv.slice(2);
    const sep = args.indexOf('--');
    const [out, symFile] = args.slice(0, sep);
    const files = args.slice(sep + 1);
    const src = files.map(f => fs.readFileSync(f, 'latin1').split('\r').join(''));
    for (const s of src) collectDefines(s);
    for (const s of src) parseHeader(s);

    // the data addresses of the symbol file, in address order
    const addr = new Map<string, number>();
    const symList: { name: string; a: number }[] = [];
    // the code addresses of the routines translated to C (`code ADDR name c`): near function pointers in the data
    const codeList: { name: string; a: number }[] = [];
    for (const line of fs.readFileSync(symFile, 'latin1').split(/\r?\n/)) {
        const mc = /^code\s+([0-9a-fA-F]+)\s+([A-Za-z_]\w*)\s+c\b/.exec(line);
        if (mc) codeList.push({ name: mc[2], a: parseInt(mc[1], 16) });
        const m = /^data\s+([0-9a-fA-F]+)\s+([A-Za-z_]\w*)/.exec(line);
        if (!m) continue;
        const a = parseInt(m[1], 16);
        if (!addr.has(m[2])) {
            addr.set(m[2], a);
            symList.push({ name: m[2], a });
        }
    }
    symList.sort((x, y) => x.a - y.a);
    const nextAddr = (a: number) => {
        for (const s of symList) if (s.a > a) return s.a;
        return 0x10000;
    };

    // the types of the globals: their extern declarations (or definitions) in the C
    const byName = new Map<string, Global>();
    for (let i = 0; i < src.length; i++) {
        let gl: Global[];
        try {
            gl = parseData(src[i]);
        } catch {
            // one statement at a time, so that one the parser cannot read loses only itself
            gl = [];
            for (const st of statements(src[i])) {
                try {
                    gl.push(...parseData(st));
                } catch (e) {
                    console.warn(`${path.basename(files[i])}: ${(e as Error).message.slice(0, 120)}`);
                }
            }
        }
        for (const g of gl) {
            const prev = byName.get(g.name);
            if (!prev || (prev.type.k === 'arr' && prev.type.n <= 0 && !(g.type.k === 'arr' && g.type.n <= 0))) byName.set(g.name, g);
        }
    }
    const globals: Global[] = [];
    const missing: string[] = [];
    for (const g of byName.values()) {
        const a = addr.get(g.name);
        if (a === undefined) {
            missing.push(g.name);
            continue;
        }
        let t: CType = g.type;
        // incomplete arrays
        if (t.k === 'arr' && t.n <= 0) {
            let es: number;
            try {
                es = sizeOf(t.of);
            } catch (e) {
                console.warn(`skipping ${g.name}: ${(e as Error).message}`);
                continue;
            }
            // C does not check bounds and the tables run on past the next name (named fields inside
            // them, or code that indexes past the end): reach to the end of the segment
            const n = Math.floor((0x10000 - a) / es);
            t = { ...t, n: Math.max(1, t.of.k === 'struct' ? Math.min(n, 2048) : n) };
        }
        // arrays of scalars that the code indexes past their declared end (joyAxes[2] is
        // read as joyAxes[4], [5], the keyboard stick): the view reaches the next name
        else if (t.k === 'arr' && t.of.k !== 'struct' && t.of.k !== 'arr') {
            try {
                const es = sizeOf(t.of);
                const room = Math.floor((nextAddr(a) - a) / es);
                if (room > t.n) t = { ...t, n: room };
            } catch { /* left as declared */ }
        }
        try {
            sizeOf(t);
        } catch (e) {
            console.warn(`skipping ${g.name}: ${(e as Error).message}`);
            continue;
        }
        globals.push({ name: g.name, type: t, off: a });
    }
    globals.sort((x, y) => x.off - y.off);
    if (missing.length) console.warn(`declared in C but not in ${path.basename(symFile)} (${missing.length}): ${missing.sort().join(' ')}`);

    const LIB = process.env.VGEN_LIB ?? '../c';
    const L: string[] = [];
    L.push(`/* Generated by tools/vgen.ts from ${path.basename(symFile)} and the declarations of the f117-re sources — do not edit. */`);
    L.push(`/* eslint-disable */`);
    L.push(`import { Mem, Struct, StructArray, Union16, Union32 } from '${LIB}/mem';
import { farStructLoc, setNearSegment } from '${LIB}/cstd';`);
    L.push('');
    L.push(`export const MEM_SIZE = 0x10000;`);
    L.push(`/** DGROUP: filled from the player's executable by loadDataSegment. */`);
    L.push(`export const mem = new Mem(MEM_SIZE);`);
    L.push(`const dv = mem.dv;`);
    L.push(`setNearSegment(mem.buf);`);
    L.push(`/** Copies DGROUP (from its paragraph in the unpacked load image) into mem. */`);
    L.push(`export function loadDataSegment(image: Uint8Array, dgroupPara: number): void {`);
    L.push(`    const d = image.subarray(dgroupPara * 16, dgroupPara * 16 + MEM_SIZE);`);
    L.push(`    mem.u8.fill(0);`);
    L.push(`    mem.u8.set(d);`);
    L.push(`}`);
    L.push('const atCache = new Map<Function, Map<number, Struct>>();');
    L.push('/** A struct accessor for a near pointer (or the accessor itself). */');
    L.push('export function at<T extends Struct>(cls: new (m: Mem, o: number) => T, p: number | T): T {');
    L.push('    // a struct array (as C passes one): its first element');
    L.push('    if (Array.isArray(p)) return (p as unknown as T[])[0];');
    L.push("    if (typeof p !== 'number') return p;");
    L.push('    // a far pointer outside DGROUP (MK_FP(seg, off) of an allocated block)');
    L.push('    const far = farStructLoc(p, mem.buf);');
    L.push('    if (far) return new cls(far[0], far[1]);');
    L.push('    let c = atCache.get(cls);');
    L.push('    if (!c) atCache.set(cls, (c = new Map()));');
    L.push('    let s = c.get(p & 0xffff) as T | undefined;');
    L.push('    if (!s) c.set(p & 0xffff, (s = new cls(mem, p & 0xffff)));');
    L.push('    return s;');
    L.push('}');
    L.push('');
    const nStructs = emitAccessors(L, globals, undefined, null);
    // every other named address (not declared in the C), for &name and the asm-side routines
    L.push('');
    L.push('/** The other named data addresses of the symbol file. */');
    L.push('export const SYM = {');
    const declared = new Set(globals.map(g => g.name));
    for (const s of symList) if (!declared.has(s.name)) L.push(`    ${s.name}: 0x${s.a.toString(16)},`);
    L.push('} as const;');
    L.push('');
    L.push('/** Code addresses of the C routines (near function pointers stored in the data). */');
    L.push('export const CODE: Record<string, number> = {');
    for (const s of codeList) L.push(`    ${s.name}: 0x${s.a.toString(16)},`);
    L.push('};');
    fs.writeFileSync(out, L.join('\n') + '\n');
    // the globals' types for c2ts (C2TS_GLOBALS)
    if (process.env.VGEN_GLOBALS) fs.writeFileSync(process.env.VGEN_GLOBALS, JSON.stringify(globals.map(g => ({ name: g.name, type: g.type }))));
    console.log(`${globals.length} globals, ${nStructs} structs -> ${out}`);
}
main();
