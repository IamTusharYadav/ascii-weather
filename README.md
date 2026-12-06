# ASCII Weather

**Live:** https://weather.tusharyadav.dev/

Live weather for any city, painted as an animated ASCII landscape. A lighthouse on sea cliffs or an
alpine lake, drawn in coloured glyphs, with the real sun and moon position, day/dusk/night light,
and rain, snow, fog or thunderstorms whenever the actual weather has them.

Made by Tushar Yadav, mostly so there is something nice to look at while it rains.

## Features

- Search any city; the last one you picked is remembered.
- Two scenes (Lighthouse, Alpine), switchable from the bottom bar.
- Share a link that opens your city and scene for friends.
- Installable as a home screen app (PWA).
- An iOS home screen widget for the free [Scriptable](https://scriptable.app) app: see
  [`scriptable-widget.js`](scriptable-widget.js) for setup.

Handy URL parameters: `?city=Oslo&lat=59.91&lon=10.75`, `?scene=alpine`, and `?wx=rain&tod=night`
to preview a given weather and time of day.

## How it works

A single `index.html`: a three.js fragment shader paints the scene one sample per character cell,
and a second pass turns each cell into a glyph. Weather comes from the free
[Open-Meteo](https://open-meteo.com) API, with no key and no backend.

## Run and deploy

Open `index.html` through any static file server (for example `npx serve .`).
`deploy.sh` copies the files to the VPS, where Caddy serves them (`weather.caddyfile`).
