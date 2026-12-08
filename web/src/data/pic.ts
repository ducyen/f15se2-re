/**
 * .PIC image decoder (shared/picimpl.c): 12-bit-max LZW followed by RLE with a
 * 0x90 escape. Output is a width x rows indexed image (320x200; TITLE640.PIC is 640x350,
 * decoded by EGRAPHIC in EGA mode 10h). Header low byte: bit 7 set =
 * byte mode (8bpp, max code width = -byte), clear = nibble mode (4bpp, 2 px/byte).
 */
export function decodePic(file: Uint8Array, rows = 200, width = 320): Uint8Array {
    let pos = 0;
    const word = () => {
        const w = (file[pos] ?? 0) | ((file[pos + 1] ?? 0) << 8);
        pos += 2;
        return w;
    };

    let fileWord = word();
    let al = fileWord & 0xff;
    const byteMode = (al & 0x80) !== 0;
    if (byteMode) al = (-((al << 24) >> 24)) & 0xff;
    const maxWidth = al;
    let remaining = 8;

    const dictParent = new Uint16Array(2048);
    const dictChar = new Uint8Array(2048);
    let codeWidth = 9, maxCode = 511, nextCode = 256;
    const reset = () => {
        for (let i = 0; i < 256; i++) {
            dictParent[i] = 0xffff;
            dictChar[i] = i;
        }
        nextCode = 256;
        codeWidth = 9;
        maxCode = 511;
    };
    reset();
    let prevCode = 0, firstChar = 0;

    const readCode = () => {
        let bits = (fileWord >>> (16 - remaining)) & 0xffff;
        let cl = remaining;
        if (cl < codeWidth) {
            fileWord = word();
            bits = (bits | (fileWord << cl)) & 0xffff;
            cl += 16;
        }
        remaining = cl - codeWidth;
        return bits & ((1 << codeWidth) - 1);
    };

    const out = new Uint8Array(4096);
    let outPos = 0, outLen = 0;
    const step = () => {
        let code = readCode();
        const orig = code;
        let top = 0;
        if (code >= nextCode) {
            out[top++] = firstChar;
            code = prevCode;
        }
        while (code < 2048 && dictParent[code] !== 0xffff && top < 4096) {
            out[top++] = dictChar[code];
            code = dictParent[code];
        }
        if (code < 2048) out[top++] = dictChar[code];
        firstChar = dictChar[code & 2047];
        if (nextCode < 2048) {
            dictParent[nextCode] = prevCode;
            dictChar[nextCode] = firstChar;
            nextCode++;
        }
        if (nextCode > maxCode) {
            codeWidth++;
            maxCode = (1 << codeWidth) - 1;
            if (codeWidth > maxWidth) reset();
        }
        prevCode = orig;
        out.subarray(0, top).reverse();
        return top;
    };
    const nextByte = () => {
        if (outPos >= outLen) {
            outLen = step();
            outPos = 0;
        }
        return out[outPos++];
    };

    let rlePrev = 0, rleLeft = 0;
    const decodeRow = (buf: Uint8Array, count: number) => {
        let o = 0, guard = 0;
        while (o < count && ++guard < 50000) {
            if (rleLeft > 0) {
                buf[o++] = rlePrev;
                rleLeft--;
                continue;
            }
            const ch = nextByte();
            if (ch === 0x90) {
                const n = nextByte();
                if (n === 0) {
                    buf[o++] = 0x90;
                    rlePrev = 0x90;
                } else rleLeft = n - 1;
            } else {
                buf[o++] = ch;
                rlePrev = ch;
            }
        }
    };

    const img = new Uint8Array(width * rows);
    const half = width >> 1;
    const tmp = new Uint8Array(half);
    const row = new Uint8Array(width);
    for (let y = 0; y < rows; y++) {
        if (!byteMode) {
            decodeRow(tmp, half);
            for (let i = 0; i < half; i++) {
                row[i * 2] = tmp[i] & 0x0f;
                row[i * 2 + 1] = tmp[i] >> 4;
            }
        } else decodeRow(row, width);
        img.set(row, y * width);
    }
    return img;
}
