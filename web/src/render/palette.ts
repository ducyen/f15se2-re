/**
 * The 256-colour VGA palette as egame programs it (egsys.c setupDac):
 *   0x00-0x0F  MGRAPHIC's 16-colour palette
 *   0x10-0x5F  dacValues1
 *   0x60-0xFF  dacValues (day) / otherDacValues (night); entries 0x70-0x7F are the
 *              ground ramp, replaced by g_dacGroundPaletteSrc unless the theater's
 *              horizon ground colour is 2.
 * 0x80-0xFF hold 8 haze bands of the 16 base colours used for distance shading.
 */
import { DAC_GROUND_SRC, DAC_VALUES_1, DAC_VALUES_DAY, DAC_VALUES_NIGHT, EGA_PALETTES } from '../data/tables.generated';

const expand6 = (v: number) => ((v & 0x3f) << 2) | ((v & 0x3f) >> 4);

/** Returns 256 RGBA entries. */
/** `dac` picks the driver's 16-colour set for 0..15 (gfx_setDac). */
export function buildPalette(night: boolean, horizonGroundColor: number, dac = 0): Uint8Array {
    const rgb = new Uint8Array(256 * 3);
    rgb.set(EGA_PALETTES.subarray(dac * 48, dac * 48 + 48), 0);
    rgb.set(DAC_VALUES_1, 0x10 * 3);
    const hi = new Uint8Array(night ? DAC_VALUES_NIGHT : DAC_VALUES_DAY);
    if (!night && horizonGroundColor !== 2) hi.set(DAC_GROUND_SRC, 0x30);
    rgb.set(hi, 0x60 * 3);
    const out = new Uint8Array(256 * 4);
    for (let i = 0; i < 256; i++) {
        out[i * 4] = expand6(rgb[i * 3]);
        out[i * 4 + 1] = expand6(rgb[i * 3 + 1]);
        out[i * 4 + 2] = expand6(rgb[i * 3 + 2]);
        out[i * 4 + 3] = 255;
    }
    return out;
}

export function paletteCss(pal: Uint8Array, index: number): string {
    const i = (index & 0xff) * 4;
    return `rgb(${pal[i]},${pal[i + 1]},${pal[i + 2]})`;
}
