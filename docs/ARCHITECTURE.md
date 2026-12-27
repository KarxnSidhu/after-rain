# Runtime contract
Vite, TypeScript and Three.js. World in metres with +Y up, approach along -Z, +X right. One arc-distance road function shared by the renderer, presentation and simulation. The game owns a fixed timestep and snapshots. Rendering reads state and interpolates. Keep the art and sound independent of scoring. No backend.

The entry point selects WebGL 2 when available. The fallback projects road samples onto a Canvas 2D surface and selects poses from a 7 by 5 atlas of 320 px cells. The first two sets of nine poses cover carving and sliding. The last seventeen sample a kickflip. Regenerate the fallback art when changing the rider. The fallback simplifies roadside geometry, elevation and reflections. Both renderers consume identical race and replay state.
