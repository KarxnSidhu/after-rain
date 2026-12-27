# First-run checks
Check steering, braking via drift, jumping, holding two inputs, single scoring, edge recovery, finish, instant restart, persistence and background pause. Check arc continuity and render-rate independence. Inspect wide and touch layouts. Report simulated and real-device measurements separately.

## 0.1.0 evidence

- The Node suite covers both bends, scoring, rail impacts, timekeeping, identical input traces at four display rates, UI identifiers, storage errors and ghost interpolation.
- Chrome with WebGL disabled ran the Canvas version from the title to the finish in 18.02 s with 300 points, two tricks and one rail hit. Reload retained the record. Checked ghost replay, restart, pause and menu return.
- An offline rendering check used exported scene geometry and camera transforms, the road and sky shaders and approximations of stock materials. This covers composition and reflection placement only.
- Still to check on hardware are WebGL 2 in a real browser, phone multitouch, frame pacing, audio balance and thermal behaviour on repeated runs.
