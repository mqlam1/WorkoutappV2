import { useEffect, useId, useRef } from "react";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";

// Stops the screen from auto-locking while `active` is true — a locked screen
// backgrounds the app, which pauses every timer mid-workout. Expo's own
// useKeepAwake holds the lock for as long as a component is mounted, which
// would also keep the screen on at setup and completion screens.
export function useKeepAwakeWhile(active: boolean) {
  const id = useId();
  const runRef = useRef(0);

  useEffect(() => {
    if (!active) return;
    // A fresh tag each time, so a late release from the previous run can't
    // cancel this one.
    runRef.current += 1;
    const tag = `${id}-${runRef.current}`;
    // best-effort (e.g. a browser without wake lock support); the timer
    // itself works either way
    const activation = activateKeepAwakeAsync(tag).catch(() => {});
    return () => {
      activation.then(() => deactivateKeepAwake(tag)).catch(() => {});
    };
  }, [active, id]);
}
