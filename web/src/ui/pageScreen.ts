/**
 * Shows MGRAPHIC page 0 on a 2D canvas: the START and END screens, which are
 * plain 320x200 pictures with a 256-colour palette.
 */
import { gfx, H, W } from '../c/gfx';
import { gamepad } from '../input/gamepad';

export class PageScreen {
    private readonly ctx: CanvasRenderingContext2D;
    private readonly image: ImageData;
    private raf = 0;

    constructor(readonly canvas: HTMLCanvasElement, private readonly palette: () => Uint8Array) {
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

    draw() {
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
