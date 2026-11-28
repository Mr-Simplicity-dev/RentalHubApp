const resolveCaptureModeSelection = async ({
  currentMode,
  nextMode,
  microphoneGranted,
  requestMicrophonePermission,
}) => {
  if (currentMode === nextMode) {
    return { status: 'unchanged', mode: currentMode, cameraNeedsRemount: false };
  }

  if (nextMode === 'clip' && !microphoneGranted) {
    try {
      const permission = await requestMicrophonePermission();
      if (!permission?.granted) {
        return {
          status: permission?.canAskAgain ? 'denied' : 'blocked',
          mode: currentMode,
          cameraNeedsRemount: false,
        };
      }
    } catch (error) {
      return {
        status: 'request_failed',
        mode: currentMode,
        cameraNeedsRemount: false,
        error,
      };
    }
  }

  return { status: 'selected', mode: nextMode, cameraNeedsRemount: true };
};

const cleanupCameraRecording = ({
  clipTimerRef,
  recordingRef,
  cameraRef,
  recordingCancelledRef,
  clearTimer = clearInterval,
}) => {
  if (clipTimerRef.current !== null) {
    clearTimer(clipTimerRef.current);
    clipTimerRef.current = null;
  }

  if (!recordingRef.current) return null;

  recordingCancelledRef.current = true;
  let stopError = null;
  try {
    cameraRef.current?.stopRecording?.();
  } catch (error) {
    stopError = error;
  } finally {
    recordingRef.current = false;
  }

  return stopError;
};

module.exports = {
  cleanupCameraRecording,
  resolveCaptureModeSelection,
};
