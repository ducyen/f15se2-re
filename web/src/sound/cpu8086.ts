/**
 * A small real-mode 8086 interpreter (with the few 80186 additions a 1989
 * compiler might emit). It runs the player's own sound driver overlays
 * (ASOUND/ISOUND/TSOUND.EXE) so their music and effects play as on DOS
 * without porting or bundling MicroProse code.
 *
 * Port I/O and software interrupts go to a host. Cycle counts are rough
 * 8088 figures; they only matter for drivers that time sound with delay loops.
 */

export interface CpuHost {
    portIn(port: number, word: boolean): number;
    portOut(port: number, value: number, word: boolean): void;
    /** Handle INT n in the host; return false to dispatch through the IVT. */
    interrupt(n: number, cpu: Cpu8086): boolean;
}

export const enum Flag {
    CF = 0x001, PF = 0x004, AF = 0x010, ZF = 0x040, SF = 0x080,
    TF = 0x100, IF = 0x200, DF = 0x400, OF = 0x800,
}

export const enum R { AX, CX, DX, BX, SP, BP, SI, DI }
export const enum S { ES, CS, SS, DS }

const PARITY = new Uint8Array(256);
for (let i = 0; i < 256; i++) {
    let b = 0;
    for (let k = 0; k < 8; k++) b ^= (i >> k) & 1;
    PARITY[i] = b ? 0 : Flag.PF;
}

export class Cpu8086 {
    readonly mem = new Uint8Array(0x100000);
    readonly r = new Uint16Array(8);
    readonly s = new Uint16Array(4);
    ip = 0;
    flags = 0xf002;
    cycles = 0;
    halted = false;

    // decode state
    private seg = -1;
    private rep = 0;
    private mod = 0;
    private reg = 0;
    private rm = 0;
    private ea = 0;
    private eaSeg = 0;

    constructor(private host: CpuHost) {}

    // ---- memory ----
    rb(seg: number, off: number) { return this.mem[((seg << 4) + (off & 0xffff)) & 0xfffff]; }
    rw(seg: number, off: number) { return this.rb(seg, off) | (this.rb(seg, off + 1) << 8); }
    wb(seg: number, off: number, v: number) { this.mem[((seg << 4) + (off & 0xffff)) & 0xfffff] = v; }
    ww(seg: number, off: number, v: number) { this.wb(seg, off, v & 0xff); this.wb(seg, off + 1, (v >> 8) & 0xff); }

    private fetchB() { const v = this.rb(this.s[S.CS], this.ip); this.ip = (this.ip + 1) & 0xffff; return v; }
    private fetchW() { const v = this.rw(this.s[S.CS], this.ip); this.ip = (this.ip + 2) & 0xffff; return v; }
    private fetchSB() { return (this.fetchB() << 24) >> 24; }

    // ---- registers ----
    get8(i: number) { return i < 4 ? this.r[i] & 0xff : this.r[i - 4] >> 8; }
    set8(i: number, v: number) {
        if (i < 4) this.r[i] = (this.r[i] & 0xff00) | (v & 0xff);
        else this.r[i - 4] = (this.r[i - 4] & 0x00ff) | ((v & 0xff) << 8);
    }

    push(v: number) { this.r[R.SP] -= 2; this.ww(this.s[S.SS], this.r[R.SP], v); }
    pop() { const v = this.rw(this.s[S.SS], this.r[R.SP]); this.r[R.SP] += 2; return v; }

    private getF(f: number) { return (this.flags & f) !== 0; }
    private setF(f: number, on: boolean) { if (on) this.flags |= f; else this.flags &= ~f; }

    // ---- ModR/M ----
    private modrm() {
        const b = this.fetchB();
        this.mod = b >> 6; this.reg = (b >> 3) & 7; this.rm = b & 7;
        if (this.mod === 3) return;
        let ea = 0, defSeg = S.DS;
        const r = this.r;
        switch (this.rm) {
            case 0: ea = r[R.BX] + r[R.SI]; break;
            case 1: ea = r[R.BX] + r[R.DI]; break;
            case 2: ea = r[R.BP] + r[R.SI]; defSeg = S.SS; break;
            case 3: ea = r[R.BP] + r[R.DI]; defSeg = S.SS; break;
            case 4: ea = r[R.SI]; break;
            case 5: ea = r[R.DI]; break;
            case 6: if (this.mod === 0) ea = this.fetchW(); else { ea = r[R.BP]; defSeg = S.SS; } break;
            case 7: ea = r[R.BX]; break;
        }
        if (this.mod === 1) ea += this.fetchSB();
        else if (this.mod === 2) ea += this.fetchW();
        this.ea = ea & 0xffff;
        this.eaSeg = this.s[this.seg >= 0 ? this.seg : defSeg];
        this.cycles += 6;
    }
    private getRM8() { return this.mod === 3 ? this.get8(this.rm) : this.rb(this.eaSeg, this.ea); }
    private setRM8(v: number) { if (this.mod === 3) this.set8(this.rm, v); else this.wb(this.eaSeg, this.ea, v & 0xff); }
    private getRM16() { return this.mod === 3 ? this.r[this.rm] : this.rw(this.eaSeg, this.ea); }
    private setRM16(v: number) { if (this.mod === 3) this.r[this.rm] = v; else this.ww(this.eaSeg, this.ea, v & 0xffff); }

    // ---- flags ----
    private szp(v: number, w: boolean) {
        const m = w ? 0xffff : 0xff;
        v &= m;
        let f = this.flags & ~(Flag.ZF | Flag.SF | Flag.PF);
        if (v === 0) f |= Flag.ZF;
        if (v & (w ? 0x8000 : 0x80)) f |= Flag.SF;
        f |= PARITY[v & 0xff];
        this.flags = f;
    }

    /** ALU op 0..7: ADD OR ADC SBB AND SUB XOR CMP. Returns the result (CMP: unchanged a). */
    private alu(op: number, a: number, b: number, w: boolean): number {
        const m = w ? 0xffff : 0xff, sb = w ? 0x8000 : 0x80;
        let res: number;
        switch (op) {
            case 0: case 2: {
                const c = op === 2 && this.getF(Flag.CF) ? 1 : 0;
                res = a + b + c;
                this.setF(Flag.CF, res > m);
                this.setF(Flag.AF, ((a ^ b ^ res) & 0x10) !== 0);
                this.setF(Flag.OF, ((res ^ a) & (res ^ b) & sb) !== 0);
                break;
            }
            case 3: case 5: case 7: {
                const c = op === 3 && this.getF(Flag.CF) ? 1 : 0;
                res = a - b - c;
                this.setF(Flag.CF, res < 0);
                this.setF(Flag.AF, ((a ^ b ^ res) & 0x10) !== 0);
                this.setF(Flag.OF, ((a ^ b) & (a ^ res) & sb) !== 0);
                break;
            }
            case 1: res = a | b; this.flags &= ~(Flag.CF | Flag.OF | Flag.AF); break;
            case 4: res = a & b; this.flags &= ~(Flag.CF | Flag.OF | Flag.AF); break;
            default: res = a ^ b; this.flags &= ~(Flag.CF | Flag.OF | Flag.AF); break;
        }
        res &= m;
        this.szp(res, w);
        return op === 7 ? a : res;
    }

    private inc(v: number, w: boolean, d: number) {
        const m = w ? 0xffff : 0xff, sb = w ? 0x8000 : 0x80;
        const res = (v + d) & m;
        this.setF(Flag.OF, d > 0 ? res === sb : v === sb);
        this.setF(Flag.AF, ((v ^ res) & 0x10) !== 0);
        this.szp(res, w);
        return res;
    }

    /** Shift/rotate group: op 0..7 ROL ROR RCL RCR SHL SHR SAL SAR. */
    private shift(op: number, v: number, cnt: number, w: boolean) {
        const bits = w ? 16 : 8, m = w ? 0xffff : 0xff, sb = w ? 0x8000 : 0x80;
        cnt &= 0x1f;
        if (cnt === 0) return v;
        this.cycles += 4 * cnt;
        let cf = this.getF(Flag.CF) ? 1 : 0;
        for (let i = 0; i < cnt; i++) {
            switch (op) {
                case 0: cf = (v & sb) ? 1 : 0; v = ((v << 1) | cf) & m; break;
                case 1: cf = v & 1; v = (v >> 1) | (cf ? sb : 0); break;
                case 2: { const n = (v & sb) ? 1 : 0; v = ((v << 1) | cf) & m; cf = n; break; }
                case 3: { const n = v & 1; v = (v >> 1) | (cf ? sb : 0); cf = n; break; }
                case 4: case 6: cf = (v & sb) ? 1 : 0; v = (v << 1) & m; break;
                case 5: cf = v & 1; v >>= 1; break;
                case 7: cf = v & 1; v = (v >> 1) | (v & sb); break;
            }
        }
        this.setF(Flag.CF, cf !== 0);
        const top = (v & sb) !== 0;
        if (op === 0 || op === 2 || op === 4 || op === 6) this.setF(Flag.OF, top !== (cf !== 0));
        else if (op === 1 || op === 3) this.setF(Flag.OF, top !== ((v & (sb >> 1)) !== 0));
        else if (op === 5) this.setF(Flag.OF, false);
        else this.setF(Flag.OF, false);
        if (op >= 4) this.szp(v, w);
        void bits;
        return v;
    }

    private cond(c: number): boolean {
        const f = this.flags;
        let r: boolean;
        switch (c >> 1) {
            case 0: r = (f & Flag.OF) !== 0; break;
            case 1: r = (f & Flag.CF) !== 0; break;
            case 2: r = (f & Flag.ZF) !== 0; break;
            case 3: r = (f & (Flag.CF | Flag.ZF)) !== 0; break;
            case 4: r = (f & Flag.SF) !== 0; break;
            case 5: r = (f & Flag.PF) !== 0; break;
            case 6: r = ((f & Flag.SF) !== 0) !== ((f & Flag.OF) !== 0); break;
            default: r = (f & Flag.ZF) !== 0 || (((f & Flag.SF) !== 0) !== ((f & Flag.OF) !== 0)); break;
        }
        return (c & 1) ? !r : r;
    }

    /** Raise interrupt n (software or hardware). */
    interrupt(n: number) {
        if (this.host.interrupt(n, this)) return;
        this.push(this.flags);
        this.push(this.s[S.CS]);
        this.push(this.ip);
        this.flags &= ~(Flag.IF | Flag.TF);
        this.ip = this.rw(0, n * 4);
        this.s[S.CS] = this.rw(0, n * 4 + 2);
        this.cycles += 51;
    }

    private divide(w: boolean, signed: boolean) {
        const src = w ? this.getRM16() : this.getRM8();
        this.cycles += w ? 150 : 85;
        if (src === 0) { this.interrupt(0); return; }
        if (w) {
            if (signed) {
                const num = ((this.r[R.DX] << 16) | this.r[R.AX]) | 0;
                const d = (src << 16) >> 16;
                const q = Math.trunc(num / d), rem = num % d;
                if (q > 0x7fff || q < -0x8000) { this.interrupt(0); return; }
                this.r[R.AX] = q; this.r[R.DX] = rem;
            } else {
                const num = this.r[R.DX] * 0x10000 + this.r[R.AX];
                const q = Math.floor(num / src);
                if (q > 0xffff) { this.interrupt(0); return; }
                this.r[R.AX] = q; this.r[R.DX] = num % src;
            }
        } else {
            if (signed) {
                const num = (this.r[R.AX] << 16) >> 16;
                const d = (src << 24) >> 24;
                const q = Math.trunc(num / d), rem = num % d;
                if (q > 0x7f || q < -0x80) { this.interrupt(0); return; }
                this.r[R.AX] = ((rem & 0xff) << 8) | (q & 0xff);
            } else {
                const num = this.r[R.AX];
                const q = Math.floor(num / src);
                if (q > 0xff) { this.interrupt(0); return; }
                this.r[R.AX] = ((num % src) << 8) | q;
            }
        }
    }

    /** Execute one instruction (with its prefixes). */
    step() {
        this.seg = -1;
        this.rep = 0;
        const startIp = this.ip;
        let op: number;
        for (;;) {
            op = this.fetchB();
            if (op === 0x26 || op === 0x2e || op === 0x36 || op === 0x3e) { this.seg = (op >> 3) & 3; continue; }
            if (op === 0xf2 || op === 0xf3) { this.rep = op; continue; }
            if (op === 0xf0) continue;
            break;
        }
        this.cycles += 4;
        const r = this.r, s = this.s;

        if (op < 0x40 && (op & 7) < 6) {
            const aluOp = op >> 3;
            const w = (op & 1) === 1;
            switch (op & 7) {
                case 0: case 1: {
                    this.modrm();
                    const a = w ? this.getRM16() : this.getRM8();
                    const b = w ? r[this.reg] : this.get8(this.reg);
                    const res = this.alu(aluOp, a, b, w);
                    if (aluOp !== 7) { if (w) this.setRM16(res); else this.setRM8(res); }
                    return;
                }
                case 2: case 3: {
                    this.modrm();
                    const a = w ? r[this.reg] : this.get8(this.reg);
                    const b = w ? this.getRM16() : this.getRM8();
                    const res = this.alu(aluOp, a, b, w);
                    if (aluOp !== 7) { if (w) r[this.reg] = res; else this.set8(this.reg, res); }
                    return;
                }
                case 4: { const res = this.alu(aluOp, r[R.AX] & 0xff, this.fetchB(), false); if (aluOp !== 7) this.set8(0, res); return; }
                case 5: { const res = this.alu(aluOp, r[R.AX], this.fetchW(), true); if (aluOp !== 7) r[R.AX] = res; return; }
            }
        }

        switch (op) {
            case 0x06: case 0x0e: case 0x16: case 0x1e: this.push(s[op >> 3]); return;
            case 0x07: case 0x17: case 0x1f: s[op >> 3] = this.pop(); return;
            case 0x0f: s[S.CS] = this.pop(); return; // POP CS (8086)
            case 0x27: case 0x2f: { // DAA / DAS
                let al = r[R.AX] & 0xff;
                const oldAl = al, oldCf = this.getF(Flag.CF);
                const sub = op === 0x2f;
                if ((al & 0x0f) > 9 || this.getF(Flag.AF)) { al = sub ? al - 6 : al + 6; this.setF(Flag.AF, true); } else this.setF(Flag.AF, false);
                if (oldAl > 0x99 || oldCf) { al = sub ? al - 0x60 : al + 0x60; this.setF(Flag.CF, true); } else this.setF(Flag.CF, false);
                this.set8(0, al); this.szp(al, false); return;
            }
            case 0x37: case 0x3f: { // AAA / AAS
                if ((r[R.AX] & 0x0f) > 9 || this.getF(Flag.AF)) {
                    if (op === 0x37) r[R.AX] = (r[R.AX] + 0x106);
                    else r[R.AX] = (r[R.AX] - 0x106);
                    this.setF(Flag.AF, true); this.setF(Flag.CF, true);
                } else { this.setF(Flag.AF, false); this.setF(Flag.CF, false); }
                r[R.AX] &= 0xff0f; return;
            }
        }
        if (op >= 0x40 && op <= 0x4f) { const i = op & 7; const cf = this.flags & Flag.CF; r[i] = this.inc(r[i], true, op < 0x48 ? 1 : -1); this.flags = (this.flags & ~Flag.CF) | cf; return; }
        if (op >= 0x50 && op <= 0x57) { const i = op & 7; this.push(i === R.SP ? r[R.SP] - 2 : r[i]); this.cycles += 7; return; }
        if (op >= 0x58 && op <= 0x5f) { r[op & 7] = this.pop(); this.cycles += 4; return; }
        if (op >= 0x70 && op <= 0x7f) { const d = this.fetchSB(); if (this.cond(op & 0xf)) { this.ip = (this.ip + d) & 0xffff; this.cycles += 12; } return; }
        if (op >= 0x91 && op <= 0x97) { const t = r[R.AX]; r[R.AX] = r[op & 7]; r[op & 7] = t; return; }
        if (op >= 0xb0 && op <= 0xb7) { this.set8(op & 7, this.fetchB()); return; }
        if (op >= 0xb8 && op <= 0xbf) { r[op & 7] = this.fetchW(); return; }
        if (op >= 0xd8 && op <= 0xdf) { this.modrm(); return; } // FPU escape: ignored

        switch (op) {
            case 0x60: { const sp = r[R.SP]; for (let i = 0; i < 8; i++) this.push(i === R.SP ? sp : r[i]); return; }
            case 0x61: { for (let i = 7; i >= 0; i--) { const v = this.pop(); if (i !== R.SP) r[i] = v; } return; }
            case 0x68: this.push(this.fetchW()); return;
            case 0x6a: this.push(this.fetchSB() & 0xffff); return;
            case 0x69: case 0x6b: {
                this.modrm();
                const a = (this.getRM16() << 16) >> 16;
                const b = op === 0x69 ? (this.fetchW() << 16) >> 16 : this.fetchSB();
                const p = a * b;
                r[this.reg] = p;
                const ovf = p !== ((p << 16) >> 16);
                this.setF(Flag.CF, ovf); this.setF(Flag.OF, ovf);
                return;
            }
            case 0x80: case 0x81: case 0x82: case 0x83: {
                const w = op & 1;
                this.modrm();
                const a = w ? this.getRM16() : this.getRM8();
                const b = op === 0x81 ? this.fetchW() : op === 0x83 ? this.fetchSB() & 0xffff : this.fetchB();
                const res = this.alu(this.reg, a, b, w === 1);
                if (this.reg !== 7) { if (w) this.setRM16(res); else this.setRM8(res); }
                return;
            }
            case 0x84: this.modrm(); this.alu(4, this.getRM8(), this.get8(this.reg), false); return;
            case 0x85: this.modrm(); this.alu(4, this.getRM16(), r[this.reg], true); return;
            case 0x86: { this.modrm(); const t = this.getRM8(); this.setRM8(this.get8(this.reg)); this.set8(this.reg, t); return; }
            case 0x87: { this.modrm(); const t = this.getRM16(); this.setRM16(r[this.reg]); r[this.reg] = t; return; }
            case 0x88: this.modrm(); this.setRM8(this.get8(this.reg)); return;
            case 0x89: this.modrm(); this.setRM16(r[this.reg]); return;
            case 0x8a: this.modrm(); this.set8(this.reg, this.getRM8()); return;
            case 0x8b: this.modrm(); r[this.reg] = this.getRM16(); return;
            case 0x8c: this.modrm(); this.setRM16(s[this.reg & 3]); return;
            case 0x8d: this.modrm(); r[this.reg] = this.ea; return;
            case 0x8e: this.modrm(); s[this.reg & 3] = this.getRM16(); return;
            case 0x8f: this.modrm(); this.setRM16(this.pop()); return;
            case 0x90: return;
            case 0x98: r[R.AX] = ((r[R.AX] << 24) >> 24) & 0xffff; return;
            case 0x99: r[R.DX] = (r[R.AX] & 0x8000) ? 0xffff : 0; return;
            case 0x9a: { const o = this.fetchW(), sg = this.fetchW(); this.push(s[S.CS]); this.push(this.ip); s[S.CS] = sg; this.ip = o; this.cycles += 28; return; }
            case 0x9b: return;
            case 0x9c: this.push(this.flags); return;
            case 0x9d: this.flags = (this.pop() & 0x0fd5) | 0xf002; return;
            case 0x9e: this.flags = (this.flags & 0xff00) | ((r[R.AX] >> 8) & 0xd5) | 2; return;
            case 0x9f: this.set8(4, this.flags & 0xff); return;
            case 0xa0: { const o = this.fetchW(); this.set8(0, this.rb(this.dseg(), o)); return; }
            case 0xa1: { const o = this.fetchW(); r[R.AX] = this.rw(this.dseg(), o); return; }
            case 0xa2: { const o = this.fetchW(); this.wb(this.dseg(), o, r[R.AX] & 0xff); return; }
            case 0xa3: { const o = this.fetchW(); this.ww(this.dseg(), o, r[R.AX]); return; }
            case 0xa4: case 0xa5: case 0xa6: case 0xa7: case 0xaa: case 0xab: case 0xac: case 0xad: case 0xae: case 0xaf:
                this.string(op); return;
            case 0xa8: this.alu(4, r[R.AX] & 0xff, this.fetchB(), false); return;
            case 0xa9: this.alu(4, r[R.AX], this.fetchW(), true); return;
            case 0xc0: case 0xc1: case 0xd0: case 0xd1: case 0xd2: case 0xd3: {
                const w = (op & 1) === 1;
                this.modrm();
                const cnt = op <= 0xc1 ? this.fetchB() : op <= 0xd1 ? 1 : r[R.CX] & 0xff;
                const v = w ? this.getRM16() : this.getRM8();
                const res = this.shift(this.reg, v, cnt, w);
                if (w) this.setRM16(res); else this.setRM8(res);
                return;
            }
            case 0xc2: { const n = this.fetchW(); this.ip = this.pop(); r[R.SP] += n; this.cycles += 20; return; }
            case 0xc3: this.ip = this.pop(); this.cycles += 16; return;
            case 0xc4: case 0xc5: {
                this.modrm();
                r[this.reg] = this.rw(this.eaSeg, this.ea);
                s[op === 0xc4 ? S.ES : S.DS] = this.rw(this.eaSeg, this.ea + 2);
                return;
            }
            case 0xc6: this.modrm(); this.setRM8(this.fetchB()); return;
            case 0xc7: this.modrm(); this.setRM16(this.fetchW()); return;
            case 0xc8: { // ENTER
                const size = this.fetchW(), level = this.fetchB() & 31;
                this.push(r[R.BP]);
                const fp = r[R.SP];
                for (let i = 1; i < level; i++) { r[R.BP] -= 2; this.push(this.rw(s[S.SS], r[R.BP])); }
                if (level > 0) this.push(fp);
                r[R.BP] = fp; r[R.SP] -= size;
                return;
            }
            case 0xc9: r[R.SP] = r[R.BP]; r[R.BP] = this.pop(); return;
            case 0xca: { const n = this.fetchW(); this.ip = this.pop(); s[S.CS] = this.pop(); r[R.SP] += n; this.cycles += 25; return; }
            case 0xcb: this.ip = this.pop(); s[S.CS] = this.pop(); this.cycles += 26; return;
            case 0xcc: this.interrupt(3); return;
            case 0xcd: this.interrupt(this.fetchB()); return;
            case 0xce: if (this.getF(Flag.OF)) this.interrupt(4); return;
            case 0xcf: this.ip = this.pop(); s[S.CS] = this.pop(); this.flags = (this.pop() & 0x0fd5) | 0xf002; this.cycles += 28; return;
            case 0xd4: { const b = this.fetchB(); const al = r[R.AX] & 0xff; if (b === 0) { this.interrupt(0); return; } r[R.AX] = (Math.floor(al / b) << 8) | (al % b); this.szp(r[R.AX], false); this.cycles += 80; return; }
            case 0xd5: { const b = this.fetchB(); const v = ((r[R.AX] & 0xff) + (r[R.AX] >> 8) * b) & 0xff; r[R.AX] = v; this.szp(v, false); return; }
            case 0xd6: this.set8(0, this.getF(Flag.CF) ? 0xff : 0); return;
            case 0xd7: this.set8(0, this.rb(this.dseg(), (r[R.BX] + (r[R.AX] & 0xff)) & 0xffff)); return;
            case 0xe0: case 0xe1: case 0xe2: case 0xe3: {
                const d = this.fetchSB();
                let jump: boolean;
                if (op === 0xe3) jump = r[R.CX] === 0;
                else {
                    r[R.CX]--;
                    jump = r[R.CX] !== 0;
                    if (op === 0xe0) jump &&= !this.getF(Flag.ZF);
                    if (op === 0xe1) jump &&= this.getF(Flag.ZF);
                }
                if (jump) { this.ip = (this.ip + d) & 0xffff; this.cycles += 13; }
                return;
            }
            case 0xe4: this.set8(0, this.host.portIn(this.fetchB(), false)); this.cycles += 6; return;
            case 0xe5: r[R.AX] = this.host.portIn(this.fetchB(), true); this.cycles += 6; return;
            case 0xe6: this.host.portOut(this.fetchB(), r[R.AX] & 0xff, false); this.cycles += 6; return;
            case 0xe7: this.host.portOut(this.fetchB(), r[R.AX], true); this.cycles += 6; return;
            case 0xe8: { const d = this.fetchW(); this.push(this.ip); this.ip = (this.ip + d) & 0xffff; this.cycles += 19; return; }
            case 0xe9: { const d = this.fetchW(); this.ip = (this.ip + d) & 0xffff; this.cycles += 15; return; }
            case 0xea: { const o = this.fetchW(), sg = this.fetchW(); this.ip = o; s[S.CS] = sg; this.cycles += 15; return; }
            case 0xeb: { const d = this.fetchSB(); this.ip = (this.ip + d) & 0xffff; this.cycles += 15; return; }
            case 0xec: this.set8(0, this.host.portIn(r[R.DX], false)); this.cycles += 4; return;
            case 0xed: r[R.AX] = this.host.portIn(r[R.DX], true); this.cycles += 4; return;
            case 0xee: this.host.portOut(r[R.DX], r[R.AX] & 0xff, false); this.cycles += 4; return;
            case 0xef: this.host.portOut(r[R.DX], r[R.AX], true); this.cycles += 4; return;
            case 0xf4: this.halted = true; return;
            case 0xf5: this.flags ^= Flag.CF; return;
            case 0xf6: case 0xf7: {
                const w = op === 0xf7;
                this.modrm();
                switch (this.reg) {
                    case 0: case 1: this.alu(4, w ? this.getRM16() : this.getRM8(), w ? this.fetchW() : this.fetchB(), w); return;
                    case 2: if (w) this.setRM16(~this.getRM16()); else this.setRM8(~this.getRM8()); return;
                    case 3: {
                        const v = w ? this.getRM16() : this.getRM8();
                        const res = this.alu(5, 0, v, w);
                        this.setF(Flag.CF, v !== 0);
                        if (w) this.setRM16(res); else this.setRM8(res);
                        return;
                    }
                    case 4: case 5: {
                        this.cycles += w ? 120 : 70;
                        if (w) {
                            const a = this.reg === 5 ? (r[R.AX] << 16) >> 16 : r[R.AX];
                            const b = this.reg === 5 ? (this.getRM16() << 16) >> 16 : this.getRM16();
                            const p = a * b;
                            r[R.AX] = p & 0xffff;
                            r[R.DX] = Math.floor(p / 0x10000) & 0xffff;
                            const ovf = this.reg === 5 ? p !== ((p << 16) >> 16) : r[R.DX] !== 0;
                            this.setF(Flag.CF, ovf); this.setF(Flag.OF, ovf);
                        } else {
                            const a = this.reg === 5 ? ((r[R.AX] & 0xff) << 24) >> 24 : r[R.AX] & 0xff;
                            const b = this.reg === 5 ? (this.getRM8() << 24) >> 24 : this.getRM8();
                            const p = a * b;
                            r[R.AX] = p & 0xffff;
                            const ovf = this.reg === 5 ? p !== ((p << 24) >> 24) : (p & 0xff00) !== 0;
                            this.setF(Flag.CF, ovf); this.setF(Flag.OF, ovf);
                        }
                        return;
                    }
                    case 6: this.divide(w, false); return;
                    case 7: this.divide(w, true); return;
                }
                return;
            }
            case 0xf8: this.flags &= ~Flag.CF; return;
            case 0xf9: this.flags |= Flag.CF; return;
            case 0xfa: this.flags &= ~Flag.IF; return;
            case 0xfb: this.flags |= Flag.IF; return;
            case 0xfc: this.flags &= ~Flag.DF; return;
            case 0xfd: this.flags |= Flag.DF; return;
            case 0xfe: {
                this.modrm();
                const cf = this.flags & Flag.CF;
                if (this.reg < 2) this.setRM8(this.inc(this.getRM8(), false, this.reg === 0 ? 1 : -1));
                this.flags = (this.flags & ~Flag.CF) | cf;
                return;
            }
            case 0xff: {
                this.modrm();
                switch (this.reg) {
                    case 0: case 1: { const cf = this.flags & Flag.CF; this.setRM16(this.inc(this.getRM16(), true, this.reg === 0 ? 1 : -1)); this.flags = (this.flags & ~Flag.CF) | cf; return; }
                    case 2: { const t = this.getRM16(); this.push(this.ip); this.ip = t; this.cycles += 21; return; }
                    case 3: { const o = this.rw(this.eaSeg, this.ea), sg = this.rw(this.eaSeg, this.ea + 2); this.push(s[S.CS]); this.push(this.ip); s[S.CS] = sg; this.ip = o; this.cycles += 37; return; }
                    case 4: this.ip = this.getRM16(); this.cycles += 11; return;
                    case 5: this.ip = this.rw(this.eaSeg, this.ea); s[S.CS] = this.rw(this.eaSeg, this.ea + 2); this.cycles += 24; return;
                    case 6: this.push(this.getRM16()); return;
                }
                return;
            }
        }
        throw new Error(`cpu8086: unsupported opcode ${op.toString(16)} at ${s[S.CS].toString(16)}:${startIp.toString(16)}`);
    }

    private dseg() { return this.s[this.seg >= 0 ? this.seg : S.DS]; }

    private string(op: number) {
        const r = this.r, s = this.s;
        const w = (op & 1) === 1;
        const d = (this.flags & Flag.DF) ? -(w ? 2 : 1) : (w ? 2 : 1);
        const src = this.dseg();
        const once = () => {
            switch (op & 0xfe) {
                case 0xa4:
                    if (w) this.ww(s[S.ES], r[R.DI], this.rw(src, r[R.SI])); else this.wb(s[S.ES], r[R.DI], this.rb(src, r[R.SI]));
                    r[R.SI] += d; r[R.DI] += d; this.cycles += 17; break;
                case 0xa6: {
                    const a = w ? this.rw(src, r[R.SI]) : this.rb(src, r[R.SI]);
                    const b = w ? this.rw(s[S.ES], r[R.DI]) : this.rb(s[S.ES], r[R.DI]);
                    this.alu(7, a, b, w); r[R.SI] += d; r[R.DI] += d; this.cycles += 22; break;
                }
                case 0xaa:
                    if (w) this.ww(s[S.ES], r[R.DI], r[R.AX]); else this.wb(s[S.ES], r[R.DI], r[R.AX] & 0xff);
                    r[R.DI] += d; this.cycles += 10; break;
                case 0xac:
                    if (w) r[R.AX] = this.rw(src, r[R.SI]); else this.set8(0, this.rb(src, r[R.SI]));
                    r[R.SI] += d; this.cycles += 12; break;
                case 0xae: {
                    const b = w ? this.rw(s[S.ES], r[R.DI]) : this.rb(s[S.ES], r[R.DI]);
                    this.alu(7, w ? r[R.AX] : r[R.AX] & 0xff, b, w); r[R.DI] += d; this.cycles += 15; break;
                }
            }
        };
        if (!this.rep) { once(); return; }
        const cmp = (op & 0xfe) === 0xa6 || (op & 0xfe) === 0xae;
        while (r[R.CX] !== 0) {
            once();
            r[R.CX]--;
            if (cmp && (this.rep === 0xf3) !== this.getF(Flag.ZF)) break;
        }
    }
}
