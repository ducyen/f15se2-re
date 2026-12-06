// Debug helper: decode a .PIC to a PNG using the game palette.  npx tsx tools/pic2png.ts NAME.PIC out.png
import { encodePng } from "./png";
import fs from 'node:fs';
import path from 'node:path';
import { decodePic } from '../src/data/pic';
import { buildPalette } from '../src/render/palette';
const [name, out] = process.argv.slice(2);
const img = decodePic(new Uint8Array(fs.readFileSync(path.join(process.env.F15_DATA_DIR!, name))));
const pal = buildPalette(false, 0);
const buf = Buffer.alloc(320 * 200 * 3);
for (let i = 0; i < img.length; i++) { buf[i*3] = pal[img[i]*4]; buf[i*3+1] = pal[img[i]*4+1]; buf[i*3+2] = pal[img[i]*4+2]; }
fs.writeFileSync(out, encodePng(320, 200, buf));
const hist = new Map<number, number>(); for (const v of img) hist.set(v, (hist.get(v) ?? 0) + 1);
console.log('colors', [...hist.entries()].sort((a,b)=>b[1]-a[1]).slice(0,12));
