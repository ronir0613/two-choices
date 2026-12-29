import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneRig } from 'three/examples/jsm/utils/SkeletonUtils.js';
export const INK = '#14171f';
const c = (h: string) => new T.Color(h);
/** Inks for one person. Each material gets two or three flat colours; everything darker is black. */
export type Inks = { back: string; disc: string; skin: [string, string, string]; a: [string, string]; b: [string, string]; hair: [string, string]; fit?: Fit };
/** What they came in. Measured in centimetres on the standing scan: elbows are 37 out from the middle and 127 up, knees 10 out and 55 up. */
export type Fit = { legs: [string, string]; shoes: [string, string]; /** how far along the arm the sleeve stops */ sleeve?: number; /** weave of the outer cloth, then of the shirt: 1 pinstripe, 2 knitted, 3 checked, 4 a band across the chest */ weave?: [number, number]; alt?: string; /** 0 pressed this morning, 1 slept in */ wear?: number; /** sewn-on squares: across, up, half width, half height */ patches?: [number, number, number, number][]; patch?: string; /** worn through to the skin */ holes?: [number, number, number, number][]; gear?: Gear[]; gearInk?: [string, string] };
export type Gear = 'hood' | 'scarf' | 'badge' | 'gold' | 'cups' | 'square' | 'cap' | 'tie' | 'sash' | 'pillbox';
/** The room is dark. Eight lamps: one over each of the seven, the last over you. x, z, how bright, how wide on the floor; and the colour of the light */
export const LAMPS = { value: Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, .78)) }, TINTS = { value: Array.from({ length: 8 }, () => new T.Vector3(1, 1, 1)) }, HIGH = 5.2;
const BEAM = /* glsl */`uniform float sat; vec3 wash(vec3 c) { return mix(vec3(c.r * .3 + c.g * .59 + c.b * .11), c, sat); }
  uniform vec4 lamps[8]; uniform vec3 tints[8]; uniform float frz;
  vec4 beam(vec3 w) { vec4 o = vec4(1., 1., 1., 0.); for (int i = 0; i < 8; i++) { float r = lamps[i].w * max(.02, 1. - w.y / ${HIGH.toFixed(1)}), k = (1. - smoothstep(r - .035, r, distance(w.xz, lamps[i].xy))) * lamps[i].z; if (k > o.a) o = vec4(tints[i], k); } return frz > .5 ? vec4(1.) : o; }
`;
const lampLit = (s: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }) => { Object.assign(s.uniforms, { lamps: LAMPS, tints: TINTS, frz: ROOM.frz, sat: ROOM.sat }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;\n' + BEAM); };
const PRINT = /* glsl */`
  vec4 bm = beam(vW); float li = dot(reflectedLight.directDiffuse, vec3(.3333)) * 3.14159 * bm.a;
  vec3 pl = texture2D(plate, vMapUv).rgb; float isHair = step(abs(pl.g - .5), .2) * step(abs(pl.b - .5), .2);
  vec3 q = vBind * 100. - face; float beardy = beard * step(pl.g, .3) * step(pl.b, .3) * step(q.y, -3.9 - .12 * abs(q.x) + 1.2 * smoothstep(4.5, 6.6, abs(q.x))) * step(-15., q.y) * step(-1.5, q.z) * (1. - step(length(vec2(q.x / 2.7, (q.y + 7.1) / .85)), 1.)); isHair = max(isHair * (1. - bald * step(-3., q.y)), beardy);
  float ca = step(.72, pl.g), cb = step(.72, pl.b); float skin = 1. - max(max(ca, cb), isHair);
  float t = li * (.32 + pl.r * 1.15);
  #define CUT(e) smoothstep(e - fw, e + fw, t)
  float fw = max(fwidth(t) * .7, .004);
  vec3 o = ink;
  vec3 s = mix(mix(mix(ink, sk0, CUT(.10)), sk1, CUT(.30)), sk2, CUT(.66));
  vec3 A = mix(mix(ink, a0, CUT(.13)), a1, CUT(.56)), B = mix(mix(ink, b0, CUT(.13)), b1, CUT(.56)), H = mix(mix(ink, h0, CUT(.26)), h1, CUT(.62));
  // the clothes themselves
  vec3 P = vBind * 100.; float ax = abs(P.x), cloth = max(ca, cb), leg = step(ax, 24.) * step(P.y, 96.), shoe = step(P.y, 9.5), arm = step(24., ax);
  float wv = mix(fit.z, fit.y, ca), pt = 0.;
  if (leg < .5 || wv < 1.5) { if (wv > .5 && wv < 1.5) pt = 1. - smoothstep(.05, .05 + fwidth(P.x / 2.6) * 1.2, abs(fract(P.x / 2.6) - .5)); else if (wv > 1.5 && wv < 2.5) { float z = P.y / 2.3 + abs(fract(P.x / 2.6) - .5) * 1.1; pt = .75 * (1. - smoothstep(.16, .16 + fwidth(z), abs(fract(z) - .5))); } else if (wv > 2.5 && wv < 3.5) pt = max(step(.62, fract(P.x / 7.)), step(.62, fract(P.y / 7.))) * .8; else if (wv > 3.5) pt = step(122., P.y) * step(P.y, 131.) * step(ax, 23.); }
  float al = CUT(.2); vec3 al3 = mix(alt * .45, alt, CUT(.42)); A = mix(A, al3 * al, pt * ca); B = mix(B, al3 * al, pt * cb);
  vec3 L = mix(mix(ink, l0, CUT(.10)), l1, CUT(.46)), S = mix(mix(ink, s0, CUT(.10)), s1, CUT(.5)); if (wv > .5 && wv < 1.5) L = mix(L, al3 * al, pt); vec3 F = mix(A * ca + B * cb, L * cloth, leg);
  // old cloth: rubbed pale where it bends, dark where something was spilt
  float bl = blot(P.xy * .11 + P.z * .05), rub = smoothstep(.56, .60, blot(P.xy * .19 + 7.)) * wear * step(.5, cloth); F = mix(F, F * .52, smoothstep(.63, .66, bl) * step(.05, wear) * min(1., wear * 1.3)); F = mix(F, mix(F, vec3(.62, .57, .5) * CUT(.3), .30), rub);
  for (int i = 0; i < 4; i++) { vec4 h = patches[i]; if (h.z < .1 || cloth < .5) continue; vec2 d = abs(P.xy - h.xy) / h.zw; float m = max(d.x, d.y); if (m < 1.) { F = mix(pch * .42, pch, CUT(.4)) * CUT(.12); if (m > .78 && m < .90 && fract((d.x > d.y ? P.y : P.x) * .8) > .45) F = ink; } else if (m < 1.09) F = ink; }
  o = s * skin + F + H * isHair;
  for (int i = 0; i < 2; i++) { vec4 h = holes[i]; if (h.z < .1 || cloth < .5) continue; vec2 d = (P.xy - h.xy) / h.zw; float m = length(d) + .22 * sin(P.x * 2.1 + P.y * .6) ; if (m < 1. && P.z > 0.) o = fract(P.y * .55 + .1 * sin(P.x)) > .72 ? l1 * CUT(.2) : s; else if (m < 1.13 && P.z > 0.) o = l1 * 1.15 * CUT(.2); }
  if (fit.x > 1. && arm * cloth > .5) { if (ax > fit.x) o = s; else if (ax > fit.x - .7) o = ink; else if (ax > fit.x - 4.) o = mix(F, o * .72, .6); }
  o = mix(o, S, shoe); if (ax < 24. && P.y > 9.5 && P.y < 10.3) o = ink;
  outgoingLight = wash(o) * bm.rgb;`;
export function inkMaterial(plate: T.Texture, normal: T.Texture | null, k: Inks, face = new T.Vector3(), beard = 0) {
  const m = new T.MeshLambertMaterial({ map: plate, normalMap: normal, normalScale: new T.Vector2(.9, .9) });
  const u = { plate: { value: plate }, ink: { value: c(INK) }, sk0: { value: c(k.skin[0]) }, sk1: { value: c(k.skin[1]) }, sk2: { value: c(k.skin[2]) }, a0: { value: c(k.a[0]) }, a1: { value: c(k.a[1]) }, b0: { value: c(k.b[0]) }, b1: { value: c(k.b[1]) }, h0: { value: c(k.hair[0]) }, h1: { value: c(k.hair[1]) }, face: { value: face }, beard: { value: beard }, bald: { value: 0 }, ...fitting(k) };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D plate; uniform vec3 ink, sk0, sk1, sk2, a0, a1, b0, b1, h0, h1, face, l0, l1, s0, s1, alt, pch; uniform vec4 fit, patches[4], holes[2]; uniform float beard, bald, wear; varying vec3 vBind;\nfloat hh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float blot(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }').replace('#include <map_fragment>', '').replace('#include <opaque_fragment>', PRINT + '\n#include <opaque_fragment>'); lampLit(s); };
  m.userData.u = u; return m;
}
const fitting = (k: Inks) => { const f = k.fit, four = (l: [number, number, number, number][] | undefined, n: number) => Array.from({ length: n }, (_, i) => new T.Vector4(...(l?.[i] ?? [0, 0, 0, 0]))); return { l0: { value: c(f?.legs[0] ?? k.a[0]) }, l1: { value: c(f?.legs[1] ?? k.a[1]) }, s0: { value: c(f?.shoes[0] ?? '#14171f') }, s1: { value: c(f?.shoes[1] ?? '#3a3438') }, alt: { value: c(f?.alt ?? '#fff') }, pch: { value: c(f?.patch ?? '#888') }, wear: { value: f?.wear ?? 0 }, fit: { value: new T.Vector4(f?.sleeve ?? 0, f?.weave?.[0] ?? 0, f?.weave?.[1] ?? 0, 0) }, patches: { value: four(f?.patches, 4) }, holes: { value: four(f?.holes, 2) } }; };
/** One flat colour in light, another in shadow. For furniture, walls and props. */
export function flat(lit: string, dark = INK, mid?: string, cut = .3) {
  const m = new T.MeshLambertMaterial({ color: '#fff' }), u = { lit: { value: c(lit) }, dark: { value: c(dark) }, mid: { value: c(mid ?? lit) }, cut: { value: cut } };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 lit, dark, mid; uniform float cut;').replace('#include <opaque_fragment>', `vec4 bm = beam(vW); float t = dot(reflectedLight.directDiffuse, vec3(.3333)) * 3.14159 * bm.a; float fw = max(fwidth(t) * .7, .004); outgoingLight = mix(mix(dark, mid, smoothstep(cut * .4 - fw, cut * .4 + fw, t)), lit, smoothstep(cut - fw, cut + fw, t)); outgoingLight = wash(outgoingLight) * mix(vec3(1.), bm.rgb, step(.01, bm.a));\n#include <opaque_fragment>`); lampLit(s); };
  m.userData.u = u; return m;
}
/** the whole room gets darker when a vote is close */
export const ROOM = { dim: { value: 1 }, /** how much colour is left in the world */ sat: { value: 1 }, /** 1 while a picture is frozen: the room turns into printed dots of one colour */ frz: { value: 0 }, dotc: { value: new T.Color() }, basec: { value: new T.Color() }, px: { value: 1 } };
/** painted board: soft light behind each person, dark at the edges, a little grain, no shine */
export function matte(col: string, far = 0, floor = 0) {
  return new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { col: { value: c(col) }, far: { value: far }, fl: { value: floor }, on: { value: 0 }, spl: { value: null }, son: { value: 0 }, sc: { value: V3() }, sd: { value: new T.Vector2(1, 0) }, lamps: LAMPS, tints: TINTS, ...ROOM }, vertexShader: 'varying vec2 u; varying vec3 w; void main() { u = uv; w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }', fragmentShader: `
    ${BEAM} uniform vec3 col, dotc, basec, sc; uniform vec2 sd; uniform sampler2D spl; uniform float far, fl, dim, px, on, son; varying vec2 u; varying vec3 w;
    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      float l; vec2 q = fl > .5 ? w.xz : vec2(u.x * 3.1, w.y);
      vec4 b = beam(w); vec3 k = col, red = vec3(0.); float wet = 0.; if (fl > .5) l = .05 + .95 * b.a * (.8 + .2 * n(w.xz * 3.));
      else if (u.x < -.5) l = .03;
      else { float edge = smoothstep(0., .24, u.x) * smoothstep(0., .24, 1. - u.x), pool = exp(-pow((u.x - .5) * 1.5, 2.) - pow((w.y - 1.75) / 2.5, 2.)); pool = exp(-pow((u.x - .5) * 3.1, 2.) - pow((w.y - 1.3) / 1.0, 2.)); l = mix(.012, .33, pool * on) * mix(1., .55 + .45 * edge, far);
        if (son > .5) { vec2 p = vec2(dot(w.xz - sc.xz, sd), w.y - sc.y) / 2.7 + .5; if (all(greaterThan(p, vec2(0.))) && all(lessThan(p, vec2(1.)))) { vec4 t = texture2D(spl, p); wet = smoothstep(.4, .6, t.a); red = t.rgb / max(t.a, .01); } } }
      l *= .955 + .06 * n(q * 1.7) + .04 * n(q * 9.); l *= dim; k *= mix(vec3(1.), fl > .5 ? b.rgb : vec3(1.), b.a); vec3 o = wash(mix(k * l * vec3(.82, .78, 1.02), k * l, clamp(l, 0., 1.))); o = mix(o, red * clamp(l * 1.7 + .16 * on, 0., .95), wet); gl_FragColor = vec4(o + (h(gl_FragCoord.xy) - .5) * .012 * (.3 + l), 1.);
      if (frz > .5) { vec2 s = gl_FragCoord.xy / px; float cell = 15.; vec2 c = mat2(.7071, -.7071, .7071, .7071) * s / cell, k = fract(c) - .5; float amt = clamp(.62 - s.y / 1500. + .1 * sin(s.x / 260.), .12, .62), r = length(k), aa = fwidth(r); gl_FragColor = vec4(wash(mix(basec, dotc, 1. - smoothstep(amt - aa, amt + aa, r))), 1.); }
      #include <colorspace_fragment>
    }` });
}
export type Act = 'nod' | 'no' | 'shrug' | 'back' | 'near' | 'face' | 'eat' | 'hair' | 'tie' | 'slam' | 'drum' | 'phone' | 'count' | 'slump' | 'beat' | 'flinch' | 'side' | 'point' | 'tip' | 'gasp' | 'cover' | 'grab' | 'offer' | 'press' | 'fold' | 'shake' | 'up' | 'pray' | 'rock' | 'wipe';
const LONG: Partial<Record<Act, number>> = { nod: 1.5, no: 1.8, shrug: 1.9, face: 5.5, eat: 4.5, hair: 3.6, tie: 3, slam: 1.1, drum: 3.4, phone: 5.5, count: 4.4, slump: 5.5, beat: 1.4, flinch: 1.6, side: 4, back: 3.4, near: 4.2, point: 4, tip: 2.6, gasp: 6, cover: 6, grab: 3, offer: 4, press: 1.5, fold: 9, shake: 6, up: 2.6, pray: 7, rock: 7, wipe: 3.4 };
function V3() { return new T.Vector3(); }
const V = () => new T.Vector3(), gl = new GLTFLoader(), tl = new T.TextureLoader();
const load = async (n: string) => { const [g, p, nm] = await Promise.all([gl.loadAsync(`./m/${n}.glb`), tl.loadAsync(`./m/${n}.webp`), tl.loadAsync(`./m/${n}_n.webp`)]); for (const x of [p, nm]) { x.flipY = false; x.colorSpace = T.NoColorSpace; x.anisotropy = 8; } return { g, p, nm }; };
export interface Look { jaw?: number; nose?: number; chin?: number; wide?: number; thin?: number; belly?: number; bald?: boolean; bun?: [string, string]; beard?: boolean; glasses?: string; bob?: [string, string]; long?: [string, string]; beanie?: [string, string] }
/** between the eyes, in the centimetres the scans were made in */
const EYES: Record<string, [number, number, number]> = { carla: [.2, 161.4, 8.7], claudia: [0, 170.7, 10], eric: [-1.4, 172.5, 9.1] };
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function reshape(g: T.BufferGeometry, [ex, ey, ez]: [number, number, number], k: Look) {
  const o = g.clone(), p = o.attributes.position.clone() as T.BufferAttribute; o.setAttribute('position', p);
  for (let i = 0; i < p.count; i++) { let x = p.getX(i) * 100 - ex, y = p.getY(i) * 100 - ey, z = p.getZ(i) * 100; const head = ss(-15, -11, y), low = ss(1, -7, y) * head;
    x *= 1 + ((k.wide ?? 1) - 1) * head + (k.jaw ?? 0) * low; if (y < -8 && y > -13 && z > 3) y -= (k.chin ?? 0) * ss(-8, -10, y) * ss(3, 7, z); if (k.nose && Math.abs(x) < 2.6 && z > ez + 1) { const w = ss(2.6, .6, Math.abs(x)) * ss(-6, -3.6, y) * ss(1.5, -2.5, y); z += k.nose * w; }
    if (y < -16 && y > -95) { const arm = ss(24, 17, Math.abs(x)), t = ss(-16, -34, y) * ss(-95, -72, y) * arm; if (k.belly) { const B = k.belly; x *= 1 + .16 * t * B; z = z > 0 ? z * (1 + .3 * t * B) + 5.5 * B * t * ss(-28, -48, y) : z * (1 + .1 * t * B); } if (k.thin) { x *= 1 - (1 - k.thin) * t; z *= 1 - (1 - k.thin) * t; } }
    p.setXYZ(i, (x + ex) / 100, (y + ey) / 100, z / 100); }
  return o;
}
function extras([ex, ey, ez]: [number, number, number], k: Look) {
  const G = new T.Group(), add = (g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number) => { const o = new T.Mesh(g, m); o.position.set(ex + x, ey + y, z); o.castShadow = true; o.receiveShadow = true; G.add(o); return o; }, two = (h: [string, string]) => { const m = flat(h[1], INK, h[0], .42); m.side = T.DoubleSide; return m; };
  if (k.glasses) { const m = flat(k.glasses); for (const s of [-1, 1]) { const r = add(new T.TorusGeometry(2.65, .3, 10, 36), m, s * 3.35, -.2, ez + 3.6); r.scale.y = .86; add(new T.BoxGeometry(.4, .5, 11), m, s * 7.2, .3, ez - 2.6); add(new T.BoxGeometry(1.6, .5, .4), m, s * 6.5, .3, ez + 3); } add(new T.BoxGeometry(1.5, .4, .4), m, 0, .3, ez + 3.8); }
  const shell = (h: [string, string], open: number, deep: number, sx: number, sy: number, sz: number, fringe: number) => { const m = two(h), a = add(new T.SphereGeometry(10, 48, 28, Math.PI / 2 + open, Math.PI * 2 - open * 2, 0, deep), m, 0, 2.2, -1.2), b = add(new T.SphereGeometry(10.05, 48, 14, 0, Math.PI * 2, 0, fringe), m, 0, 2.2, -1.2); for (const q of [a, b]) q.scale.set(sx, sy, sz); return m; };
  if (k.bob) shell(k.bob, .98, 2.0, .95, 1.13, 1.2, .84);
  if (k.long) { const m = shell(k.long, .92, 1.9, 1.06, 1.2, 1.2, .86), d = add(new T.CylinderGeometry(10, 11.4, 26, 48, 1, true, 1.02, Math.PI * 2 - 2.04), m, 0, -13, -1.4); d.scale.set(1, 1, 1.02); }
  if (k.bun) { const m = two(k.bun), b = add(new T.SphereGeometry(5.2, 30, 20), m, 0, 9.5, -6.5); b.scale.set(1.05, .92, 1); add(new T.TorusGeometry(3.6, .8, 8, 28), flat('#e85c3c', INK, '#a8281e', .3), 0, 6.6, -5).rotation.x = 1; }
  if (k.beanie) { const m = two(k.beanie); m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -900; const b = add(new T.SphereGeometry(10, 48, 20, 0, Math.PI * 2, 0, 1.5), m, 0, 4.3, .6); b.scale.set(1.0, 1.2, 1.27); b.rotation.x = -.14; const t = add(new T.TorusGeometry(10, .8, 10, 48), flat(k.beanie[0], INK, k.beanie[0], .3), 0, 4.5, .6); t.rotation.x = Math.PI / 2 - .14; t.scale.set(1.0, 1.27, 2.6); }
  return G;
}
/** things worn over the scan, measured against the body underneath so they sit on it */
function dress(me: Person, skin: T.SkinnedMesh, scan: string, k: Inks) {
  const f = k.fit!, col = f.gearInk ?? k.a, p = skin.geometry.attributes.position, neck = { eric: 156, claudia: 153, carla: 146 }[scan]!, [ex, ey, ez] = EYES[scan], G: Record<string, T.Group> = {}, on = (b: string) => (G[b] ??= new T.Group()), add = (b: string, g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; on(b).add(o); return o; }, V3_ = (x: number, y: number, z: number) => new T.Vector3(x, y, z), S = 'spine_03';
  const front = (x: number, y: number) => { let z = -99; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) * 100 - x) < 2.6 && Math.abs(p.getY(i) * 100 - y) < 2.6) z = Math.max(z, p.getZ(i) * 100); return z < -50 ? 8 : z; }, cord = (pts: [number, number][], r: number, m: T.Material, off = .4) => add(S, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(([x, y]) => V3_(x, y, front(x, y) + off))), 40, r, 8), m), cloth = flat(col[1], INK, col[0], .4), gold = flat('#f0c050', '#5a3410', '#b07a20', .4);
  if (f.gear!.includes('hood')) { const F = (x: number, y: number) => front(x, y) + .5, line = new T.CatmullRomCurve3([V3_(-3.4, neck - 13, F(-3.4, neck - 13)), V3_(-6.4, neck - 6, F(-6.4, neck - 6)), V3_(-9.6, neck - 1.6, 1), V3_(-8.2, neck + 1.4, -7), V3_(0, neck + 2.6, -11), V3_(8.2, neck + 1.4, -7), V3_(9.6, neck - 1.6, 1), V3_(6.4, neck - 6, F(6.4, neck - 6)), V3_(3.4, neck - 13, F(3.4, neck - 13))]), tube = new T.TubeGeometry(line, 72, 1, 12), q = tube.attributes.position, mid = V3_(0, 0, 0);
    for (let i = 0; i <= 72; i++) { line.getPointAt(i / 72, mid); const w = .7 + 2.5 * Math.pow(Math.sin(i / 72 * Math.PI), .8); for (let j = 0; j <= 12; j++) { const n = i * 13 + j; q.setXYZ(n, mid.x + (q.getX(n) - mid.x) * w, mid.y + (q.getY(n) - mid.y) * w, mid.z + (q.getZ(n) - mid.z) * w); } } tube.computeVertexNormals(); add(S, tube, cloth); const b = add(S, new T.SphereGeometry(9, 32, 20), cloth, 0, neck - 6, -11); b.scale.set(1.1, 1.05, .5); const w = flat('#e8e2d2', INK, '#a09a8c'); for (const s of [-1, 1]) { cord([[s * 4.4, neck - 6], [s * 4.8, neck - 13], [s * 4.2, neck - 20 - s * 2]], .42, w, .6); } }
  if (f.gear!.includes('scarf')) { for (const [r, t, y, q] of [[8.4, 3.2, 1.5, .28], [9.2, 2.8, -2.4, .1]]) { const a = add(S, new T.TorusGeometry(r, t, 12, 44), cloth, 0, neck + y, .8); a.rotation.x = Math.PI / 2 + q; } const e = add(S, new T.BoxGeometry(6.4, 24, 1.8, 3, 8, 1), cloth, -5.4, neck - 15, front(-5, neck - 15) + 1.6); e.rotation.z = -.07; for (let i = 0; i < 5; i++) add(S, new T.BoxGeometry(.6, 3.4, .6), cloth, -8.9 + i * 1.3, neck - 28.4, front(-6, neck - 27) + 1.6); }
  if (f.gear!.includes('badge')) { const w = flat('#2d5f8a', INK, '#1c3c58'); cord([[-7.6, neck - 1], [-5.5, neck - 11], [0, neck - 25]], .5, w); cord([[7.6, neck - 1], [5.5, neck - 11], [0, neck - 25]], .5, w); const z = front(0, neck - 30) + 1.2; add(S, new T.BoxGeometry(7.4, 10, .5), flat('#f4efe2', INK, '#a8a294'), 0, neck - 30, z); add(S, new T.BoxGeometry(3.6, 4, .3), flat('#8a5a48', INK, '#4a2c28'), 0, neck - 28.4, z + .3); add(S, new T.BoxGeometry(5.4, .7, .3), flat('#2d5f8a', INK), 0, neck - 32.2, z + .3); add(S, new T.BoxGeometry(5.4, 1.4, .3), flat('#c8463a', INK), 0, neck - 25.9, z + .3); }
  if (f.gear!.includes('gold')) { cord([[-7, neck - .5], [-5.8, neck - 6], [0, neck - 10.5], [5.8, neck - 6], [7, neck - .5]], .55, gold, .5); add(S, new T.SphereGeometry(1.35, 18, 12), gold, 0, neck - 12, front(0, neck - 12) + .9); for (const s of [-1, 1]) add('head', new T.SphereGeometry(.85, 14, 10), gold, ex + s * 7.5, ey - 5.6, ez - 8.6); }
  if (f.gear!.includes('cups')) { const m = flat(f.alt ?? '#ddd', INK, '#555', .4), a = add(S, new T.TorusGeometry(10.4, 1.0, 10, 40, Math.PI * 1.25), m, 0, neck + 3.4, 1); a.rotation.set(Math.PI / 2 + .3, 0, -Math.PI * .125 + Math.PI); for (const s of [-1, 1]) { const q = add(S, new T.CylinderGeometry(3.9, 3.9, 3, 26), m, s * 8.4, neck - 1.6, front(s * 7, neck - 4) + .6); q.rotation.set(1.25, 0, s * .5); } }
  if (f.gear!.includes('square')) { const m = flat('#fffaf0', INK, '#b8b0a4'), z = front(-10, 131) + .2; for (const s of [0, 1]) { const q = add(S, new T.ConeGeometry(2, 4.2, 4), m, 9 + s * 1.9, 133, z); q.scale.z = .25; q.rotation.z = -.2 + s * .3; } cord([[-1, 112], [4, 109], [9, 113]], .32, gold); }
  if (f.gear!.includes('cap')) { const m = flat(col[1], INK, col[0], .4), b = add('head', new T.SphereGeometry(10.4, 40, 16, 0, Math.PI * 2, 0, 1.45), m, ex, ey + 5.8, .4); b.scale.set(1.06, 1.0, 1.32); b.rotation.x = -.06; const t = add('head', new T.CylinderGeometry(10.5, 10.4, 2.6, 40, 1, true), flat('#2a2620', INK), ex, ey + 6, .4); t.scale.z = 1.24; const v = add('head', new T.CylinderGeometry(8.4, 8.8, .8, 34, 1, false, -Math.PI / 2, Math.PI), flat('#2a2620', INK, '#1c1a16'), ex, ey + 5.0, ez + .4); v.scale.z = .82; v.rotation.x = .2; }
  if (f.gear!.includes('tie')) { const m = flat(col[1], INK, col[0], .4), at = (y: number) => front(0, y) + .7; add(S, new T.BoxGeometry(3.6, 3, 1.6), m, 0, neck - 6.5, at(neck - 7)); for (let i = 0; i < 6; i++) { const y = neck - 10 - i * 4; const q = add(S, new T.BoxGeometry(3.4 + i * .45, 4.4, .7), m, 0, y, at(y)); q.rotation.x = -.06; } }
  if (f.gear!.includes('sash')) { const m = flat(col[1], INK, col[0], .4), n = 16; for (let i = 0; i < n; i++) { const u = i / (n - 1), x = 11 - 22 * u, y = neck - 6 - 34 * u, q = add(S, new T.BoxGeometry(3.4, 7.6, .7), m, x, y, front(x, y) + .7); q.rotation.z = -.57; q.rotation.y = x * .035; } }
  if (f.gear!.includes('pillbox')) { const m = flat(col[1], INK, col[0], .4), t = add('head', new T.CylinderGeometry(7.6, 8.2, 5.4, 36), m, ex, ey + 12.6, ez - 9.4); t.rotation.set(-.12, 0, -.14); const g = add('head', new T.TorusGeometry(8.0, .5, 8, 40), gold, ex, ey + 10.8, ez - 9.2); g.rotation.set(Math.PI / 2 - .12, .14, 0); }
  for (const b in G) { const i = skin.skeleton.bones.indexOf(me.bone[b]); G[b].applyMatrix4(skin.skeleton.boneInverses[i].clone().multiply(skin.bindMatrix).multiply(new T.Matrix4().makeScale(.01, .01, .01))); me.bone[b].add(G[b]); }
}
const ARMS = ['shoulder_l', 'shoulder_r', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r'];
const cache = new Map<string, ReturnType<typeof load>>();
export class Person {
  root = new T.Group(); bone: Record<string, T.Bone> = {}; rest: Record<string, T.Quaternion> = {}; pos: Record<string, T.Vector3> = {}; talk = 0; look = new T.Vector3(0, 1.2, 2); nerves = 0; brow = 0; private blink = 2; private gaze = V(); private t = Math.random() * 99; mat!: T.MeshLambertMaterial; act: { n: Act; t: number; d: number } | null = null; leanTo = 0; private lean = 0; private hands: [T.Vector3, T.Vector3] = [V(), V()];
  /** a finger, held out until it is taken back */
  aimAt: T.Vector3 | null = null; private aimed = V(); private aimW = 0;
  /** 0 in the chair, 1 on their feet */ up = 0; running = false; private low = 0; private stride = 0;
  /** where the hands lie when they do nothing */
  lay(l: T.Vector3, r: T.Vector3) { this.hands[0].copy(l); this.hands[1].copy(r); }
  do(n: Act) { this.act = { n, t: 0, d: LONG[n] ?? 2 }; }
  static async make(scan: string, inks: Inks, look: Look = {}) {
    if (!cache.has(scan)) cache.set(scan, load(scan)); const { g, p, nm } = await cache.get(scan)!, me = new Person(), o = cloneRig(g.scene); me.root.add(o); me.mat = inkMaterial(p, nm, inks, new T.Vector3(...EYES[scan]), look.beard ? 1 : 0); if (look.bald) me.mat.userData.u.bald.value = 1; let skin!: T.SkinnedMesh;
    o.traverse((x) => { if ((x as T.Bone).isBone) me.bone[x.name.replace(/_\d+$/, '')] = me.bone[x.name] = x as T.Bone; const s = x as T.SkinnedMesh; if (s.isSkinnedMesh) { skin = s; s.material = me.mat; s.geometry = reshape(s.geometry, EYES[scan], look); s.castShadow = s.receiveShadow = true; s.frustumCulled = false; } });
    if (look.glasses || look.bob || look.long || look.beanie || look.bun) { const i = skin.skeleton.bones.indexOf(me.bone.head), e = extras(EYES[scan], look); e.applyMatrix4(skin.skeleton.boneInverses[i].clone().multiply(skin.bindMatrix).multiply(new T.Matrix4().makeScale(.01, .01, .01))); me.bone.head.add(e); }
    if (inks.fit?.gear) dress(me, skin, scan, inks);
    me.root.updateMatrixWorld(true); for (const k in me.bone) { me.rest[k] = me.bone[k].quaternion.clone(); me.pos[k] = me.bone[k].position.clone(); } return me;
  }
  /** turn a bone so its child lies in this direction (person space: x left, y up, z forward) */
  aim(b: string, child: string, dir: T.Vector3) {
    const B = this.bone[b], C = this.bone[child]; const p = B.getWorldPosition(V()), q = C.getWorldPosition(V()).sub(p).normalize(), d = dir.clone().normalize().applyQuaternion(this.root.getWorldQuaternion(new T.Quaternion()));
    const w = B.getWorldQuaternion(new T.Quaternion()), n = new T.Quaternion().setFromUnitVectors(q, d).multiply(w); B.quaternion.copy(B.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(n));
  }
  /** rotate a bone about an axis given in person space */
  turn(b: string, axis: T.Vector3, a: number) { const B = this.bone[b]; const r = this.root.getWorldQuaternion(new T.Quaternion()), ax = axis.clone().applyQuaternion(r), w = B.getWorldQuaternion(new T.Quaternion()); B.quaternion.copy(B.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(new T.Quaternion().setFromAxisAngle(ax, a)).multiply(w)); }
  at(b: string) { return this.root.worldToLocal(this.bone[b].getWorldPosition(V())); }
  /** put a hand somewhere, elbow bending towards `pole` */
  reach(s: 'l' | 'r', to: T.Vector3, pole: T.Vector3) {
    const S = this.at('upperarm_' + s), E = this.at('lowerarm_' + s), H = this.at('hand_' + s), a = S.distanceTo(E), b = E.distanceTo(H), d = to.clone().sub(S), l = Math.min(d.length(), (a + b) * .998); d.normalize();
    const x = (a * a - b * b + l * l) / (2 * l), h = Math.sqrt(Math.max(0, a * a - x * x)), n = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), el = d.clone().multiplyScalar(x).addScaledVector(n, h);
    this.aim('upperarm_' + s, 'lowerarm_' + s, el); this.aim('lowerarm_' + s, 'hand_' + s, to.clone().sub(this.at('lowerarm_' + s)));
  }
  live(dt: number, camera: T.Vector3) {
    this.t += dt; const t = this.t, X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1); for (const k of [...ARMS, 'spine_01', 'spine_03', 'neck', 'head', 'jaw', 'eye_l', 'eye_r', 'eyelid_l', 'eyelid_r', 'eyebrow_l', 'eyebrow_r']) if (this.pose[k]) this.bone[k].quaternion.copy(this.pose[k]);
    // the body: always shifting a little, and now and then doing something
    const a = this.act, u = a ? (a.t += dt) / a.d : 0, e = a ? ss(0, .2, u) * (1 - ss(.78, 1, u)) : 0, n = a?.n, on = (...k: Act[]) => (n && k.includes(n) ? e : 0); if (a && u >= 1) this.act = null; this.lean += (this.leanTo - this.lean) * (1 - Math.exp(-dt * 2.6));
    const ln = this.lean + Math.sin(t * .55) * .014 + on('near') * .17 - on('back') * .16 + on('slump') * .2 + on('phone') * .05 + on('slam') * .13 - on('flinch') * .2 + on('eat') * .08 + on('point') * .3 - on('tip') * .5 + on('gasp') * .06 + on('cover') * .34 + on('grab') * .26 + on('offer') * .24 + on('press') * .2 - on('fold') * .13 + on('pray') * .16 + on('rock') * (.16 + .13 * Math.sin(t * 4.6)) - on('up') * .1 + on('shake') * .12 + (this.running ? .22 : 0) + this.aimW * .12, sh = on('shrug') + on('flinch') * .8 + on('shake') * .5 + this.nerves * .16 * (.6 + .4 * Math.sin(t * 3.4)), jit = this.nerves * .0034 + on('shake') * .007;
    if (!this.up) { this.root.position.y = on('point') * .15 + on('tip') * .05 + on('up') * .16; this.root.position.z = -on('tip') * .12 - on('up') * .1; } (this.root.children[0] as T.Object3D).position.y = this.low * (1 - this.up); this.turn('spine_01', X, ln); this.turn('spine_01', Z, Math.sin(t * .37) * .016 + on('side') * .1 - on('face') * .05); if (sh) for (const k of [1, -1]) this.turn(k > 0 ? 'shoulder_l' : 'shoulder_r', Z, .3 * sh * k);
    const H = this.at('head'), l = this.hands[0].clone(), r = this.hands[1].clone(), to = (p: T.Vector3, x: number, y: number, z: number, w: number) => p.lerp(new T.Vector3(H.x + x, H.y + y, H.z + z), w), v = this.talk;
    r.y += v * .035 * (1 + Math.sin(t * 4.3)); r.x -= v * .02; if (n === 'face') to(r, -.05, -.15, .15, e); if (n === 'eat') to(r, -.04, -.1 - .04 * Math.sin(t * 5), .21, e * (.5 + .5 * Math.sin(u * 16))); if (n === 'hair') to(r, -.14, -.02 - .1 * u, .06, e); if (n === 'tie') { to(r, -.02, -.24 + .02 * Math.sin(t * 7), .2, e); to(l, .05, -.3, .22, e * .8); }
    if (n === 'phone') { to(r, -.05, -.31, .33, e); to(l, .06, -.33, .32, e); } if (n === 'count') { r.x += e * .11 * Math.sign(Math.sin(t * 5)); r.y += e * .05 * Math.abs(Math.sin(t * 5)); } if (n === 'drum') r.y += e * .022 * Math.abs(Math.sin(t * 11)); if (n === 'slam') r.y += .26 * ss(0, .4, u) * (1 - ss(.42, .5, u)); if (n === 'shrug') { l.x += .1 * e; r.x -= .1 * e; l.y += .06 * e; r.y += .06 * e; } if (n === 'beat') { r.y += .13 * e; r.z += .05 * e; } if (n === 'flinch') { l.lerp(new T.Vector3(.1, H.y - .28, H.z + .2), e * .8); r.lerp(new T.Vector3(-.1, H.y - .28, H.z + .2), e * .8); } if (n === 'point') { to(l, .4, -.1, .5, e); r.z += .06 * e; } if (n === 'tip') { to(r, -.4, .16, .3, e); to(l, .42, .02, .34, e); } if (n === 'gasp') { to(r, -.035, -.045, .16, e); to(l, .045, -.06, .16, e); } if (n === 'cover') { to(r, -.13, .04, .07, e); to(l, .13, .04, .07, e); } if (n === 'grab') { to(r, -.3, -.3, .5, e); to(l, .1, -.36, .42, e); } if (n === 'offer') { to(r, -.02, -.3, .56, e); } if (n === 'press') r.lerp(new T.Vector3(-.02, .87 + .1 * (1 - ss(.32, .42, u)), .78), e); if (n === 'slump') { l.z += .05 * e; r.z += .05 * e; }
    if (n === 'fold') { l.lerp(new T.Vector3(-.13, H.y - .43, .24), e); r.lerp(new T.Vector3(.12, H.y - .39, .22), e); } if (n === 'pray') { to(l, .018, -.17, .17, e); to(r, -.018, -.17, .17, e); } if (n === 'rock') { l.lerp(new T.Vector3(-.12, H.y - .5, .24), e); r.lerp(new T.Vector3(.12, H.y - .46, .26), e); } if (n === 'wipe') to(r, -.05 + .06 * Math.sin(t * 5), -.06, .13, e); if (n === 'up') { l.lerp(new T.Vector3(.26, .82, .4), e); r.lerp(new T.Vector3(-.26, .82, .4), e); }
    l.x += Math.sin(t * 37) * jit; l.y += Math.abs(Math.sin(t * 43 + 1)) * jit; r.x += Math.sin(t * 41 + 2) * jit; r.y += Math.abs(Math.sin(t * 35)) * jit;
    if (this.up) { if (this.running) this.stride += dt * 15; const w = this.up, k = this.running ? 1 : 0; for (const [s, g, o] of [['l', 1, 0], ['r', -1, Math.PI]] as const) { const q = Math.sin(this.stride + o) * k, c = Math.cos(this.stride + o) * k; this.aim('upperleg_' + s, 'lowerleg_' + s, new T.Vector3(.18 * g * (1 - w) + .02 * g, -.08 - .92 * w, (1 - w) + q * .8)); this.aim('lowerleg_' + s, 'foot_' + s, new T.Vector3(0, -1, .05 - (.25 + Math.max(0, c) * 1.3) * k)); const S = this.at('upperarm_' + s); (g > 0 ? l : r).lerp(new T.Vector3(S.x + .05 * g, S.y - .3 + .12 * -q, S.z + .12 - q * .26), w); } this.root.position.y = Math.abs(Math.sin(this.stride)) * .04 * k; }
    if (this.aimAt) this.aimed.copy(this.aimAt); this.aimW += ((this.aimAt ? 1 : 0) - this.aimW) * (1 - Math.exp(-dt * 6)); if (this.aimW > .01) { const q = this.root.worldToLocal(this.aimed.clone()), left = q.x > 0, S = this.at(left ? 'upperarm_l' : 'upperarm_r'), d = q.sub(S).normalize(); if (d.z < .25) { d.z = .25; d.normalize(); } (left ? l : r).lerp(S.addScaledVector(d, .56), this.aimW); }
    this.reach('l', l, new T.Vector3(.75, -.7, -.3)); this.reach('r', r, new T.Vector3(-.75, -.7, -.3));
    this.gaze.lerp(this.root.worldToLocal(this.look.clone()), 1 - Math.exp(-dt * 5)); const h = H.clone().add(new T.Vector3(0, .1, .08)), g = this.gaze.clone().sub(h), yaw = Math.max(-1.5, Math.min(1.5, Math.atan2(g.x, g.z))), pit = Math.atan2(g.y, Math.hypot(g.x, g.z));
    this.turn('spine_03', X, Math.sin(t * 1.5) * .008); this.turn('neck', Y, yaw * .3); this.turn('head', Y, yaw * .38 + Math.sin(t * .7) * .015); this.turn('head', X, -pit * .55 + this.talk * Math.sin(t * 5.1) * .035); this.turn('head', Z, Math.sin(t * .43) * .025 + on('side') * .12 - on('shrug') * .1); const hx = on('nod') * Math.sin(u * 19) * .14 + on('slump') * .42 + on('phone') * .32 + on('flinch') * .25 + on('cover') * .4 + on('pray') * .3 + on('rock') * .22 - ln * .55; this.turn('head', X, hx); if (n === 'no') this.turn('head', Y, e * Math.sin(u * 20) * .24);
    const dart = this.nerves * (Math.sin(t * 2.3) > .7 ? .22 : 0); for (const e of ['eye_l', 'eye_r']) { this.turn(e, Y, yaw * .3 + dart); this.turn(e, X, -pit * .4); }
    if (jit > .001) this.turn('head', Y, Math.sin(t * 33) * jit * 1.6); this.turn('jaw', X, on('shake') * .06 + on('up') * .16 + (this.running ? .12 : 0) + this.talk * .2 + on('gasp') * .16 + on('tip') * .2 + on('point') * .07 + on('eat') * .06 * (1 + Math.sin(t * 9))); this.blink -= dt * (1 + this.nerves * 2); const b = this.blink < 0 ? Math.sin(Math.min(1, -this.blink / .16) * Math.PI) : 0; if (this.blink < -.16) this.blink = 1.5 + Math.random() * 4; for (const e of ['eyelid_l', 'eyelid_r']) this.turn(e, X, b * .55);
  }
  pose: Record<string, T.Quaternion> = {};
  hold() { for (const k in this.bone) this.pose[k] = this.bone[k].quaternion.clone(); }
  /** sit at a table, forearms on it */
  sit(seat = .5, hands: [T.Vector3, T.Vector3] = [new T.Vector3(.12, .79, .44), new T.Vector3(-.10, .79, .48)], lean = .1) {
    for (const k in this.rest) this.bone[k].quaternion.copy(this.rest[k]); const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z), hip = this.at('hip').y; (this.root.children[0] as T.Object3D).position.y = this.low = seat + .08 - hip;
    this.turn('hip', v(1, 0, 0), lean); this.hands = [hands[0].clone(), hands[1].clone()]; for (const [s, k] of [['l', 1], ['r', -1]] as const) { this.aim('upperleg_' + s, 'lowerleg_' + s, v(.18 * k, -.08, 1)); this.aim('lowerleg_' + s, 'foot_' + s, v(0, -1, .05)); this.turn('shoulder_' + s, v(0, 1, 0), -.1 * k); this.reach(s, hands[k > 0 ? 0 : 1], v(.75 * k, -.7, -.3)); }
    this.turn('neck', v(1, 0, 0), -lean * .6); this.turn('head', v(1, 0, 0), -lean * .4 - .02); this.hold();
  }
}
