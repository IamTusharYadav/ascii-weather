// Checks the sun/moon maths in index.html against known events. usage: node astro-check.js
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/index.html", "utf8");
const code = src.slice(src.indexOf("const RAD=Math.PI/180"), src.indexOf("function step("));
const { astro, RAD } = new Function(code + "return {astro,RAD};")();
const deg = r => r / RAD, near = (a, b, tol, what) => assert(Math.abs(a - b) <= tol, `${what}: ${a.toFixed(3)} vs ${b}`);

// Total solar eclipse over Dallas, 2024-04-08 18:42 UTC: sun and moon in the same place, new moon.
let a = astro(Date.UTC(2024, 3, 8, 18, 42), 32.78, -96.8);
near(deg(a.sAlt), 64, 2, "eclipse sun altitude");
near(deg(a.mAlt), deg(a.sAlt), 1.5, "eclipse moon altitude");
near(a.mx, a.sx, .045, "eclipse moon x"); // ~1 deg low-precision moon, no parallax, magnified in azimuth near the zenith
assert(a.phase < .03 || a.phase > .97, `eclipse phase ${a.phase}`);

// Full moon, 2024-04-23 23:49 UTC.
near(astro(Date.UTC(2024, 3, 23, 23, 49), 50.56, 9.68).phase, .5, .02, "full moon phase");

// Fulda at solar noon on the June solstice: due south (centre) at 90 - 50.56 + 23.44 = 62.9 degrees.
a = astro(Date.UTC(2024, 5, 20, 11, 21), 50.56, 9.68);
near(deg(a.sAlt), 62.9, 1, "solstice noon altitude");
near(a.sx, 0, .03, "solstice noon x");

// Sunrise side: the morning sun is on the left north of the equator, on the right south of it.
assert(astro(Date.UTC(2024, 5, 20, 5, 0), 50.56, 9.68).sx < -.5, "Fulda morning sun left");
assert(astro(Date.UTC(2024, 5, 20, 22, 0), -33.87, 151.21).sx > .5, "Sydney morning sun right");
console.log("astro ok");
