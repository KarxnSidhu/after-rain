# After Rain • Sunset Descent

A landscape downhill longboarding game by Larptech.

[Play After Rain](https://after-rain-veltrix.memorablestar16.chatgpt.site)

![Sunset Descent title illustration](public/hero.webp)

## Ride

Clear at least 10 of the 18 cyan gates on the 900 m Cape Aoi course. Aim down the middle to chain boosts. The fastest qualifying time on this browser becomes your ghost.

| Action | Keyboard |
| --- | --- |
| Steer | A / D or left / right |
| Tuck | W or up |
| Slide | Space, S or down |
| Kickflip | J or X |
| Pause | Escape or P |
| Restart | R |

On mobile, turn the device sideways. The on-screen controls support steering with one hand and tricks with the other. A supported mobile browser can enter fullscreen and lock orientation on start. Where the browser declines that request, the stage rotates in portrait to keep the landscape layout.

Release a slide in a bend to turn points into speed. Jump on a yellow launch zone for a crest flip worth 300. Keep away from the rails to protect your streak.

## Development

Use Node 22.18 or 24. Run `npm ci`, then `npm run dev` and open the local address. Run `npm test` for simulation and persistence tests or `npm run build` to compile the static site in `dist/`.

The Canvas renderer projects a curved course, painted scenery and an articulated hand-coded rider. The title illustration, panorama and vegetation atlas are original generated game art. FastNoise Lite produces road textures and verge variation. Wheel, wind, spray and collision sounds use Web Audio. Library and typeface credits are in public/NOTICE.txt.
