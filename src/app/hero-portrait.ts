import type { HeroPortrait } from './game';

const portraits = new WeakMap<HeroPortrait, string>();

export function portraitUrl(art: HeroPortrait): string {
  const cached = portraits.get(art);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(512 / 400, 512 / 400);
  drawPortrait(ctx, art);
  const url = canvas.toDataURL('image/png');
  portraits.set(art, url);
  return url;
}

// The portrait and the model share the same features, including after a reload.
export function dragonFeatures(art: HeroPortrait) {
  let state = art.seed;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  const [power, wing, horn] = art.colors;
  return {
    power, wing, horn,
    scales: ['#26334c', '#29374a', '#39264b', '#1a3544', '#253e36'][Math.floor(random() * 5)],
    hornLength: 0.36 + random() * 0.32,
    hornCurl: random() * 0.21,
    muzzle: 0.3 + random() * 0.13,
    wingSpan: 1.06 + random() * 0.21,
    crest: 3 + Math.floor(random() * 4),
    tailSide: random() < 0.5 ? -1 : 1,
    random
  };
}

function drawPortrait(ctx: CanvasRenderingContext2D, art: HeroPortrait): void {
  const { power, wing, horn, scales, hornLength, hornCurl, muzzle, crest, tailSide, random } = dragonFeatures(art);
  const ink = '#101321';
  const path = (shape: string, fill: string | CanvasGradient, stroke = ink, width = 3) => {
    const outline = new Path2D(shape);
    ctx.fillStyle = fill;
    ctx.fill(outline);
    if (width) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke(outline);
    }
  };
  const glow = ctx.createRadialGradient(184, 170, 0, 184, 170, 260);
  glow.addColorStop(0, power);
  glow.addColorStop(0.55, wing + '77');
  glow.addColorStop(1, '#101321');
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, 400, 400);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 400, 400);
  ctx.lineJoin = 'round';
  if (tailSide < 0) {
    ctx.translate(400, 0);
    ctx.scale(-1, 1);
  }
  for (let i = 0; i < 38; i++) {
    const x = random() * 400;
    const y = random() * 400;
    const r = 1 + random() * 5;
    path(`M${x} ${y-r*2} l${r} ${r*2} l-${r} ${r*2} l-${r} -${r*2}Z`, horn, ink, 0);
  }
  // Wing silhouette and layered neck plates.
  path('M252 350 Q317 169 406 87 L390 351 Q365 309 325 357 L320 284 Q278 300 252 350Z', scales, wing, 5);
  path('M272 302 L397 114 L365 301 Q347 263 323 274 L356 194Z', wing + '88', ink, 0);
  path('M83 420 Q264 328 173 190 L285 133 Q343 246 265 421Z', scales);
  for (let i = 0; i < 5; i++) {
    const y = 222 + i * 39;
    const x = 185 - i * i * 4;
    path(`M${x} ${y} q54 13 96 -24 l-31 54 -52 21Z`, i % 2 ? scales : '#384761', ink, 2);
    path(`M${x} ${y} q54 13 96 -24 l-36 33 -57 8Z`, wing, ink, 0);
  }
  const tip = 193 - hornLength * 250;
  const curl = 310 + hornCurl * 280;
  path(`M202 141 Q248 78 230 29 Q270 57 260 117Z`, horn);
  path(`M229 148 Q322 113 ${curl} ${tip} Q355 135 262 189Z`, horn);
  path(`M244 153 Q325 109 ${curl} ${tip} Q346 108 261 173Z`, '#fff3cb88', ink, 0);
  for (let i = 0; i < crest; i++) {
    const y = 154 + i * 26;
    path(`M263 ${y} l${69 + 22 * Math.cos(i)} -15 l-49 51Z`, i % 2 ? wing : power);
  }
  const nose = 92 - (muzzle - 0.3) * 340;
  path(`M${nose} 214 L112 190 L157 145 L216 112 L273 149 L297 205 L260 250 L224 267 L151 276 L${nose+12} 243Z`, scales);
  path(`M${nose+4} 231 L115 242 L198 221 L259 202 L238 239 L149 260 L${nose+18} 248Z`, ink);
  path('M119 238 L132 258 L139 235 M163 231 L176 252 L181 226 M212 216 L223 232 L231 211', '#fff1cf', ink, 1.5);
  path('M89 249 L155 263 L227 239 L258 216 L224 262 L155 282 L121 275Z', wing);
  path(`M${nose} 214 L108 194 L168 173 L141 208 L${nose+9} 233Z`, power);
  path(`M${nose+15} 204 l18 -1 -14 10Z`, ink, ink, 0);
  path('M117 187 L165 141 L208 115 L248 136 L185 164 L152 185Z', wing);
  path('M154 192 L208 151 L259 149 L242 179 L178 207Z', ink);
  path('M166 185 L231 164 Q207 208 166 185Z', power, ink, 1);
  path('M200 171 L206 188 L200 197 L195 187Z', ink, ink, 0);
  path('M182 182 L192 178 L190 183Z', '#fff9dc', ink, 0);
  path('M149 175 L202 135 L275 129 L244 158 L178 178Z', horn);
  path('M153 171 L208 134 L253 129 L198 151Z', '#fffbdf', ink, 0);
  path('M208 209 L260 179 L301 192 L267 213 L233 226Z', wing);
  path('M244 206 L300 182 L274 224 L241 231Z', power);
  path('M128 204 L164 201 L134 221 L112 217Z', wing, ink, 1.5);
}
