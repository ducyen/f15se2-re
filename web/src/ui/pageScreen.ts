/**
 * Shows MGRAPHIC page 0 on a 2D canvas: the START and END screens, which are
 * plain 320x200 pictures with a 256-colour palette. While START shows its
 * 640x350 EGA title, that picture is shown instead.
 */
import { gfx, H, W } from '../c/gfx';
import { gamepad } from '../input/gamepad';
import { egaRegRgb, type HiresPicture } from '../start/stext';

export class PageScreen {
    private readonly ctx: CanvasRenderingContext2D;
    private image: ImageData;
    private raf = 0;

    constructor(
        readonly canvas: HTMLCanvasElement,
        private readonly palette: () => Uint8Array,
        private readonly hires: () => HiresPicture | null = () => null
    ) {
        canvas.width = W;
        canvas.height = H;
        this.ctx = canvas.getContext('2d')!;
        this.image = this.ctx.createImageData(W, H);
    }

    show() {
        this.canvas.hidden = false;
        const frame = () => {
            gamepad.pollMenu();
            this.draw();
            this.raf = requestAnimationFrame(frame);
        };
        this.raf = requestAnimationFrame(frame);
    }

    hide() {
        cancelAnimationFrame(this.raf);
        this.canvas.hidden = true;
    }

    private resize(w: number, h: number) {
        if (this.canvas.width === w && this.canvas.height === h) return;
        this.canvas.width = w;
        this.canvas.height = h;
        this.image = this.ctx.createImageData(w, h);
    }

    draw() {
        const pic = this.hires();
        if (pic) {
            this.resize(pic.width, pic.height);
            const rgb = Array.from({ length: 16 }, (_, i) => egaRegRgb(pic.regs[i] ?? 0));
            const out = this.image.data;
            for (let i = 0; i < pic.pixels.length; i++) {
                const c = rgb[pic.pixels[i] & 15];
                out[i * 4] = c[0];
                out[i * 4 + 1] = c[1];
                out[i * 4 + 2] = c[2];
                out[i * 4 + 3] = 255;
            }
            this.ctx.putImageData(this.image, 0, 0);
            return;
        }
        this.resize(W, H);
        const src = gfx.pages[0], pal = this.palette(), out = this.image.data;
        for (let i = 0; i < W * H; i++) {
            const c = src[i] * 4;
            out[i * 4] = pal[c];
            out[i * 4 + 1] = pal[c + 1];
            out[i * 4 + 2] = pal[c + 2];
            out[i * 4 + 3] = 255;
        }
        this.ctx.putImageData(this.image, 0, 0);
    }
}
