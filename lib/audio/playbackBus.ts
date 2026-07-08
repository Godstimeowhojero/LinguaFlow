/**
 * Global single-playback coordinator.
 *
 * Multiple independent players can be mounted at once (the "Native"/"Slow"
 * speech players and the recorded "You" player in a ListenControls row, and
 * more than one ListenControls on a screen). Without coordination, tapping one
 * while another is playing overlaps audio. Each player registers a `stop`
 * callback via `claimPlayback` right before it starts; claiming stops whichever
 * source was previously active, so at most one thing plays at a time app-wide.
 */
let activeStop: (() => void) | null = null;

/** Take over playback, stopping the previously-active source first. */
export function claimPlayback(stop: () => void): void {
  if (activeStop && activeStop !== stop) activeStop();
  activeStop = stop;
}

/** Deregister `stop` if it's still the active one (e.g. on unmount). */
export function releasePlayback(stop: () => void): void {
  if (activeStop === stop) activeStop = null;
}
