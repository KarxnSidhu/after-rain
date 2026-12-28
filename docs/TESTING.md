# First-run checks
Check steering, braking via drift, jumping, holding two inputs, single scoring, edge recovery, finish, instant restart, persistence and background pause. Check arc continuity and render-rate independence. Inspect wide and touch layouts. Report simulated and real-device measurements separately.

## 0.1.0 evidence

- The Node suite covers both bends, scoring, rail impacts, timekeeping, identical input traces at four display rates, UI identifiers, storage errors and ghost interpolation.
- Chrome with WebGL disabled ran the Canvas version from the title to the finish in 18.02 s with 300 points, two tricks and one rail hit. Reload retained the record. Checked ghost replay, restart, pause and menu return.
- An offline rendering check used exported scene geometry and camera transforms, the road and sky shaders and approximations of stock materials. This covers composition and reflection placement only.
- Still to check on hardware are WebGL 2 in a real browser, phone multitouch, frame pacing, audio balance and thermal behaviour on repeated runs.

## Sunset Descent 0.2

- The 13 Node checks include steering signs across nine bends, trick and gate scoring, boost reset, identical simulated input traces at 30/60/120/144 Hz, timer behaviour, UI bindings and storage failures. In a simulated run, steering every 150 ms while tucking cleared 18 in 31.03 seconds. Tuck without steering cleared eight and failed to qualify.
- Chrome preview in simulated 844 by 390 and 390 by 844 frames showed the same landscape stage. Clicked the on-screen controls to finish in 45.70 game seconds with nine gates, one trick and one rail contact. Retry reset progress. The preview host showed variable frame pacing and stalls. A stall triggered a pause mid-run. Removed time-based pause after that test. Blur, rotation and background pause remain.
- An offline pose check exercised 240 samples. Still to measure on physical devices are GPU acceleration, input latency, native orientation lock, multitouch and the mix through phone speakers.
