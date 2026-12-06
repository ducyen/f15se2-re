import fs from 'node:fs';
import path from 'node:path';
import { parse3D3 } from '../src/data/formats';
import { decodeShape, type ShapeNode, type ShapeBody } from '../src/model/shape';
const dir = process.env.F15_DATA_DIR!;
for (const f of process.argv.slice(2)) {
  const lib = parse3D3(new Uint8Array(fs.readFileSync(path.join(dir, f))));
  let errs = 0, bodies = 0, ordered = 0, faces = 0, lines = 0, bad = 0;
  const summary: string[] = [];
  for (let i = 0; i < lib.offsets.length; i++) {
    try {
      const s = decodeShape(lib, i);
      const parts: string[] = [];
      const walk = (n: ShapeNode): void => {
        if (n.kind === 'lod') { walk(n.near); walk(n.far); return; }
        bodies++;
        const b = n as ShapeBody;
        if (b.kind === 'mesh') {
          const prims = Array.isArray(b.prims) ? b.prims : (ordered++, b.prims.runs.flat());
          for (const p of prims) {
            if (p.type === 'face') { faces++; for (const e of p.edges) if (e >= b.edges.length) bad++; }
            else { lines++; if (p.edge >= b.edges.length) bad++; }
          }
          for (const e of b.edges) if (e.a >= b.vertices.length || e.b >= b.vertices.length) bad++;
          parts.push(`m${b.planes.length}/${b.vertices.length}/${b.edges.length}/${prims.length}${Array.isArray(b.prims) ? '' : '*'}`);
        } else parts.push(b.kind);
      };
      walk(s.root);
      summary.push(`${i}:${parts.join('|')}`);
    } catch (e) { errs++; summary.push(`${i}:ERR ${(e as Error).message}`); }
  }
  console.log(f, { shapes: lib.offsets.length, errs, bodies, ordered, faces, lines, bad });
  console.log(summary.join('  '));
}
