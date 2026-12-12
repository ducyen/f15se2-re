/**
 * The hi-res 3D view of F-117A (not in the original): draws the scenes the 3D
 * engine recorded (glscene.ts) with three.js into a palette-index target k times
 * the page's size, in the engine's own drawing order (no depth buffer), then shows
 * page 0 through the DAC with the target in the pixels the page marks LAYER_3D.
 *
 * The target holds palette indices (R16UI, 0xffff = nothing drawn), so the fill
 * modes come out as VGAME's span fill does them: solid, the two-colour checkerboard,
 * every other pixel (screen door), and AND / OR with the pixel below (that pixel is
 * read from a copy of the target made just before such a primitive). Fades and DAC
 * changes apply to the 3D as to the page.
 */
import * as THREE from 'three';
import { gfx, H, W } from '../../c/gfx';
import { glScenes, VERTEX_FLOATS, type GlScene } from '../glscene';

const NONE = 0xffff;

const DRAW_VERTEX = /* glsl */ `
precision highp float;
precision highp int;
in vec3 position;
in vec3 aOther;
in vec3 aInfo; // kind, colour word, side
in float aFogScale; // camera Z to fog distance, -1 for no fog
uniform vec2 uCenter;
uniform vec2 uSize;     // viewport, page pixels
uniform float uScale;   // target pixels per page pixel
uniform float uLineWidth;
flat out uint vWord;
out float vDist;

// camera space -> clip: x = cx + 256 X / Z, y = cy + 256 Y / Z (viewport pixels, y down)
vec4 camClip(vec3 p) {
    float sx = uCenter.x * p.z + 256.0 * p.x;
    float sy = uCenter.y * p.z + 256.0 * p.y;
    return vec4(2.0 * sx / uSize.x - p.z, p.z - 2.0 * sy / uSize.y, 0.0, p.z);
}

void main() {
    int kind = int(aInfo.x + 0.5);
    vWord = uint(aInfo.y + 0.5);
    vDist = aFogScale < 0.0 ? -1.0 : position.z * aFogScale;
    if (kind == 0) {
        gl_Position = camClip(position);
    } else if (kind == 2) {
        gl_Position = vec4(2.0 * position.x / uSize.x - 1.0, 1.0 - 2.0 * position.y / uSize.y, 0.0, 1.0);
    } else {
        vec4 a = camClip(position), b = camClip(aOther);
        vec2 na = a.xy / a.w, nb = b.xy / b.w;
        vec2 px = uSize * uScale * 0.5; // NDC to target pixels
        vec2 d = (nb - na) * px;
        vec2 dir = length(d) > 1e-4 ? normalize(d) : vec2(1.0, 0.0);
        vec2 nrm = vec2(-dir.y, dir.x);
        vec2 off = (nrm * aInfo.z - dir) * 0.5 * uLineWidth / px;
        gl_Position = vec4((na + off) * a.w, 0.0, a.w);
    }
}`;

const DRAW_FRAGMENT = /* glsl */ `
precision highp float;
precision highp int;
precision highp usampler2D;
flat in uint vWord;
in float vDist;
uniform vec2 uFogRange; // log2 distance: no fog .. full fog
uniform usampler2D uDst;
uniform float uFogSteps;
uniform float uDither;  // target pixels per checkerboard cell
uniform float uTargetH;
layout(location = 0) out highp uint outIndex;

void main() {
    uint lo = vWord & 255u, hi = (vWord >> 8) & 255u;
    int px = int(floor(gl_FragCoord.x / uDither)), py = int(floor((uTargetH - gl_FragCoord.y) / uDither));
    bool odd = ((px ^ py) & 1) == 1;
    uint c;
    if (hi == 255u) c = lo;
    else if (hi == 254u) c = texelFetch(uDst, ivec2(gl_FragCoord.xy), 0).r & lo & 255u;
    else if (hi == 253u) c = (texelFetch(uDst, ivec2(gl_FragCoord.xy), 0).r & 255u) | lo;
    else if (hi == 252u) { if (!odd) discard; c = lo; }
    else if (hi == 251u) discard;
    else c = odd ? hi : lo;
    // the fog step in the high byte; between steps every other pixel takes the next one
    uint fog = 0u;
    if (uFogSteps > 0.0) {
        float v = vDist <= 0.0 ? 0.0 : clamp((log2(vDist) - uFogRange.x) / (uFogRange.y - uFogRange.x), 0.0, 1.0);
        float f = v * uFogSteps;
        bool par = ((int(gl_FragCoord.x) ^ int(gl_FragCoord.y)) & 1) == 1;
        fog = uint(floor(f + (par ? 0.5 : 0.0)));
    }
    outIndex = (c & 255u) | (fog << 8);
}`;

const QUAD_VERTEX = /* glsl */ `
in vec3 position;
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const CLEAR_FRAGMENT = /* glsl */ `
precision highp int;
layout(location = 0) out highp uint outIndex;
void main() { outIndex = ${NONE}u; }`;

const COPY_FRAGMENT = /* glsl */ `
precision highp int;
precision highp usampler2D;
uniform usampler2D uSrc;
layout(location = 0) out highp uint outIndex;
void main() { outIndex = texelFetch(uSrc, ivec2(gl_FragCoord.xy), 0).r; }`;

const COMPOSE_FRAGMENT = /* glsl */ `
precision highp float;
precision highp int;
precision highp usampler2D;
uniform usampler2D uPage;
uniform usampler2D uLayer;
uniform usampler2D uIndex;
uniform sampler2D uPalette;
uniform float uScale;
uniform float uFogSteps;
uniform float uFogMax;
uniform uint uFogColor;
uniform vec3 uEra[16];
uniform int uEraCount;
uniform float uEraSpread;
out vec4 fragColor;

const float BAYER[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);

/** An older adapter's colours: ordered dither (in page pixels) to the nearest of uEra. */
vec3 era(vec3 c, ivec2 p) {
    float b = (BAYER[(p.y & 3) * 4 + (p.x & 3)] + 0.5) / 16.0 - 0.5;
    c += b * uEraSpread;
    vec3 best = uEra[0];
    float bd = 1e9;
    for (int i = 0; i < 16; i++) {
        if (i >= uEraCount) break;
        vec3 d = (uEra[i] - c) * vec3(2.0, 4.0, 3.0);
        float e = dot(d, uEra[i] - c);
        if (e < bd) { bd = e; best = uEra[i]; }
    }
    return best;
}
void main() {
    ivec2 t = ivec2(gl_FragCoord.xy);
    ivec2 p = ivec2(int(floor(gl_FragCoord.x / uScale)), ${H - 1} - int(floor(gl_FragCoord.y / uScale)));
    uint c = texelFetch(uPage, p, 0).r, fog = 0u;
    if (texelFetch(uLayer, p, 0).r == 0u) {
        uint i = texelFetch(uIndex, t, 0).r;
        if (i != ${NONE}u) { c = i & 255u; fog = i >> 8; }
    }
    vec3 rgb = texelFetch(uPalette, ivec2(int(c), 0), 0).rgb;
    if (fog > 0u) rgb = mix(rgb, texelFetch(uPalette, ivec2(int(uFogColor), 0), 0).rgb, uFogMax * float(fog) / uFogSteps);
    if (uEraCount > 0) rgb = era(rgb, p);
    fragColor = vec4(rgb, 1.0);
}`;

const hex = (s: string) => s.split(' ').map(h => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]);
/** Adapter palettes for the 'era' look. */
export const ERAS: Record<string, number[][]> = {
    ega: hex('000000 0000aa 00aa00 00aaaa aa0000 aa00aa aa5500 aaaaaa 555555 5555ff 55ff55 55ffff ff5555 ff55ff ffff55 ffffff'),
    cga: hex('000000 55ffff ff55ff ffffff'),
    cga0: hex('000000 55ff55 ff5555 ffff55')
};

function indexTarget(w: number, h: number): THREE.WebGLRenderTarget {
    const t = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.UnsignedShortType,
        format: THREE.RedIntegerFormat,
        internalFormat: 'R16UI',
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthBuffer: false,
        generateMipmaps: false
    });
    return t;
}

function byteTexture(data: Uint8Array, w: number, h: number): THREE.DataTexture {
    const t = new THREE.DataTexture(data, w, h, THREE.RedIntegerFormat, THREE.UnsignedByteType);
    t.internalFormat = 'R8UI';
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.flipY = false;
    t.needsUpdate = true;
    return t;
}

export class GlView {
    readonly renderer: THREE.WebGLRenderer;
    private targets: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
    private cur = 0;
    private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
    private readonly scene = new THREE.Scene();
    private readonly quad: THREE.Mesh;
    private readonly drawMesh: THREE.Mesh;
    private readonly drawGeo = new THREE.BufferGeometry();
    private readonly drawMat: THREE.RawShaderMaterial;
    private readonly clearMat: THREE.RawShaderMaterial;
    private readonly copyMat: THREE.RawShaderMaterial;
    private readonly composeMat: THREE.RawShaderMaterial;
    private readonly pageTex: THREE.DataTexture;
    private readonly layerTex: THREE.DataTexture;
    private readonly palette = new Uint8Array(256 * 4);
    private readonly paletteTex: THREE.DataTexture;
    /** Checkerboard cell in target pixels: 1 (fine) or the scale (the original's pixels). */
    dither = 1;
    /** Stepped fog (not in the original): steps (0 = off) between log2 distances near .. far (sort-key units), towards the horizon's sky colour. */
    fog = { steps: 0, near: 6, far: 11.5 };
    /** Colours of an older adapter (not in the original): the screen dithered to these (RGB 0-255). */
    era: number[][] | null = null;

    constructor(readonly canvas: HTMLCanvasElement, readonly scale: number) {
        canvas.width = W * scale;
        canvas.height = H * scale;
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
        this.renderer.setPixelRatio(1);
        this.renderer.autoClear = false;
        this.targets = [indexTarget(W * scale, H * scale), indexTarget(W * scale, H * scale)];
        this.pageTex = byteTexture(gfx.pages[0], W, H);
        this.layerTex = byteTexture(gfx.layers[0], W, H);
        this.paletteTex = new THREE.DataTexture(this.palette, 256, 1, THREE.RGBAFormat);
        this.paletteTex.magFilter = this.paletteTex.minFilter = THREE.NearestFilter;
        this.paletteTex.colorSpace = THREE.NoColorSpace;
        const raw = (vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
            new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
        this.drawMat = raw(DRAW_VERTEX, DRAW_FRAGMENT, {
            uCenter: { value: new THREE.Vector2() },
            uSize: { value: new THREE.Vector2() },
            uScale: { value: scale },
            uLineWidth: { value: Math.max(1, Math.round(scale / 2)) },
            uDst: { value: this.targets[1].texture },
            uDither: { value: 1 },
            uFogRange: { value: new THREE.Vector2() },
            uFogSteps: { value: 0 },
            uTargetH: { value: H * scale }
        });
        this.clearMat = raw(QUAD_VERTEX, CLEAR_FRAGMENT, {});
        this.copyMat = raw(QUAD_VERTEX, COPY_FRAGMENT, { uSrc: { value: null } });
        this.composeMat = raw(QUAD_VERTEX, COMPOSE_FRAGMENT, {
            uPage: { value: this.pageTex },
            uLayer: { value: this.layerTex },
            uIndex: { value: this.targets[0].texture },
            uPalette: { value: this.paletteTex },
            uScale: { value: scale },
            uFogSteps: { value: 0 },
            uFogMax: { value: 0.85 },
            uFogColor: { value: 0x80 },
            uEra: { value: Array.from({ length: 16 }, () => new THREE.Vector3()) },
            uEraCount: { value: 0 },
            uEraSpread: { value: 0 }
        });
        this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.clearMat);
        this.quad.frustumCulled = false;
        this.drawMesh = new THREE.Mesh(this.drawGeo, this.drawMat);
        this.drawMesh.frustumCulled = false;
    }

    dispose() {
        this.targets.forEach(t => t.dispose());
        this.renderer.dispose();
    }

    private pass(mesh: THREE.Mesh, target: THREE.WebGLRenderTarget | null) {
        this.scene.clear();
        this.scene.add(mesh);
        this.renderer.setRenderTarget(target);
        this.renderer.render(this.scene, this.camera);
    }

    private full(t: THREE.WebGLRenderTarget) {
        t.viewport.set(0, 0, t.width, t.height);
        t.scissor.set(0, 0, t.width, t.height);
        t.scissorTest = false;
    }

    /** Draw the recorded scenes of the last frame (glScenes.list) into a cleared target. */
    renderScenes() {
        glScenes.dirty = false;
        this.cur = 0;
        let t = this.targets[0];
        this.full(t);
        this.quad.material = this.clearMat;
        this.pass(this.quad, t);
        for (const s of glScenes.list) this.renderScene(s);
    }

    private renderScene(s: GlScene) {
        if (s.w <= 0 || s.h <= 0 || s.verts.length === 0) return;
        const k = this.scale;
        const data = new Float32Array(s.verts);
        const n = data.length / VERTEX_FLOATS;
        const buf = new THREE.InterleavedBuffer(data, VERTEX_FLOATS);
        this.drawGeo.setAttribute('position', new THREE.InterleavedBufferAttribute(buf, 3, 0));
        this.drawGeo.setAttribute('aOther', new THREE.InterleavedBufferAttribute(buf, 3, 3));
        this.drawGeo.setAttribute('aInfo', new THREE.InterleavedBufferAttribute(buf, 3, 6));
        this.drawGeo.setAttribute('aFogScale', new THREE.InterleavedBufferAttribute(buf, 1, 9));
        const u = this.drawMat.uniforms;
        u.uCenter.value.set(s.cx, s.cy);
        u.uSize.value.set(s.w, s.h);
        u.uDither.value = this.dither;
        u.uFogRange.value.set(this.fog.near, this.fog.far);
        u.uFogSteps.value = this.fog.steps;
        const rect = (t: THREE.WebGLRenderTarget) => {
            t.viewport.set(s.x * k, (H - s.y - s.h) * k, s.w * k, s.h * k);
            t.scissor.copy(t.viewport);
            t.scissorTest = true;
        };
        // runs of ordinary primitives, and each AND / OR primitive over a copy of what is below it
        let at = 0;
        const draw = (from: number, count: number) => {
            if (count <= 0) return;
            const t = this.targets[this.cur];
            // the copy below this primitive (AND / OR); never the target being drawn
            u.uDst.value = this.targets[1 - this.cur].texture;
            rect(t);
            this.drawGeo.setDrawRange(from, count);
            this.pass(this.drawMesh, t);
        };
        for (const [start, count] of s.logic) {
            draw(at, start - at);
            const src = this.targets[this.cur], dst = this.targets[1 - this.cur];
            this.full(dst);
            this.copyMat.uniforms.uSrc.value = src.texture;
            this.quad.material = this.copyMat;
            this.pass(this.quad, dst);
            this.cur = 1 - this.cur;
            draw(start, count);
            at = start + count;
        }
        draw(at, n - at);
    }

    /** The index target's row y (page pixels, from the top), for tests. */
    readRow(y: number): number[] {
        const k = this.scale, out = new Uint32Array(W * k * 4);
        const gl = this.renderer.getContext() as WebGL2RenderingContext;
        this.renderer.setRenderTarget(this.targets[this.cur]);
        gl.readPixels(0, (H - 1 - y) * k, W * k, 1, gl.RGBA_INTEGER, gl.UNSIGNED_INT, out);
        this.renderer.setRenderTarget(null);
        const r: number[] = [];
        for (let x = 0; x < W; x++) r.push(out[x * k * 4]);
        return r;
    }

    /** Page 0 through the DAC (6-bit) with the 3D where the page shows a 3D layer. */
    present(dac: ArrayLike<number>) {
        for (let i = 0; i < 256; i++) {
            this.palette.set([(dac[i * 3] * 255) / 63, (dac[i * 3 + 1] * 255) / 63, (dac[i * 3 + 2] * 255) / 63], i * 4);
            this.palette[i * 4 + 3] = 255;
        }
        const cu = this.composeMat.uniforms;
        cu.uFogSteps.value = this.fog.steps;
        cu.uEraCount.value = this.era?.length ?? 0;
        // the dither covers about the gap between the adapter's colours
        cu.uEraSpread.value = this.era ? (this.era.length > 4 ? 0.25 : 0.6) : 0;
        this.era?.forEach((c, i) => cu.uEra.value[i].set(c[0] / 255, c[1] / 255, c[2] / 255));
        this.paletteTex.needsUpdate = true;
        this.pageTex.image.data = gfx.pages[0];
        this.layerTex.image.data = gfx.layers[0];
        this.pageTex.needsUpdate = true;
        this.layerTex.needsUpdate = true;
        this.composeMat.uniforms.uIndex.value = this.targets[this.cur].texture;
        this.quad.material = this.composeMat;
        this.renderer.setViewport(0, 0, W * this.scale, H * this.scale);
        this.pass(this.quad, null);
    }
}
