// Weather Globe home screen widget for the free Scriptable app (iOS).
// Setup: paste this into a new Scriptable script, add a Scriptable widget,
// long-press it > Edit Widget > Script: this one, Parameter: your city (e.g. Fulda).
// Tapping the widget opens the animated Weather Globe app.

const APP_URL = "https://YOUR-GITHUB-USERNAME.github.io/weather-globe/"; // <- change this
const city = ((args.widgetParameter || "").trim()) || "Fulda";

const LABEL = {clear:"Clear",partly:"Partly cloudy",cloudy:"Cloudy",fog:"Foggy",drizzle:"Drizzle",rain:"Rain",snow:"Snow",storm:"Thunderstorm"};
const kindOf = c => c<=1?"clear":c==2?"partly":c==3?"cloudy":(c==45||c==48)?"fog":(c>=51&&c<=57)?"drizzle":((c>=61&&c<=67)||(c>=80&&c<=82))?"rain":((c>=71&&c<=77)||c==85||c==86)?"snow":c>=95?"storm":"cloudy";
const SKY = {clear:[["#4aa3f0","#bfe3fb"],["#0b1430","#2a3a6b"]],partly:[["#6aaee8","#d4e9f6"],["#121c3a","#33406a"]],cloudy:[["#8a9bb0","#d5dde6"],["#1a2030","#3a4356"]],fog:[["#aab4bf","#e4e8ec"],["#262b33","#4a515c"]],drizzle:[["#6f8299","#c3ced9"],["#151b2a","#323a4d"]],rain:[["#55667c","#a9b7c6"],["#10151f","#2a3242"]],snow:[["#a9bed3","#eef3f8"],["#1b2436","#4a5670"]],storm:[["#353d50","#7b8598"],["#07090f","#222838"]]};

async function getJSON(u){ const r = new Request(u); r.timeoutInterval = 15; return await r.loadJSON(); }

const geo = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
if (!geo.results || !geo.results.length) throw new Error("City not found: " + city);
const place = geo.results[0];
const w = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`);
const kind = kindOf(w.current.weather_code), day = w.current.is_day === 1;
const temp = Math.round(w.current.temperature_2m), hi = Math.round(w.daily.temperature_2m_max[0]), lo = Math.round(w.daily.temperature_2m_min[0]);

// ---------- drawing ----------
const fam = config.widgetFamily || "medium";
const [W, H] = fam === "small" ? [170, 170] : fam === "large" ? [364, 382] : [364, 170];
const dc = new DrawContext(); dc.size = new Size(W, H); dc.opaque = true; dc.respectScreenScale = true;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const hex = h => [1,3,5].map(i => parseInt(h.slice(i, i+2), 16));
const mix = (a, b, t) => "#" + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, "0")).join("");
const fill = (c, a = 1) => dc.setFillColor(new Color(c, a));
const poly = (pts, c, a = 1) => { const p = new Path(); p.addLines(pts.map(([x, y]) => new Point(x, y))); p.closeSubpath(); dc.addPath(p); fill(c, a); dc.fillPath(); };
const oval = (x, y, w, h, c, a = 1) => { fill(c, a); dc.fillEllipse(new Rect(x, y, w, h)); };

const [top, bot] = SKY[kind][day ? 0 : 1];
for (let i = 0; i < 60; i++) { fill(mix(top, bot, i / 59)); dc.fillRect(new Rect(0, H * i / 60, W, H / 60 + 1)); }

const r = fam === "small" ? 46 : fam === "large" ? 92 : 60;
const cx = fam === "small" ? W * 0.64 : W * 0.72, cy = fam === "large" ? H * 0.66 : H * 0.7;

if (!day && (kind === "clear" || kind === "partly")) for (let i = 0; i < 40; i++) oval(rnd() * W, rnd() * H * 0.6, 1.6, 1.6, "#ffffff", 0.8);
if (kind === "clear" || kind === "partly" || (!day && kind !== "storm" && kind !== "rain")) {
  const sx = cx + r * 0.75, sy = H * 0.12, sr = r * 0.28;
  oval(sx - sr * 1.8, sy - sr * 1.8, sr * 4.6, sr * 4.6, day ? "#ffe08a" : "#c8d4ff", 0.25);
  oval(sx - sr, sy - sr, sr * 2, sr * 2, day ? "#ffd75e" : "#e9eefb");
}

// island
const snowy = kind === "snow";
poly([[cx - r * 0.82, cy], [cx + r * 0.82, cy], [cx + r * 0.1, cy + r * 1.05]], "#5e4c40");
poly([[cx - r * 0.82, cy], [cx - r * 0.1, cy], [cx + r * 0.1, cy + r * 1.05]], "#6e5a4b");
oval(cx - r, cy - r * 0.26, r * 2, r * 0.56, "#9b6b43");
oval(cx - r, cy - r * 0.42, r * 2, r * 0.5, snowy ? "#f2f5f9" : "#7cc46a");
const gy = cy - r * 0.17;
const house = (x, s, roof) => { fill("#f3e6d0"); dc.fillRect(new Rect(x - s, gy - s * 1.4, s * 2, s * 1.4));
  poly([[x - s * 1.25, gy - s * 1.4], [x + s * 1.25, gy - s * 1.4], [x, gy - s * 2.5]], snowy ? "#f4f6fa" : roof);
  if (!day) { fill("#ffc560"); dc.fillRect(new Rect(x - s * 0.3, gy - s * 1, s * 0.6, s * 0.5)); } };
// church with two towers
const tw = r * 0.09;
[-1, 1].forEach(k => { const x = cx + k * r * 0.16; fill("#efe0c4"); dc.fillRect(new Rect(x - tw, gy - r * 0.62, tw * 2, r * 0.62));
  poly([[x - tw * 1.2, gy - r * 0.62], [x + tw * 1.2, gy - r * 0.62], [x, gy - r * 0.86]], snowy ? "#f4f6fa" : "#4f8a78");
  if (!day) { fill("#ffc560"); dc.fillRect(new Rect(x - tw * 0.35, gy - r * 0.45, tw * 0.7, tw)); } });
fill("#efe0c4"); dc.fillRect(new Rect(cx - r * 0.16, gy - r * 0.34, r * 0.32, r * 0.34));
house(cx - r * 0.5, r * 0.1, "#c0533a"); house(cx + r * 0.48, r * 0.1, "#c0533a");
[[-0.78, 0.36], [-0.3, 0.3], [0.3, 0.28], [0.75, 0.34]].forEach(([x, h]) => {
  const tx = cx + x * r; poly([[tx - r * 0.09, gy + 2], [tx + r * 0.09, gy + 2], [tx, gy - h * r]], snowy ? "#d9ead9" : "#2f7a45"); });

// weather layer
const cloudCol = {clear:"#ffffff",partly:"#ffffff",cloudy:"#e3e7ec",fog:"#e3e7ec",drizzle:"#b8c0ca",rain:"#8f98a5",snow:"#e9edf2",storm:"#5b6170"}[kind];
const cloudN = {clear:0,partly:2,cloudy:4,fog:1,drizzle:3,rain:4,snow:3,storm:4}[kind];
const cloud = (x, y, s) => { const c = day ? cloudCol : mix(cloudCol, "#000000", 0.45);
  oval(x - s, y, s * 1.4, s * 0.9, c); oval(x - s * 0.3, y - s * 0.4, s * 1.3, s * 1.2, c); oval(x + s * 0.4, y, s * 1.2, s * 0.85, c); };
for (let i = 0; i < cloudN; i++) cloud(cx - r * 0.9 + i * r * 0.6, cy - r * (1.25 - (i % 2) * 0.15), r * 0.22);
if (kind === "rain" || kind === "drizzle" || kind === "storm") {
  dc.setStrokeColor(new Color("#d6e6f7", 0.85)); dc.setLineWidth(1.2);
  const n = kind === "drizzle" ? 25 : 55;
  for (let i = 0; i < n; i++) { const x = cx - r * 1.1 + rnd() * r * 2.2, y = cy - r * 1.05 + rnd() * r * 1.0;
    const p = new Path(); p.move(new Point(x, y)); p.addLine(new Point(x - 2, y + 8)); dc.addPath(p); dc.strokePath(); }
}
if (snowy) for (let i = 0; i < 60; i++) oval(cx - r * 1.2 + rnd() * r * 2.4, cy - r * 1.1 + rnd() * r * 1.1, 2.6, 2.6, "#ffffff", 0.95);
if (kind === "storm") { const bx = cx + r * 0.2, by = cy - r * 0.95;
  poly([[bx, by], [bx - 9, by + 18], [bx - 2, by + 18], [bx - 7, by + 34], [bx + 8, by + 12], [bx + 1, by + 12], [bx + 6, by]], "#fff3b0"); }
if (kind === "fog") for (let i = 0; i < 5; i++) { fill("#ffffff", 0.22); dc.fillRect(new Rect(0, H * (0.35 + i * 0.12), W, H * 0.07)); }

// text
const lightInk = !day || kind === "rain" || kind === "storm";
const ink = lightInk ? "#f4f6ff" : "#0f1c2e";
const text = (s, x, y, w, font, a = 1) => { dc.setFont(font); dc.setTextColor(new Color(ink, a)); dc.drawTextInRect(s, new Rect(x, y, w, 60)); };
const pad = 14;
text(place.name, pad, pad, W * 0.6, Font.boldRoundedSystemFont(14));
text(`${temp}°`, pad, pad + 16, W * 0.6, Font.heavyRoundedSystemFont(fam === "small" ? 36 : 42));
text(LABEL[kind], pad, pad + (fam === "small" ? 60 : 68), W * 0.55, Font.semiboldRoundedSystemFont(13));
text(`H ${hi}°  L ${lo}°`, pad, pad + (fam === "small" ? 77 : 85), W * 0.55, Font.mediumRoundedSystemFont(12), 0.75);

const widget = new ListWidget();
widget.backgroundImage = dc.getImage();
widget.url = `${APP_URL}?city=${encodeURIComponent(place.name)}&lat=${place.latitude}&lon=${place.longitude}`;
widget.refreshAfterDate = new Date(Date.now() + 20 * 60 * 1000);
if (config.runsInWidget) Script.setWidget(widget); else await widget.presentMedium();
Script.complete();
