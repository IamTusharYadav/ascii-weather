// Previews scriptable-widget.js in a desktop browser: runs it against canvas shims of the Scriptable
// API with mocked Open-Meteo data, one tile per family/weather/time.
// usage: node widget-preview.js scriptable-widget.js preview.html [families] [kinds] [times]
//   then open preview.html (or: chrome --headless=new --screenshot=out.png --virtual-time-budget=60000 file:///.../preview.html)
const fs = require("fs");
const [, , src, out, famArg = "small,medium,large", kindArg = "clear,partly,cloudy,rain,snow,fog,storm", timeArg = "day,dusk,night"] = process.argv;
const code = fs.readFileSync(src, "utf8");
const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#888;font:12px sans-serif">
<div id="out" style="display:flex;flex-wrap:wrap;gap:14px;padding:14px"></div>
<script>
const CODE = ${JSON.stringify(code)};
const KCODE = {clear:0,partly:2,cloudy:3,rain:63,snow:73,fog:45,storm:95,drizzle:53};
const TIME = {day:"12:00",dusk:"16:50",night:"22:00"};
const AF = Object.getPrototypeOf(async function(){}).constructor;
const run = new AF("args","config","Request","DrawContext","Size","Rect","Point","Color","Font","ListWidget","Script", CODE);
class Size{constructor(w,h){this.width=w;this.height=h}}
class Rect{constructor(x,y,w,h){this.x=x;this.y=y;this.width=w;this.height=h}}
class Point{constructor(x,y){this.x=x;this.y=y}}
class Color{constructor(h,a=1){const n=parseInt(h.slice(1),16);this.css=\`rgba(\${n>>16},\${n>>8&255},\${n&255},\${a})\`}}
const Font=new Proxy({},{get:(_,name)=>s=>({css:\`\${/black|heavy/.test(name)?800:/bold/.test(name)?700:/medium/.test(name)?500:400} \${s}px Consolas,monospace\`})});
let calls=0;
class DrawContext{set size(s){this.cv=document.createElement("canvas");this.cv.width=s.width*3;this.cv.height=s.height*3;this.x=this.cv.getContext("2d");this.x.scale(3,3)}
  setFillColor(c){this.fc=c.css} fillRect(r){calls++;this.x.fillStyle=this.fc;this.x.fillRect(r.x,r.y,r.width,r.height)}
  setFont(f){this.x.font=f.css} setTextColor(c){this.tc=c.css} setTextAlignedCenter(){this.al="center"}
  drawTextInRect(s,r){calls++;const x=this.x;x.fillStyle=this.tc;x.textBaseline="top";x.textAlign=this.al||"left";x.fillText(s,this.al?r.x+r.width/2:r.x,r.y)}
  getImage(){return this.cv}}
class ListWidget{constructor(){this.items=[]}addText(s){const t={s};this.items.push(t);return t}addSpacer(){}setPadding(){}}
async function one(fam,kind,time){
  const W=fam=="small"?[170,170]:fam=="large"?[364,382]:[364,170];
  class Request{constructor(u){this.u=u}async loadJSON(){return /geocoding/.test(this.u)?{results:[{name:"Fulda",latitude:50.55,longitude:9.68}]}:
    {current:{time:"2026-12-05T"+TIME[time],temperature_2m:kind=="snow"?-2:6,weather_code:KCODE[kind],wind_speed_10m:14},
     daily:{temperature_2m_max:[8],temperature_2m_min:[1],sunrise:["2026-12-05T07:00"],sunset:["2026-12-05T17:00"]}}}}
  let w;calls=0;const t0=performance.now();
  await run({widgetParameter:"Fulda"},{widgetFamily:fam,runsInWidget:true},Request,DrawContext,Size,Rect,Point,Color,Font,ListWidget,{setWidget:x=>w=x,complete(){}});
  const ms=Math.round(performance.now()-t0);
  const box=document.createElement("div");box.style.cssText="display:flex;flex-direction:column;gap:4px";
  const el=document.createElement("div");el.style.cssText=\`position:relative;width:\${W[0]}px;height:\${W[1]}px;border-radius:22px;overflow:hidden;background:#000\`;
  if(w.backgroundImage){w.backgroundImage.style.cssText="position:absolute;inset:0;width:100%;height:100%";el.append(w.backgroundImage)}
  const tx=document.createElement("div");tx.style.cssText="position:absolute;left:14px;top:12px;right:14px";
  for(const t of w.items){const d=document.createElement("div");d.textContent=t.s;d.style.cssText=\`font:\${t.font?t.font.css:"12px monospace"};color:\${t.textColor?t.textColor.css:"#fff"};white-space:pre;text-shadow:0 0 3px #030508\`;tx.append(d)}
  el.append(tx);const lab=document.createElement("div");lab.textContent=\`\${fam} \${kind} \${time} · \${calls} draws · \${ms}ms\`;
  box.append(el,lab);document.getElementById("out").append(box);
}
(async()=>{try{for(const f of ${JSON.stringify(famArg.split(","))})for(const t of ${JSON.stringify(timeArg.split(","))})for(const k of ${JSON.stringify(kindArg.split(","))})await one(f,k,t)}
  catch(e){document.body.insertAdjacentHTML("afterbegin","<pre style='color:red;font-size:16px'>"+e.stack+"</pre>")}
  document.title="done"})();
</script>`;
fs.writeFileSync(out, html);
