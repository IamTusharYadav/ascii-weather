// Weather Globe home screen widget for the free Scriptable app (iOS).
// Setup: paste this into a new Scriptable script, add a Scriptable widget (small, medium or large),
// long-press it > Edit Widget > Script: this one, Parameter: your city (e.g. Fulda).
// It paints a still of the app's alpine lake in coloured ASCII tiles, with the live weather and
// day/dusk/night light. Tapping it opens the animated app.
// Latest copy: https://weather.tusharyadav.dev/scriptable-widget.js

const APP_URL = "https://weather.tusharyadav.dev/";
const CITY = (args.widgetParameter || "").trim() || "Fulda";
// Glyph size per widget family. Each cell costs one tile and one glyph draw (~4k small, ~7.5k medium, ~11k large);
// ponytail: raise these if a widget fails to render in time, lower them for finer detail.
const FONT_PT = { small: 4.2, medium: 4.5, large: 5.5 };

const LABEL = { clear: "Clear", partly: "Partly cloudy", cloudy: "Cloudy", fog: "Foggy", drizzle: "Drizzle", rain: "Rain", snow: "Snow", storm: "Thunderstorm" };
const kindOf = c => c <= 1 ? "clear" : c == 2 ? "partly" : c == 3 ? "cloudy" : (c == 45 || c == 48) ? "fog" : (c >= 51 && c <= 57) ? "drizzle" : ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) ? "rain" : ((c >= 71 && c <= 77) || c == 85 || c == 86) ? "snow" : c >= 95 ? "storm" : "cloudy";
const WX = { clear: { cloud: .06 }, partly: { cloud: .45 }, cloudy: { cloud: .85 }, fog: { cloud: .55, fog: 1 }, drizzle: { cloud: .8, rain: .35 }, rain: { cloud: .92, rain: .8 }, snow: { cloud: .8, snow: 1 }, storm: { cloud: 1, rain: 1, storm: 1 } };

// Same glyph pools as the app: one row per material code, 12 glyphs from dark to bright.
const BS = "\\";
const POOLS = [
  "            ", "   ..`.'`.:'", ".,:;+*oO0Q@@", ".`'+*+*x*#@@", ".:+*oO0@@@@@", ".,:;^*^%A#M@", ".,-~-~=~=+**",
  ".,`',\"';:|i!", ".,;" + BS + "|" + BS + BS + "|" + BS + BS + BS + BS, ".,;/|//|////", ".:;!|lI[]#HM", ".,:;*o&%8$#@",
  ".:**+*o*oo**", "||||||||||||", "..,:+*+*+**+", ".,'`.:',;*:*", ".:+*oO0@@@@@", "}}}}}}}}}}}}", "{{{{{{{{{{{{",
  "))))))))))))", "((((((((((((", " .-~-.~-~.~-", ".:;|[]#HH##@", "..,,;;**%%&&", "..,:;-~=+*^A", "vvvvvvvvvvvv",
  "wwwwwwwwwwww", ".:;!|il1I|H#", " ..:;~-~=+~*", "._-=_=-~=#=#"
];
const DITHER = new Set([2, 5, 6, 7, 8, 9, 10, 11, 15, 21, 22, 24, 27, 28, 29]);
const EDGE = new Set([5, 10, 22, 27, 29]);
const STIPPLE = { 1: [.05, .45], 21: [.12, .55], 15: [.3, .7], 2: [.35, .8], 24: [.25, .6], 28: [.3, .7], 6: [.35, .8] };

// ---------- math, mirroring the GLSL helpers ----------
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const fract = x => x - Math.floor(x);
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const mul = (a, k) => typeof k === "number" ? [a[0] * k, a[1] * k, a[2] * k] : [a[0] * k[0], a[1] * k[1], a[2] * k[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const h1 = n => fract(Math.sin(n * 12.9898) * 43758.5453);
const h2 = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(h2(ix, iy), h2(ix + 1, iy), fx), lerp(h2(ix, iy + 1), h2(ix + 1, iy + 1), fx), fy);
}
function fbm(x, y) { let v = 0, a = .5; for (let i = 0; i < 4; i++) { v += a * noise(x, y); x = x * 2.03 + 1.7; y = y * 2.03 + 9.2; a *= .5; } return v; }
function rid(x, y) { let v = 0, a = .55; for (let i = 0; i < 5; i++) { const n = 1 - Math.abs(noise(x, y) * 2 - 1); v += a * n * n; x = x * 2.07 + 3.1; y = y * 2.07 + 1.7; a *= .48; } return v; }
const hex = c => "#" + c.map(t => Math.round(clamp(t, 0, 1) * 255).toString(16).padStart(2, "0")).join("");

const mins = s => { const m = /T(\d\d):(\d\d)/.exec(s || ""); return m ? +m[1] * 60 + +m[2] : 720; };
function sunNow(now, sr, st) {
  if (now >= sr && now <= st) { const pr = (now - sr) / (st - sr); return { e: Math.sin(Math.PI * pr) * .9, pr }; }
  const nl = 1440 - (st - sr), x = now > st ? now - st : now + 1440 - st, pr = x / nl; return { e: -Math.sin(Math.PI * pr) * .8, pr };
}
const NIGHT = { z: [.02, .035, .1], h: [.07, .1, .2], l: [.72, .8, 1.1] }, DUSK = { z: [.16, .2, .46], h: [1, .5, .28], l: [1, .72, .52] }, DAY = { z: [.16, .42, .85], h: [.62, .8, .96], l: [1, .98, .92] };

async function getJSON(u) { const r = new Request(u); r.timeoutInterval = 15; return await r.loadJSON(); }

const fam = config.widgetFamily || "medium";
const [W, H] = fam === "small" ? [170, 170] : fam === "large" ? [364, 382] : [364, 170];

function build(place, d) {
  const cur = d.current, kind = kindOf(cur.weather_code), temp = Math.round(cur.temperature_2m);
  // The targets the app's step() eases toward, taken at rest.
  const { cloud, rain, snow, fog, storm } = Object.assign({ cloud: 0, rain: 0, snow: 0, fog: 0, storm: 0 }, WX[kind]);
  const wind = kind === "storm" ? .95 : clamp(cur.wind_speed_10m / 40, .08, 1), slant = wind * .7;
  const snowG = kind === "snow" ? 1 : 0, tone = ss(15, 4, temp);
  const { e: elev, pr } = sunNow(mins(cur.time), mins(d.daily.sunrise[0]), mins(d.daily.sunset[0]));
  let z, h, lc;
  if (elev < 0) { const a = ss(-.25, 0, elev); z = mix(NIGHT.z, DUSK.z, a); h = mix(NIGHT.h, DUSK.h, a); lc = mix(NIGHT.l, DUSK.l, a); }
  else { const a = ss(.05, .4, elev); z = mix(DUSK.z, DAY.z, a); h = mix(DUSK.h, DAY.h, a); lc = mix(DUSK.l, DAY.l, a); }
  const grey = Math.min(1, Math.max(cloud * .75, rain, storm, fog * .8)), gb = elev > 0 ? .55 : .12;
  const zen = mix(z, [gb * .75, gb * .8, gb * .9], grey * .8), hor = mix(h, [gb, gb * 1.03, gb * 1.1], grey * .75), lightC = lc;
  const night = 1 - ss(-.2, .05, elev);
  const lightI = (.62 + .38 * ss(-.2, .35, elev)) * (1 - .28 * storm - .15 * rain - .1 * cloud);
  const expo = 1 / clamp(lightI, .62, 1);
  const LI = mul(lightC, lightI);

  // Framing: the scene spans y 0..1 like the app at sc=1. Widgets have far fewer rows, so the meadow
  // foreground is cropped (Y0) to give the lake and chalet more of them.
  const fs = FONT_PT[fam], cols = Math.floor(W / (fs * .6)), rows = Math.floor(H / (fs * 1.16));
  const Y0 = fam === "large" ? .06 : .15, LF = .66, T = 40; // T: a fixed moment of the app's clock
  const hw = .5 * (W / H) * (1 - Y0), cw = 2 * hw / cols, ch = (1 - Y0) / rows;
  const wide = fam === "medium"; // medium frames like the desktop app, small and large like the phone
  const amp = .5, MA = wide ? .3 : .36, fk = wide ? 1.3 : 1.1, hx = hw * (wide ? .3 : .24);
  const sunP = [(-.85 + 1.7 * pr) * hw, .62 + Math.max(elev, -.15) * .36 * .95, ss(-.14, .04, elev)];
  const moonP = [(-.85 + 1.7 * (1 - pr)) * hw, .72 + Math.max(-elev, 0) * .28 * .75, 1 - ss(-.12, .02, elev)];
  const lightX = lerp(moonP[0], sunP[0], sunP[2]), lightY = lerp(moonP[1], sunP[1], sunP[2]);
  const meadow = x => .44 - .22 * ss(-hw, hw, x) + .015 * Math.sin(x * 5 + 1) + .008 * noise(x * 12, 1);
  // The app's ridges, with the noise's narrow working range stretched first: raw rid() mostly sits
  // in .6-.85, which reads as a flat wall at widget resolution.
  const mNear = x => LF + .01 + MA * .75 * ss(.3, .9, rid(x * 1.7 * fk + 2, .5));
  const mFar = x => LF + .06 + MA * ss(.4, .95, rid(x * 1.05 * fk + 7.3, 2.5));
  const thin = w => Math.max(w, cw * .55); // features narrower than a cell would vanish between samples

  function sky(x, y) {
    let c = mul(mix(hor, zen, ss(LF, 1.05, y)), .72);
    const sr = .055, dx = x - sunP[0], dy = y - sunP[1], r = Math.hypot(dx, dy), clear = 1 - cloud * .85;
    const sunC = mul(mix([1, .55, .3], [1, .92, .66], ss(0, .3, elev)), 1.15);
    c = add(c, mul(mix([1, .5, .25], [1, .78, .5], ss(0, .3, elev)), .55 * Math.exp(-r * 6) * clear * sunP[2]));
    const mx = x - moonP[0], my = y - moonP[1], rm = Math.hypot(mx, my);
    c = add(c, mul([.45, .55, .9], .2 * Math.exp(-rm * 9) * clear * moonP[2]));
    const da = sunP[2] * ss(.3, .7, clear), ma = moonP[2] * ss(.3, .7, clear);
    if (r < sr && da > .05) return [mix(c, sunC, da), 4];
    if (rm < sr * .8 && Math.hypot(mx - sr * .4, my - sr * .275) > sr * .66 && ma > .05) return [mix(c, [.92, .94, 1], ma), 4];
    return [c, 1];
  }

  function rock(x, y, hgt, isFar) {
    const e = .004, f = isFar ? mFar : mNear, dh = (f(x + e) - f(x - e)) / (2 * e), ls = Math.sign(lightX - x + .0001);
    const str = noise(x * 70, y * 5) * .6 + noise(x * 22, y * 13) * .4;
    const gx = noise(x * 9 + .05, y * 4) - noise(x * 9 - .05, y * 4);
    const lit = clamp(.55 + .45 * clamp(gx * 8 * ls, -1, 1) + .25 * clamp(-dh * ls * .5, -1, 1), .22, 1.2);
    const gully = ss(.35, .15, noise(x * 34, y * 3));
    let rk = mul(mix([.42, .43, .48], [.84, .82, .78], str), lit * (1 - .35 * gully));
    rk = add(rk, mul([.25, .25, .25], ss(.008, 0, hgt - y) * lit));
    const fl = LF + .045 + .06 * noise(x * 6, 3) + (isFar ? .05 : 0), forest = ss(.015, -.03, y - fl);
    const fc = mul(mix([.08, .27, .13], [.17, .4, .17], noise(x * 80, y * 40)), .65 + .45 * lit);
    let c = mix(rk, fc, forest);
    c = mix(c, mul([.32, .52, .22], lit), ss(.62, .78, noise(x * 14, y * 30)) * (1 - forest) * .55);
    const fr = (y - LF) / Math.max(hgt - LF, .001) + .12 * (noise(x * 24, y * 18) - .5), tall = ss(LF + .16, LF + .3, hgt);
    let sn = ss(.7 - snowG * .25 - ss(.55, 1, tone) * .08, .82 - snowG * .25, fr) * tall * (.5 + .5 * str) * (1 - gully * .6);
    sn = clamp(sn + snowG * .75 * ss(.35, .65, str + .2 * noise(x * 50, y * 50)) * (1 - forest * .35), 0, 1);
    c = mul(mix(c, mul([.93, .95, 1], .72 + .32 * lit), sn), LI);
    const ag = sunP[2] * ss(.32, .02, elev) * ss(-.12, .02, elev) * (1 - cloud * .8);
    c = add(c, mul([1, .4, .32], ag * ss(LF + .15, LF + .45, y) * .5 * lit));
    return mix(c, mul(hor, .85), isFar ? .38 : .1);
  }

  function village(x, y, vd, vx) {
    const sx = vx + .02, tw = thin(.006);
    if (Math.abs(x - sx) < tw && y < LF + .075) return [mix(mul([.92, .9, .84], LI), mul(hor, .8), .2), 22];
    if (y >= LF + .075 && y < LF + .12 && Math.abs(x - sx) < tw * (1 - (y - LF - .075) / .045) + .001) return [mul([.25, .27, .3], LI), 29];
    const col = Math.floor(vd / .014), hh = (.02 + .026 * h1(col + 11)) * (1 - Math.abs(vd) / .1);
    if (y < LF + hh && Math.abs(vd) < .075 - .02 * h1(col)) {
      const lc2 = fract(vd / .014);
      if (y > LF + hh - Math.max(.007, ch * .6)) return [mul(mix(mul(mix([.6, .22, .15], [.38, .33, .32], h1(col + 5)), lightC), [.95, .97, 1], snowG), lightI), 29];
      const k = h1(col + 3), wc = k < .3 ? [.96, .86, .55] : k < .6 ? [.96, .94, .9] : k < .8 ? [.88, .62, .42] : [.72, .82, .86];
      const win = h2(col, Math.floor(y * 280)) > .5 && lc2 > .3 && lc2 < .7;
      if (win && night > .3) return [mul([1, .78, .38], .55 + .45 * night), 16];
      return [mix(mul(mul(wc, win ? .55 : 1), LI), mul(hor, .8), .18), 22];
    }
    return null;
  }

  function far(x, y) {
    const vx = -hw * .5, vd = x - vx;
    if (Math.abs(vd) < .08 && y >= LF) { const v = village(x, y, vd, vx); if (v) return v; }
    let base;
    if (y >= LF && y < LF + Math.max(ch, .012 + .01 * noise(x * 25, 4))) base = [mul(mix([.07, .22, .12], [.15, .31, .16], noise(x * 60, y * 30)), mul(LI, .9)), 5];
    else {
      const hn = mNear(x), hf = mFar(x);
      base = y < hn ? [rock(x, y, hn, false), 27] : y < hf ? [rock(x, y, hf, true), 24] : sky(x, y);
    }
    if (y > LF + .01) {
      const qx = x * 2.4 + T * .014 * (.35 + wind * 2), qy = y * 6.5;
      const n = fbm(qx, qy) + .45 * fbm(qx * 2.6 + T * .02, qy * 2.6 + 1);
      const bandY = lerp(LF + .3 * amp + .05, LF + .07, fog), band = Math.exp(-Math.pow((y - bandY) / (.07 + .12 * fog), 2));
      const cov = .22 * band + cloud * (.55 * band + .85 * ss(.7, .98, y)) + fog * band;
      const A = clamp((n - (1.32 - cov * .9)) * 2.6, 0, 1);
      if (A > 0) {
        let cc = mix([.96, .97, .99], [.32, .34, .4], clamp(storm * .85 + rain * .6, 0, 1));
        cc = mul(cc, .68 + .45 * ss(.3, .9, fbm(qx * 1.6, qy * 1.6 - .5)));
        cc = mul(mul(mix(cc, hor, .2), lightI), mix(lightC, [1, 1, 1], .4));
        cc = add(cc, mul([1, .55, .35], .35 * Math.exp(-Math.hypot(x - sunP[0], y - sunP[1]) * 4) * sunP[2] * (1 - cloud * .6)));
        base = [mix(base[0], cc, A * .95), A > .6 ? 2 : base[1]];
      }
    }
    return base;
  }

  function lake(x, y, ci, cj) {
    const dd = clamp((LF - y) / .3, 0, 1);
    const rip = (.002 + .006 * wind) * (1 + dd * 2) * Math.sin(x * 50 + T * 1.5 + y * 90) + .002 * Math.sin(x * 13 - T);
    const r = far(x + .004 * dd * Math.sin(y * 120 + T * 2), 2 * LF - y + rip);
    const tq = mul(mix([.04, .38, .46], [.12, .7, .66], dd), LI);
    let c = mix(tq, r[0], lerp(.72, .3, dd) * (1 - rain * .35));
    if (r[1] === 16) c = mix(c, r[0], .7);
    c = mul(c, .84 + .16 * Math.sin(y * 300 + fbm(x * 5 + T * .25, y * 40 + T * .25) * 6));
    const pw = .008 + .05 * dd, gl = h2(ci + Math.floor(T * 6), cj + Math.floor(T * 6));
    const sv = sunP[2] * ss(-.06, .12, elev) * (1 - cloud * .85), mv = moonP[2] * .8 * (1 - cloud * .85);
    if (Math.abs(x - sunP[0]) < thin(pw) && gl > .6) c = add(c, mul([1, .84, .58], sv * .8));
    if (Math.abs(x - moonP[0]) < thin(pw) && gl > .6) c = add(c, mul([.75, .8, 1], mv));
    if (gl > .996) c = add(c, mul([.3, .3, .3], lightI * (1 - cloud * .7)));
    if (rain > .05) {
      const qx = x * 24, qy = y * 70, ix = Math.floor(qx), iy = Math.floor(qy), rr = fract(T * .9 + h2(ix, iy));
      if (h2(ix + 5, iy + 5) < rain * .6 && Math.abs(Math.hypot(fract(qx) - .5, fract(qy) - .5) - rr * .5) < .08) c = add(c, mul([.4, .5, .55], (1 - rr) * lightI));
    }
    return [mix(c, add(mul(c, .7), mul([.05, .06, .08], lightI)), snowG * .4), 6];
  }

  function grass(x, y, ci, cj) {
    const dep = meadow(x) - y;
    const wave = Math.sin(x * 14 + y * 22 - T * (1 + wind * 3) + fbm(x * 4, y * 4) * 3);
    const lean = (wave * .8 + (h2(ci, cj) - .5) * .4) * (.25 + wind), n = fbm(x * 9, y * 16);
    const g = mix(mix([.3, .62, .1], [.6, .86, .2], n), [.62, .6, .25], tone * .4);
    let b = .78 + .16 * wave * (.4 + wind) + .22 * ss(.03, 0, dep) - .3 * ss(.05, .35, dep) * (1 - ss(-hw, hw * .3, x) * .6);
    b *= 1 - .35 * ss(.06, 0, Math.hypot((x - hx - .07) * .75, (y - meadow(hx) + .05) * 2.4) - .05) * sunP[2] * (1 - cloud); // chalet shadow
    let c = mul(mul(g, b), LI), code = Math.abs(lean) < .42 ? 7 : lean > 0 ? 9 : 8;
    if (h2(ci + .37, cj + .37) < .012 * (1 - snowG) && dep > .02) {
      const k = h2(ci + 1.7, cj + 1.7);
      return [mul(mul(k < .33 ? [1, .32, .38] : k < .66 ? [1, .88, .3] : [.95, .95, 1], lightI), mix(lightC, [1, 1, 1], .4)), 12];
    }
    if (snowG > .02) { c = mix(c, mul(mul([.92, .95, 1], lightI * (.72 + .18 * n + .1 * wave)), mix(lightC, [1, 1, 1], .5)), snowG); if (snowG > .5) code = 15; }
    return [c, code];
  }

  function chalet(x, y) {
    const CW = .068, yb = meadow(hx) - .03, dx = x - hx, ls = Math.sign(lightX - hx + .0001);
    const wallTop = yb + .075, stoneTop = yb + .03, roofY = wallTop + .058 * (1 - Math.abs(dx) / (CW + .022));
    if (Math.abs(x - hx - CW * .42) < thin(.0065) && y > wallTop && y < roofY + .018) return [mul([.62, .6, .58], LI), 22];
    if (Math.abs(dx) < CW + .022 && y >= wallTop - .004 && y < roofY) {
      const side = dx * ls > 0 ? 1 : .72;
      let c = mul(mix([.3, .26, .24], [.42, .36, .32], fract(y * 220) >= .5 ? 1 : 0), side);
      c = mix(c, mul([.94, .96, 1], side), snowG * ss(-.2, .6, (y - wallTop) / (roofY - wallTop)));
      if (y > roofY - .004) c = mul(c, 1.25);
      return [mul(c, LI), 29];
    }
    if (Math.abs(dx) < CW && y >= yb && y < wallTop) {
      let c = y < stoneTop ? [.9, .88, .84] : mul([.48, .24, .13], .85 + .15 * (fract(y * 170) >= .5 ? 1 : 0));
      const gc = fract((dx + CW) / (2 * CW) * 5);
      const upper = y > stoneTop + .012 && y < stoneTop + .032, lower = y > yb + .009 && y < yb + .022;
      if ((upper || lower) && gc > .28 && gc < .72) {
        const wl = night * (.7 + .3 * Math.sin(T * 1.3 + Math.floor((dx + CW) / (2 * CW) * 5) * 2));
        if (wl > .25) return [mul([1, .76, .36], wl), 16];
        return [mul(mix([.12, .16, .2], mul(hor, .6), .35), lightI), 22];
      }
      if (Math.abs(y - (stoneTop + .006)) < .0025) c = [.95, .93, .88];
      return [mul(mul(c, dx * ls > 0 ? 1 : .82), LI), 22];
    }
    return null;
  }

  function pine(x, y, bx, ht, w) {
    const t = (y - meadow(bx) + .012) / ht;
    if (t < 0 || t > 1) return null;
    const dx = x - bx - wind * (.01 + .02 * storm) * t * t * Math.sin(T * (1.2 + wind) + bx * 9), tier = fract(t * 6 + .3);
    const hwid = w * (1 - t) * (.6 + .4 * (1 - tier)) + .003;
    if (t < .08 && Math.abs(dx) < thin(w * .12)) return [mul([.32, .2, .12], LI), 10];
    if (Math.abs(dx) < hwid && t > .05) {
      const side = dx / hwid * Math.sign(lightX - bx + .0001);
      const b = (.55 + .35 * side) * (.72 + .4 * noise(x * 120, y * 60)) * (.75 + .35 * (1 - tier));
      let c = mul(mix([.05, .24, .12], [.14, .42, .2], .5 + .5 * side), b);
      c = mix(c, mul(mix([.05, .24, .12], [.4, .3, .1], .3), b), tone * .25);
      c = mix(c, mul([.93, .96, 1], .7 + .3 * side), snowG * ss(.5, .85, tier) * .9);
      return [mul(c, LI), 11];
    }
    return null;
  }

  function bush(x, y, cx, r, lift) {
    const cy = meadow(cx) + lift;
    if (Math.abs(x - cx) < thin(.007) && y < cy && y > meadow(cx) - .012) return [mul([.35, .23, .14], LI), 10];
    const k = .02 * (.4 + wind), qx = x - cx + (fbm(x * 12 + T * .4, y * 12) - .5) * k, qy = y - cy + (fbm(x * 12, y * 12 + T * .35) - .5) * k;
    if (Math.hypot(qx, qy * .9) - r + (fbm(qx * 30, qy * 30) - .5) * .045 >= 0) return null;
    const ql = Math.hypot(qx, qy) || 1, lx = lightX - cx, ly = lightY - cy, ll = Math.hypot(lx, ly) || 1;
    const lit = .5 + .5 * (qx * lx + qy * ly) / (ql * ll), cl = fbm(qx * 18, qy * 18 + T * .15);
    const b = (.4 + .6 * lit) * (.65 + .6 * cl) * (fbm(qx * 32 + 3, qy * 32 + 3) < .33 ? .55 : 1);
    let c = mul(mix(mix([.14, .46, .16], [.44, .74, .22], cl), mix([.96, .52, .12], [.82, .2, .08], cl), tone), b);
    c = mix(c, mul([.94, .96, 1], .65 + .35 * lit), snowG * ss(.1, .7, qy / ql) * (.55 + .45 * cl));
    return [mul(c, LI), 11];
  }

  const sa = clamp(tone * 1.1 + night * .6 + snowG, 0, 1) * (1 - storm * .6);
  const smokeX = hx + .068 * .42, smokeY = meadow(hx) - .03 + .075 + .058 * (1 - .42 * .068 / .09) + .018, boltX = hw * .35;
  function scene(x, y, ci, cj) {
    const m = meadow(x);
    let o;
    if (y >= LF) {
      o = far(x, y);
      if (o[1] === 1 && night > .2) { const hs = h2(ci, cj); if (hs < .016 * (1 - cloud)) o = [mul([.85, .88, 1], (.25 + .45 * (.5 + .5 * Math.sin(T * (1 + hs * 90) + hs * 400))) * night), 3]; }
    } else o = y >= m ? lake(x, y, ci, cj) : grass(x, y, ci, cj);
    for (const t of [bush(x, y, -hw * .8, .085, .075), bush(x, y, -hw * .52, .06, .05), pine(x, y, hx - .165, .18, .04), pine(x, y, hx - .105, .25, .05),
      chalet(x, y), pine(x, y, hw - .09, .21, .045), pine(x, y, hw - .025, .31, .06)]) if (t) o = t;
    if (sa > .05) for (let i = 0; i < 7; i++) {
      const life = fract(T * .07 + i / 7), rr = .006 + .028 * life, a = (1 - life) * sa;
      const dd = Math.hypot(x - smokeX - life * (.03 + .22 * wind) - .012 * Math.sin(T * .8 + i * 2), (y - smokeY - life * .16) * 1.3);
      if (dd < rr) o = [mix(o[0], mul([.82, .84, .88], Math.max(lightI, .45)), a * .65 * ss(rr, rr * .4, dd)), a > .35 ? 28 : o[1]];
    }
    { // light shafts from the sun
      const dx = x - sunP[0], dy = y - sunP[1], ang = Math.atan2(dy, dx);
      const ry = Math.pow(.5 * noise(ang * 9, T * .07) + .5 * noise(ang * 23, T * .05 + 3), 2.5) * 2.2;
      const k = ry * Math.exp(-Math.hypot(dx, dy) * 1.3) * ss(.02, -.08, dy) * sunP[2] * (1 - cloud * .9) * (1 - fog * .6) * .22;
      o = [add(o[0], mul(mix([1, .6, .3], [1, .9, .65], ss(0, .35, elev)), k)), o[1]];
    }
    if (rain > .01) {
      const rc = Math.floor(ci + cj * slant * .5), sp = (16 + storm * 9) * (.8 + .4 * h1(rc)), yy = (cj + T * sp) / (6 + 5 * h1(rc + 2));
      if (h2(rc, Math.floor(yy)) < rain * .18 && fract(yy) < .3) o = [add(mul([.6, .72, .88], .5 + .5 * lightI), [.05, .05, .05]), 13];
    }
    if (snow > .01) for (let L = 0; L < 2; L++) {
      const g = 3 + L, colv = h1(Math.floor(ci / g) + L * 7);
      const qx = ci + Math.sin(T * .6 + cj * .12 + L * 2 + colv * 6) * 1.6 + T * wind * 3, qy = cj + T * (2.2 + L * 1.8) * (.7 + .6 * colv) + colv * 40;
      const ix = Math.floor(qx / g), iy = Math.floor(qy / g);
      if (h2(ix + L * 13, iy + L * 13) < snow * .42 && qx - ix * g < 1 && qy - iy * g < 1) o = [mul([.93, .96, 1], (.6 + .4 * lightI) * (.78 + .22 * L)), 14];
    }
    if (storm > .5 && y > LF + .06) { // a still frame of the app's lightning
      const bx = boltX + .07 * (fbm(y * 8, boltX * 10) - .5) + .015 * Math.sin(y * 45);
      if (Math.abs(x - bx) < cw * .8) o = [[.86, .82, .95], 16];
    }
    if (fog > .01) {
      let f = fog * (.35 + .65 * fbm(x * 2.5 + T * .04, y * 9)) * (y > m ? 1 : .55) * ss(LF + .25, LF - .05, y);
      if (o[1] === 11 || o[1] === 22 || o[1] === 29) f *= .6;
      o = [mix(o[0], mul([.74, .78, .82], lightI), f * .8), f > .5 && o[1] <= 7 && o[1] !== 3 && o[1] !== 4 ? 21 : o[1]];
    }
    return o;
  }

  // ---------- pass 1: one scene sample per cell ----------
  const N = cols * rows, C = new Array(N), K = new Array(N);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const cj = rows - 1 - j; // the shader's cell.y counts up from the bottom
    const o = scene((i + .5) * cw - hw, Y0 + (cj + .5) * ch, i, cj);
    C[j * cols + i] = o[0]; K[j * cols + i] = o[1];
  }

  // ---------- pass 2: tile + glyph per cell ----------
  const at = (i, j) => clamp(j, 0, rows - 1) * cols + clamp(i, 0, cols - 1);
  const dc = new DrawContext();
  dc.size = new Size(W, H); dc.opaque = true; dc.respectScreenScale = true;
  dc.setFillColor(new Color("#030508")); dc.fillRect(new Rect(0, 0, W, H));
  dc.setFont(Font.boldMonospacedSystemFont(fs)); dc.setTextAlignedCenter();
  const px = W / cols, py = H / rows;
  const HUD = fam === "small" ? [W * .8, H * .62] : fam === "large" ? [W * .55, H * .36] : [W * .45, H * .8];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const n = j * cols + i, k = K[n], col = C[n], cj = rows - 1 - j;
    let v = clamp(Math.max(col[0], col[1], col[2]) * expo, 0, .999);
    const hs = fract(Math.sin(i * 12.9898 + cj * 78.233) * 43758.5453);
    if (DITHER.has(k)) v = clamp(v + (hs - .5) * .16, 0, .999);
    let g = POOLS[k][Math.floor(v * 12)];
    if (k === 13) g = slant > .2 ? "/" : "|";
    if ((k === 27 || k === 24) && K[at(i, j - 1)] !== k) { // ridgeline: follow the real slope, not the cell staircase
      const x = (i + .5) * cw - hw, f = k === 27 ? mNear : mFar, s = (f(x + cw) - f(x - cw)) / 2 / ch;
      g = Math.abs(s) < .35 ? "-" : Math.abs(s) > 3 ? "|" : s > 0 ? "/" : "\\";
      v = Math.min(1, v + .25);
    } else if (EDGE.has(k)) {
      const r = K[at(i + 1, j)] !== k, l = K[at(i - 1, j)] !== k, u = K[at(i, j - 1)] !== k, dn = K[at(i, j + 1)] !== k, e = r + l + u + dn;
      if (e > 0 && e < 3) {
        const nx = r - l, ny = u - dn;
        g = Math.abs(nx) > Math.abs(ny) * 1.5 ? "|" : Math.abs(ny) > Math.abs(nx) * 1.5 ? "-" : nx * ny > 0 ? "\\" : nx * ny < 0 ? "/" : g;
        v = Math.min(1, v + .15);
      }
    }
    const st = STIPPLE[k];
    if (st && hs > st[0] + st[1] * v) g = " ";
    let bl = [0, 0, 0]; // glow from lit windows, sun, moon and bright water
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      if (!a && !b) continue;
      const m = at(i + a, j + b), c2 = K[m], t = C[m];
      const w = (c2 === 16 || c2 === 4 || (c2 >= 17 && c2 <= 20)) ? 1 : (c2 === 6 || c2 === 12) && Math.max(t[0], t[1], t[2]) > .75 ? .5 : 0;
      if (w) bl = add(bl, mul(t, w));
    }
    for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) { const m = at(i + a, j + b); if (K[m] === 16 || K[m] === 4) bl = add(bl, mul(C[m], .5)); }
    bl = mul(bl, .072);
    let c = mul(col, lerp(1, expo, .45) * 1.6);
    const lu = c[0] * .299 + c[1] * .587 + c[2] * .114;
    c = c.map(t => Math.max(0, lu + (t - lu) * 1.25));
    const vig = .72 + .28 * ss(.95, .3, Math.hypot(((i + .5) / cols - .5) * 1.15, (j + .5) / rows - .5));
    const hud = 1 - .82 * (1 - ss(.55, 1.1, Math.hypot((i + .5) * px / HUD[0], (j + .5) * py / HUD[1]))); // darken behind the readout
    const f = vig * hud, glow = k === 16 || k === 4 ? .1 : 0;
    dc.setFillColor(new Color(hex(mul(add(mul(c, .34 + glow), bl), f))));
    dc.fillRect(new Rect(i * px + .1, j * py + .1, px - .2, py - .2));
    if (g !== " ") {
      dc.setTextColor(new Color(hex(mul(add(add(mul(c, 1.12 + glow), [.03, .03, .03]), bl), f))));
      dc.drawTextInRect(g, new Rect(i * px - 1, j * py - fs * .1, px + 2, py + fs * .3));
    }
  }

  // ---------- readout, as native text so it stays sharp ----------
  const widget = new ListWidget();
  widget.backgroundImage = dc.getImage();
  widget.setPadding(12, 14, 12, 14);
  const ink = new Color("#e8eef8"), soft = new Color("#e8eef8", .7);
  const line = (s, font, color) => { const t = widget.addText(s); t.font = font; t.textColor = color; t.lineLimit = 1; t.minimumScaleFactor = .6; t.shadowColor = new Color("#030508", .9); t.shadowRadius = 3; t.shadowOffset = new Point(0, 0); };
  line(place.name, Font.boldMonospacedSystemFont(12), soft);
  line(`${temp}°`, Font.heavyMonospacedSystemFont(fam === "small" ? 32 : fam === "large" ? 46 : 38), ink);
  line(LABEL[kind], Font.boldMonospacedSystemFont(12), ink);
  if (fam !== "small") line(`H ${Math.round(d.daily.temperature_2m_max[0])}°  L ${Math.round(d.daily.temperature_2m_min[0])}°`, Font.mediumMonospacedSystemFont(10), soft);
  widget.addSpacer();
  widget.url = `${APP_URL}?city=${encodeURIComponent(place.name)}&lat=${place.latitude}&lon=${place.longitude}`;
  return widget;
}

let widget;
try {
  const geo = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(CITY)}&count=1&language=en&format=json`);
  if (!geo.results || !geo.results.length) throw new Error(`City not found: ${CITY}`);
  const place = geo.results[0];
  const d = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto&forecast_days=1`);
  widget = build(place, d);
} catch (e) {
  widget = new ListWidget();
  widget.backgroundColor = new Color("#030508");
  const t = widget.addText(`Weather Globe\n${e.message || "Could not load the weather."}`);
  t.font = Font.mediumMonospacedSystemFont(11); t.textColor = new Color("#e8eef8", .8);
  widget.url = APP_URL;
}
widget.refreshAfterDate = new Date(Date.now() + 20 * 60 * 1000);
if (config.runsInWidget) Script.setWidget(widget);
else await (fam === "small" ? widget.presentSmall() : fam === "large" ? widget.presentLarge() : widget.presentMedium());
Script.complete();
