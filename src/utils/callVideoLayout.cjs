// Pure layout/gesture rules for the in-call video stage: draggable
// picture-in-picture, tap-to-swap, group grid/pin, and when the screen
// must stay awake. Kept dependency-free so scripts can test it directly.

const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));

// Keep the PiP fully inside the stage, clear of the top bar and the
// control footer (topInset/bottomInset reserve those bands).
function clampPipPosition({ x, y, pipWidth, pipHeight, stageWidth, stageHeight, margin = 12, topInset = 0, bottomInset = 0 }) {
  return {
    x: clamp(x, margin, stageWidth - pipWidth - margin),
    y: clamp(y, topInset + margin, stageHeight - pipHeight - bottomInset - margin),
  };
}

// On release the PiP settles into the nearest corner of the usable stage.
function snapPipPosition(position, bounds) {
  const clamped = clampPipPosition({ ...position, ...bounds });
  const { pipWidth, pipHeight, stageWidth, stageHeight, margin = 12, topInset = 0, bottomInset = 0 } = bounds;
  const left = margin;
  const right = Math.max(margin, stageWidth - pipWidth - margin);
  const top = topInset + margin;
  const bottom = Math.max(top, stageHeight - pipHeight - bottomInset - margin);
  return {
    x: Math.abs(clamped.x - left) <= Math.abs(clamped.x - right) ? left : right,
    y: Math.abs(clamped.y - top) <= Math.abs(clamped.y - bottom) ? top : bottom,
  };
}

// A short, nearly still touch is a tap (swap/pin); anything else is a drag.
function isTapGesture({ dx = 0, dy = 0, durationMs = 0 } = {}) {
  return Math.hypot(dx, dy) <= 10 && durationMs <= 350;
}

// Group grid columns for 1-5 tiles (mesh cap is 5 people).
function gridColumns(tileCount) {
  if (tileCount <= 1) return 1;
  return 2;
}

// Ordered tiles for a group call. Every person in the room gets a tile
// (audio-only people show their avatar), capped at the 5-person mesh.
// `streams` maps person id -> stream-like object with getVideoTracks().
function groupTiles({ people = [], streams = {}, localId = null, localStream = null, localVideoEnabled = false, maxPeople = 5 } = {}) {
  const seen = new Set();
  const tiles = [];
  for (const person of people) {
    const id = Number(person?.id ?? person?.userId);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const isLocal = localId != null && id === Number(localId);
    const stream = isLocal ? localStream : (streams[id] || streams[String(id)] || null);
    const hasVideo = isLocal
      ? Boolean(localVideoEnabled && localStream)
      : Boolean(stream?.getVideoTracks?.().some(track => track.readyState !== 'ended' && track.enabled !== false));
    tiles.push({ id, name: person?.name || person?.full_name || 'Participant', isLocal, stream, hasVideo });
    if (tiles.length >= maxPeople) break;
  }
  // Local person first only when the room list somehow omitted them.
  if (localId != null && !seen.has(Number(localId)) && tiles.length < maxPeople) {
    tiles.unshift({
      id: Number(localId), name: 'You', isLocal: true, stream: localStream,
      hasVideo: Boolean(localVideoEnabled && localStream),
    });
  }
  return tiles;
}

// Screen stays awake for VIDEO only: local camera, remote/group video, or
// screen sharing/viewing, while the call is connected, in the foreground,
// not minimised, not on hold. Audio calls never hold the screen awake, so
// earpiece/loudspeaker audio can still dim/off with the mic running.
function shouldKeepScreenAwake({
  connected = false, foreground = true, minimized = false, onHold = false,
  localVideoEnabled = false, remoteVideo = false, groupVideo = false,
  screenSharing = false, viewingSharedScreen = false,
} = {}) {
  if (!connected || !foreground || minimized || onHold) return false;
  return Boolean(localVideoEnabled || remoteVideo || groupVideo || screenSharing || viewingSharedScreen);
}

module.exports = { clampPipPosition, snapPipPosition, isTapGesture, gridColumns, groupTiles, shouldKeepScreenAwake };
