/**
 * Make the translated START (src/f117/start) cooperative for the browser: the routines
 * that wait (waitFrame, the timer frame; callNear, which runs a routine by its address)
 * and every routine that can reach them become async, and their calls are awaited.
 * The same as c2ts's C2TS_ASYNC, but on the hand-fixed TypeScript.
 *
 *   [F117_DIR=end] npx tsx tools/f117-asyncify.ts [extra seed names...]
 *
 * Calls are matched by name (START's routine names are unique across its files); a call
 * to an async routine inside a nested function is reported, not rewritten. Parsing is
 * rolldown's (oxc) parseAst: TypeScript 7 has no JavaScript API.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseAst } from 'rolldown/parseAst';

type Node = { type: string; start: number; end: number; [k: string]: unknown };
const dir = path.join(import.meta.dirname, '../src/f117/' + (process.env.F117_DIR ?? 'start'));
const files = fs.readdirSync(dir).filter(f => f.endsWith('.ts') && !f.endsWith('.generated.ts'));
const seeds = ['waitFrame', 'callNear', ...process.argv.slice(2)];

const isNode = (v: unknown): v is Node => !!v && typeof v === 'object' && typeof (v as Node).type === 'string';
function children(n: Node): Node[] {
    const out: Node[] = [];
    for (const [k, v] of Object.entries(n)) {
        if (k === 'loc') continue;
        if (Array.isArray(v)) { for (const c of v) if (isNode(c)) out.push(c); }
        else if (isNode(v)) out.push(v);
    }
    return out;
}
const isFn = (n: Node) => n.type === 'FunctionDeclaration' || n.type === 'ArrowFunctionExpression' || n.type === 'FunctionExpression';

type Fn = { name: string; file: string; node: Node };
const texts = new Map<string, string>();
const fns = new Map<string, Fn>();
const calls = new Map<string, Set<string>>();

for (const f of files) {
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    texts.set(f, text);
    const prog = parseAst(text, { lang: 'ts' }) as unknown as Node;
    for (let st of prog.body as Node[]) {
        if (st.type === 'ExportNamedDeclaration' && st.declaration) st = st.declaration as Node;
        if (st.type === 'FunctionDeclaration' && st.id && st.body) add((st.id as { name: string }).name, f, st);
        if (st.type === 'VariableDeclaration') {
            for (const d of st.declarations as Node[]) {
                const init = d.init as Node | null, id = d.id as Node & { name?: string };
                if (init && id.type === 'Identifier' && (init.type === 'ArrowFunctionExpression' || init.type === 'FunctionExpression')) add(id.name!, f, init);
            }
        }
    }
}
function add(name: string, file: string, node: Node) {
    if (fns.has(name)) throw new Error(`${name} defined twice (${fns.get(name)!.file}, ${file})`);
    fns.set(name, { name, file, node });
    const set = new Set<string>();
    const walk = (n: Node) => {
        if (n.type === 'CallExpression' && (n.callee as Node).type === 'Identifier') set.add((n.callee as { name: string }).name);
        children(n).forEach(walk);
    };
    walk(node);
    calls.set(name, set);
}

// the async closure
const asyncSet = new Set(seeds.filter(s => fns.has(s)));
for (let changed = true; changed; ) {
    changed = false;
    for (const [name, cs] of calls) {
        if (asyncSet.has(name)) continue;
        if ([...cs].some(c => asyncSet.has(c))) { asyncSet.add(name); changed = true; }
    }
}

type Edit = { at: number; end: number; text: string; order: number };
const edits = new Map<string, Edit[]>();
const problems: string[] = [];
const push = (f: string, e: Edit) => { if (!edits.has(f)) edits.set(f, []); edits.get(f)!.push(e); };
const lineOf = (f: string, pos: number) => texts.get(f)!.slice(0, pos).split('\n').length;

for (const fn of fns.values()) {
    const node = fn.node, text = texts.get(fn.file)!;
    if (asyncSet.has(fn.name) && !node.async) {
        // `function` keyword (declarations and function expressions) or the arrow's parameters
        const at = node.type === 'ArrowFunctionExpression' ? node.start : text.indexOf('function', node.start);
        push(fn.file, { at, end: at, text: 'async ', order: 0 });
        const rt = node.returnType as Node | null;
        if (rt) {
            const t = rt.typeAnnotation as Node;
            push(fn.file, { at: t.start, end: t.end, text: `Promise<${text.slice(t.start, t.end)}>`, order: 0 });
        }
    }
    const visit = (n: Node, nested: boolean, parent: Node | null) => {
        if (n.type === 'CallExpression' && (n.callee as Node).type === 'Identifier' && asyncSet.has((n.callee as { name: string }).name)) {
            const callee = (n.callee as { name: string }).name;
            if (nested || !asyncSet.has(fn.name)) problems.push(`${fn.file}:${lineOf(fn.file, n.start)}: ${callee}() in ${nested ? 'a nested function' : 'sync ' + fn.name}`);
            else if (parent?.type !== 'AwaitExpression') {
                push(fn.file, { at: n.start, end: n.start, text: '(await ', order: 1 });
                push(fn.file, { at: n.end, end: n.end, text: ')', order: 2 });
            }
        }
        const inner = n !== node && isFn(n);
        for (const c of children(n)) visit(c, nested || inner, n);
    };
    visit(node, false, null);
}

for (const [f, es] of edits) {
    let text = texts.get(f)!;
    // from the end; at one spot, a ')' closes before the next '(await ' opens
    es.sort((a, b) => b.at - a.at || a.order - b.order);
    for (const e of es) text = text.slice(0, e.at) + e.text + text.slice(e.end);
    fs.writeFileSync(path.join(dir, f), text);
}
console.log(`async: ${asyncSet.size} routines`);
console.log([...asyncSet].sort().join(' '));
if (problems.length) console.log('to fix by hand:\n' + problems.join('\n'));
