# After Rain

A downhill longboard time trial from Veltrix Productions. Find a clean line down 300 metres of rain-washed coast at Cape Aoi. Your quickest run becomes the ghost you chase next time.

![Cape Aoi and its coastal road](public/coast.webp)

## Ride

Start the run and gravity takes over. Use the on-screen buttons on phones. Landscape gives you a wider view into corners.

| Action | Keyboard |
| --- | --- |
| Carve | A / D or left / right arrows |
| Tuck for speed | W or up arrow |
| Slide to slow down | Space, S or down arrow |
| Kickflip | J or X |
| Pause | Escape or P |
| Retry | R |

Slide while steering into a bend, then release to score. A clean kickflip earns 150 points. Jump on the yellow chevrons for 300. Hitting a rail costs speed and cancels a trick in progress. Only elapsed time determines which ghost is saved.

## Development

Use Node 22.18 or 24. Run `npm ci`, then `npm run dev` and open the local address. Run `npm test` for simulation and persistence tests. Use `npm run build` to compile the static site in `dist/`.

WebGL 2 renders the full scene. A Canvas mode uses the same physics on browsers without it. Toggle reflections, reduced motion and ghost racing in settings. The game runs locally in the browser without an account or a leaderboard.

The rider, longboard and terrain are built in code. The sky is an original generated panorama. The fallback title and motion sheet were rendered from this scene. Wheel and spray noises are synthesized while riding. See public/NOTICE.txt for library and font notices.
