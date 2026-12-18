// Shared, dependency-free call ownership / timer rules.
//
// Multi-device protocol (coordinated with the backend):
//   deviceId                  stable per-install id sent in socket auth and
//                             in call invite / accept / signal payloads
//   call:answered-elsewhere   another device of the same user answered first
//   call:record-updated       the persisted call record (incl. duration)
//                             changed; clients refresh call history
// Ownership fields are read defensively under several names so an older
// backend that sends none of them keeps the legacy single-device behaviour
// (no owner id => this device may run media).

const CONNECTED_CALL_STATUSES = Object.freeze([
  'accepted',
  'answered',
  'connected',
  'in_call',
  'in-call',
  'active',
  'ongoing',
]);

const PASSIVE_CALL_STATUS = 'answered_elsewhere';

const normalizeCallStatus = (status) => {
  const value = String(status || '').trim().toLowerCase();
  if (CONNECTED_CALL_STATUSES.includes(value)) return 'accepted';
  if (value === 'answered-elsewhere' || value === 'answered_on_another_device') {
    return PASSIVE_CALL_STATUS;
  }
  return value;
};

const isConnectedCallStatus = (status) =>
  CONNECTED_CALL_STATUSES.includes(String(status || '').trim().toLowerCase());

const isPassiveCall = (call) => Boolean(
  call && (
    call.passive === true
    || call.answeredElsewhere === true
    || normalizeCallStatus(call.status) === PASSIVE_CALL_STATUS
  ),
);

// The device allowed to run media for this call, as far as this client knows.
// For an outgoing call that is the initiating (caller) device; for an incoming
// call it is the answering device. Returns null when the backend has not
// named an owner (legacy behaviour: the local device owns the call).
const callOwnerDeviceId = (call) => {
  if (!call) return null;
  const explicit = call.ownerDeviceId || call.owningDeviceId || null;
  if (explicit) return String(explicit);
  if (call.direction === 'outgoing') {
    const caller = call.callerDeviceId || call.initiatorDeviceId || null;
    return caller ? String(caller) : null;
  }
  const answerer = call.answeredByDeviceId || call.answererDeviceId || null;
  return answerer ? String(answerer) : null;
};

const isCallOwner = (call, deviceId) => {
  if (!call || isPassiveCall(call)) return false;
  const owner = callOwnerDeviceId(call);
  if (!owner) return true;
  if (!deviceId) return false;
  return owner === String(deviceId);
};

// True when an accepted/answered payload means a *different* device of the
// receiver answered, so this device must stop ringing and stay passive.
// The initiating device is never passive: for the caller, an answer by the
// receiver's device is exactly the normal connected transition.
const answeredOnAnotherDevice = (currentCall, payload, deviceId) => {
  const merged = { ...(payload || {}), ...(currentCall || {}) };
  if (merged.direction === 'outgoing') return false;
  const answeredBy = payload?.answeredByDeviceId || payload?.answererDeviceId
    || payload?.ownerDeviceId || merged.answeredByDeviceId
    || merged.answererDeviceId || null;
  if (!answeredBy || !deviceId) return false;
  return String(answeredBy) !== String(deviceId);
};

// Anchor for the in-call counter: prefer the server/accept timestamp so the
// counter survives re-renders, minimise/restore and status alias changes
// without restarting at zero.
const callConnectedAtMs = (call) => {
  if (!call) return null;
  const candidates = [
    call.acceptedAt, call.answeredAt, call.connectedAt, call.startedAt,
    call.started_at, call.answered_at,
  ];
  for (const candidate of candidates) {
    if (candidate == null || candidate === '') continue;
    const ms = typeof candidate === 'number'
      ? (candidate > 1e12 ? candidate : candidate * 1000)
      : Date.parse(candidate);
    if (Number.isFinite(ms) && ms > 0) return ms;
  }
  return null;
};

const elapsedCallSeconds = (call, nowMs = Date.now(), fallbackStartMs = null) => {
  const anchor = callConnectedAtMs(call) ?? fallbackStartMs;
  if (!anchor) return 0;
  return Math.max(0, Math.floor((nowMs - anchor) / 1000));
};

const callRecordDurationSeconds = (record) => {
  if (!record) return null;
  const direct = record.durationSeconds ?? record.duration_seconds
    ?? record.talkDurationSeconds ?? record.talk_duration_seconds
    ?? record.duration;
  const seconds = Number(direct);
  if (Number.isFinite(seconds) && seconds > 0) return Math.round(seconds);
  const start = callConnectedAtMs(record);
  const endRaw = record.endedAt ?? record.ended_at ?? record.completedAt;
  const end = typeof endRaw === 'number'
    ? (endRaw > 1e12 ? endRaw : endRaw * 1000)
    : Date.parse(endRaw || '');
  if (start && Number.isFinite(end) && end > start) {
    return Math.round((end - start) / 1000);
  }
  return Number.isFinite(seconds) ? 0 : null;
};

module.exports = {
  CONNECTED_CALL_STATUSES,
  PASSIVE_CALL_STATUS,
  answeredOnAnotherDevice,
  callConnectedAtMs,
  callOwnerDeviceId,
  callRecordDurationSeconds,
  elapsedCallSeconds,
  isCallOwner,
  isConnectedCallStatus,
  isPassiveCall,
  normalizeCallStatus,
};
