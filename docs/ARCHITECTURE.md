# Sunset Descent

TypeScript modules build to a static Vite site. The race runs at 120 Hz. Road position uses metres, heading uses radians and speed uses m/s. Positive offset goes toward the ocean. Stations along the same arc supply physics, the camera, gates and crests. Every frame drains up to 150 ms of elapsed simulation time to bound catch-up after stalls. Inputs have timestamps, each pointer has its own capture and jump is queued once.

The Canvas 2D renderer projects world samples into a banked camera. The art layers use a shared parallax panorama, six painted sprites, procedural FastNoise Lite wetness and a vector character drawn from joint positions. Distant stations are grouped. A sustained low frame rate reduces backing resolution, scenery density and effects without changing the simulation. Camera movement, reflections and ghost rendering are optional.

One landscape stage contains the canvas, HUD and controls. CSS rotates the stage in portrait and native fullscreen orientation locking is attempted on compatible touch devices.
