import * as THREE from 'three';

/**
 * Palette texture: 256 x 2. Row 0 = RGB palette, row 1 (red channel) = colorLut
 * (display-list colour byte -> palette index 0..15).
 */
export class PaletteTexture {
    readonly data = new Uint8Array(256 * 2 * 4);
    readonly texture: THREE.DataTexture;

    constructor() {
        this.texture = new THREE.DataTexture(this.data, 256, 2, THREE.RGBAFormat);
        this.texture.magFilter = THREE.NearestFilter;
        this.texture.minFilter = THREE.NearestFilter;
        this.texture.colorSpace = THREE.NoColorSpace;
        this.texture.needsUpdate = true;
    }

    set(palette: Uint8Array, colorLut: ArrayLike<number>) {
        this.data.set(palette.subarray(0, 1024), 0);
        for (let i = 0; i < 256; i++) {
            this.data[1024 + i * 4] = colorLut[i] ?? 0;
            this.data[1024 + i * 4 + 3] = 255;
        }
        this.texture.needsUpdate = true;
    }

    rgb(index: number): THREE.Color {
        const i = (index & 0xff) * 4;
        return new THREE.Color(this.data[i] / 255, this.data[i + 1] / 255, this.data[i + 2] / 255);
    }
}

const SHAPE_VERTEX = /* glsl */ `
precision highp float;
precision highp int;

in vec3 aOther;
in vec4 aInfo;   // kind, colour byte, side/corner, plane bit
in vec2 aMask;   // line visibility mask lo/hi

uniform sampler2D uPalette;
uniform vec2 uResolution;
uniform float uMaskLo;
uniform float uMaskHi;
uniform float uShade;      // 0 or 0x80 + 16 * hazeBand
uniform float uLodScale;   // world units per LOD unit (point-run depth colouring)
uniform float uPixelSnap;
uniform float uNear;
uniform vec2 uDepthRange; // relief: near/far of the depth buffer (0 = no depth)

flat out vec3 vColor;
flat out vec3 vColor2;  // relief: second colour, dithered in by vMix
flat out float vMix;

vec4 clipNear(vec4 v, vec4 o) {
    if (v.z > -uNear && o.z <= -uNear) {
        float t = (-uNear - o.z) / (v.z - o.z);
        return mix(o, v, t);
    }
    return v;
}

int paletteIndex(int colorByte) {
    return int(texelFetch(uPalette, ivec2(colorByte & 255, 1), 0).r * 255.0 + 0.5);
}

void main() {
    int kind = int(aInfo.x + 0.5);
    int colorByte = int(aInfo.y + 0.5);
    uint mlo = uint(uMaskLo);
    uint mhi = uint(uMaskHi);

    vMix = 0.0;
    vColor2 = vec3(0.0);
    bool visible = true;
    if (kind == 0 && aInfo.w >= 0.0) {
        int bit = int(aInfo.w + 0.5);
        uint m = bit < 16 ? mlo : mhi;
        visible = ((m >> uint(bit & 15)) & 1u) != 0u;
    } else if (kind == 1) {
        visible = ((uint(aMask.x) & mlo) | (uint(aMask.y) & mhi)) != 0u;
    }
    if (!visible) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        vColor = vec3(0.0);
        return;
    }

    vec4 view = modelViewMatrix * vec4(position, 1.0);
    int pal;
    if (kind == 3) {
        float depth = -view.z / uLodScale;
        int idx = depth > 5000.0 ? 8 : (depth > 2500.0 ? 7 : 15);
        pal = paletteIndex(idx);
    } else {
        pal = (paletteIndex(colorByte) + int(uShade)) & 255;
    }
    vColor = texelFetch(uPalette, ivec2(pal, 0), 0).rgb;
    if (kind == 0 && uDepthRange.y > 0.0) {
        int pal2 = (paletteIndex(int(aMask.x + 0.5)) + int(uShade)) & 255;
        vColor2 = texelFetch(uPalette, ivec2(pal2, 0), 0).rgb;
        vMix = aMask.y;
    }

    vec2 px = 2.0 / uResolution; // one pixel in NDC
    if (kind == 1) {
        vec4 other = modelViewMatrix * vec4(aOther, 1.0);
        if (view.z > -uNear && other.z > -uNear) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
        }
        vec4 a = clipNear(view, other);
        vec4 b = clipNear(other, view);
        vec4 ca = projectionMatrix * a;
        vec4 cb = projectionMatrix * b;
        vec2 na = ca.xy / ca.w;
        vec2 nb = cb.xy / cb.w;
        vec2 d = (nb - na) * uResolution;
        vec2 dir = length(d) > 1e-4 ? normalize(d) : vec2(1.0, 0.0);
        vec2 nrm = vec2(-dir.y, dir.x);
        vec2 offs = (nrm * aInfo.z * 0.5 - dir * 0.5) * px;
        gl_Position = vec4((na + offs) * ca.w, ca.z, ca.w);
        return;
    }

    vec4 clip = projectionMatrix * view;
    if (kind >= 2) {
        if (view.z > -uNear) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
        }
        int corner = int(aInfo.z + 0.5);
        vec2 c = vec2(corner == 1 || corner == 2 ? 0.5 : -0.5, corner >= 2 ? 0.5 : -0.5);
        vec2 ndc = clip.xy / clip.w;
        ndc = (floor(ndc / px) + 0.5) * px + c * px;
        gl_Position = vec4(ndc * clip.w, clip.z, clip.w);
        return;
    }
    if (uPixelSnap > 0.5 && clip.w > 0.0) {
        vec2 ndc = clip.xy / clip.w;
        ndc = floor(ndc / px + 0.5) * px;
        clip.xy = ndc * clip.w;
    }
    if (uDepthRange.y > 0.0) {
        // depth over this object's own range only (the relief tests depth within itself)
        float n = uDepthRange.x, f = uDepthRange.y;
        clip.z = -(f + n) / (f - n) * view.z - 2.0 * f * n / (f - n);
    }
    gl_Position = clip;
}
`;

const SHAPE_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec2 uResolution;
flat in vec3 vColor;
flat in vec3 vColor2;
flat in float vMix;
out vec4 fragColor;
const float BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
void main() {
    vec3 c = vColor;
    if (vMix > 0.0) {
        // ordered dither on the 320x200 pixel grid
        ivec2 p = ivec2(floor(gl_FragCoord.xy * vec2(320.0, 200.0) / uResolution)) & 3;
        if (vMix * 16.0 > BAYER[p.y * 4 + p.x] + 0.5) c = vColor2;
    }
    fragColor = vec4(c, 1.0);
}
`;

export interface ShapeUniforms {
    uPalette: THREE.IUniform<THREE.Texture>;
    uResolution: THREE.IUniform<THREE.Vector2>;
    uMaskLo: THREE.IUniform<number>;
    uMaskHi: THREE.IUniform<number>;
    uShade: THREE.IUniform<number>;
    uLodScale: THREE.IUniform<number>;
    uPixelSnap: THREE.IUniform<number>;
    uNear: THREE.IUniform<number>;
    uDepthRange: THREE.IUniform<THREE.Vector2>;
    [k: string]: THREE.IUniform<unknown>;
}

export function createShapeMaterial(palette: PaletteTexture, resolution: THREE.Vector2, near: number, depth = false): THREE.ShaderMaterial {
    const uniforms: ShapeUniforms = {
        uPalette: { value: palette.texture },
        uResolution: { value: resolution },
        uMaskLo: { value: 0xffff },
        uMaskHi: { value: 0xffff },
        uShade: { value: 0 },
        uLodScale: { value: 1 },
        uPixelSnap: { value: 1 },
        uNear: { value: near },
        uDepthRange: { value: new THREE.Vector2(0, 0) }
    };
    return new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: SHAPE_VERTEX,
        fragmentShader: SHAPE_FRAGMENT,
        uniforms,
        depthTest: depth,
        depthWrite: depth,
        side: THREE.DoubleSide
    });
}

/**
 * Sky and ground background (egsphere.c drawProjectionSphere / drawFlatHorizon).
 * Detail 3 draws 16 sky bands (palette 0x60+k) at fixed pixel offsets above the
 * horizon and 16 ground bands (0x70+k) whose spacing depends on altitude; lower
 * detail levels draw a flat two-colour horizon.
 */
const SKY_VERTEX = /* glsl */ `
out vec2 vNdc;
void main() {
    vNdc = position.xy;
    gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const SKY_FRAGMENT = /* glsl */ `
precision highp float;
precision highp int;
in vec2 vNdc;
out vec4 fragColor;
uniform sampler2D uPalette;
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform float uAltitude;   // viewer altitude (compressed units)
uniform float uBanded;     // 1 = detail 3 bands
uniform float uSkyIndex;
uniform float uGroundIndex;
uniform vec2 uResolution;

const float RING[16] = float[16](0.0, 2.0, 3.0, 4.0, 6.0, 8.0, 11.0, 15.0, 20.0, 27.0, 36.0, 48.0, 64.0, 87.0, 119.0, 164.0);

vec3 pal(int i) { return texelFetch(uPalette, ivec2(i & 255, 0), 0).rgb; }

void main() {
    vec2 ndc = (floor((vNdc * 0.5 + 0.5) * uResolution) + 0.5) / uResolution * 2.0 - 1.0;
    vec4 v = uInvProj * vec4(ndc, 1.0, 1.0);
    vec3 p = v.xyz / v.w;
    vec3 r = p / -p.z;                         // view ray on the image plane z = -1
    // World up in camera space. The horizon is the straight line u.r = 0 on the
    // image plane; like the original, the bands are parallel to it, at a distance
    // measured across the screen (not by elevation angle, which bends them).
    vec3 u = vec3(uCamWorld[0].y, uCamWorld[1].y, uCamWorld[2].y);
    float dist = dot(u, r) / max(length(u.xy), 1e-6);
    float off = dist * 256.0;                  // pixel offset from the horizon (320x200 scale)
    int idx;
    if (uBanded < 0.5) {
        idx = off >= 0.0 ? int(uSkyIndex) : int(uGroundIndex);
    } else if (off >= 0.0) {
        int k = 0;
        for (int i = 1; i < 16; i++) if (off >= RING[i]) k = i;
        idx = 0x60 + k;
    } else {
        float depr = -off;
        float r0 = floor(uAltitude / 512.0);
        int k = 0;
        for (int i = 1; i < 16; i++) {
            float ri = floor(uAltitude / float((16 - i) * 32)) - r0;
            if (depr >= ri) k = i;
        }
        idx = 0x70 + k;
    }
    fragColor = vec4(pal(idx), 1.0);
}
`;

export function createSkyMaterial(palette: PaletteTexture, resolution: THREE.Vector2): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        uniforms: {
            uPalette: { value: palette.texture },
            uInvProj: { value: new THREE.Matrix4() },
            uCamWorld: { value: new THREE.Matrix4() },
            uAltitude: { value: 0 },
            uBanded: { value: 1 },
            uSkyIndex: { value: 3 },
            uGroundIndex: { value: 2 },
            uResolution: { value: resolution }
        },
        depthTest: false,
        depthWrite: false
    });
}
