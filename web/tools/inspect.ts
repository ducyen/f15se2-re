import fs from 'node:fs';
import path from 'node:path';
import { parse3D3, parse3DT, parse3DG, parseWLD } from '../src/data/formats';
const dir = process.env.F15_DATA_DIR ?? process.argv[2];
const rd = (n: string) => new Uint8Array(fs.readFileSync(path.join(dir, n)));
for (const f of ['15FLT.3D3', 'ME.3D3', 'PG.3D3', 'PHOTO.3D3']) {
  const s = parse3D3(rd(f));
  console.log(f, 'shapes', s.offsets.length, 'bytes', s.data.length, 'refs', s.refX.length, 'pools', s.poolX.length, s.poolY.length, s.poolZ.length);
}
const t = parse3DT(rd('ME.3DT'));
console.log('3DT tiles per lod', t.map(l => l.length), 'objs lod1', t[1].map(x => x.length).join(','));
const g = parse3DG(rd('ME.3DG'));
console.log('3DG lod3', Array.from(g.lod3.slice(0, 32)).join(','));
const w = parseWLD(rd('ME.WLD'));
console.log('WLD objects', w.objects.length, 'ground', w.groundUnitCount, 'names', w.names.length);
for (const o of w.objects.slice(0, 40)) console.log(o.name.padEnd(14), o.x, o.y, 'type', o.unitType, 'flags', (o.targetFlags & 0xffff).toString(16), 'occ', o.occupantType, 'obj', o.objectIdx);
