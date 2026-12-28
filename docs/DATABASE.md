# Local records
Store versioned course best and compact timed poses only on this device. Validate and handle missing, corrupt or blocked browser storage. Keep a valid record through retry. No account.

The localStorage key is `larptech.after-rain.sunset.2`. The value is JSON with elapsed seconds and an array of poses sampled at 30 Hz plus a finish sample. Each pose carries course distance, lateral offset, speed, steering, slide, elevation above the road and trick progress. Clearing site data removes the record. When storage is blocked, the best time lasts only for the page session.

Only qualifying runs are eligible. The shorter 0.1 course used a separate key. Leave that record untouched and never compare its time with a 900 m time.
