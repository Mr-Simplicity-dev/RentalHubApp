package com.rentalhubng

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ActivityInfo
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.WindowManager
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.uimanager.ViewManager
import com.oney.WebRTCModule.WebRTCModule

class RentalHubAudioRouteModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
  private var listening = false
  private var previousVoiceMode: Int? = null
  private val interruptionHandler = Handler(Looper.getMainLooper())
  private var watchingCalls = false
  private var lastInterruption = "idle"
  private var guardedAudio = ""
  private var guardedCamera = ""
  private var guardedScreen = ""
  // True only while video is on screen (JS decides: local/remote/group
  // video or screen share, foreground, connected). Audio never sets it,
  // so earpiece/loudspeaker audio can still dim/off with the mic running.
  @Volatile private var videoScreenAwake = false
  @Volatile private var callActive = false
  private fun applyVideoScreenAwake() {
    val activity = MainActivity.currentInstance() ?: return
    activity.runOnUiThread {
      try {
        if (videoScreenAwake) activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        else activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      } catch (_: Exception) {}
    }
  }
  // Proximity blanks at the ear for audio only; video must never blank.
  private fun applyProximity(route: String) {
    val earpiece = route == "earpiece"
    RentalHubCallService.setProximity(reactApplicationContext, earpiece && !videoScreenAwake)
  }
  private fun protectMedia(state: String) {
    if (state == "idle") return
    try {
      val rtc = reactApplicationContext.getNativeModule(WebRTCModule::class.java) ?: return
      if (guardedScreen.isNotEmpty()) rtc.mediaStreamTrackSetEnabled(-1, guardedScreen, false)
      if (state == "held") {
        if (guardedAudio.isNotEmpty()) rtc.mediaStreamTrackSetEnabled(-1, guardedAudio, false)
        if (guardedCamera.isNotEmpty()) rtc.mediaStreamTrackSetEnabled(-1, guardedCamera, false)
      }
    } catch (_: Exception) {}
  }
  private fun interruptionState(): String = when (audio.mode) {
    AudioManager.MODE_IN_CALL -> "held"
    AudioManager.MODE_RINGTONE -> "ringing"
    else -> "idle"
  }
  private val interruptionPoll = object : Runnable {
    override fun run() {
      if (!watchingCalls) return
      val state = interruptionState()
      if (state != lastInterruption) {
        lastInterruption = state
        protectMedia(state)
        try {
          reactApplicationContext.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit("RentalHubCallInterruption", state)
        } catch (_: Exception) {}
      }
      interruptionHandler.postDelayed(this, 250)
    }
  }

  private val audioDeviceCallback = object : AudioDeviceCallback() {
    override fun onAudioDevicesAdded(addedDevices: Array<out AudioDeviceInfo>?) {
      emitState()
    }

    override fun onAudioDevicesRemoved(removedDevices: Array<out AudioDeviceInfo>?) {
      emitState()
    }
  }

  private val scoReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
      emitState()
    }
  }

  init {
    try {
      audio.registerAudioDeviceCallback(audioDeviceCallback, null)
      context.registerReceiver(scoReceiver, IntentFilter(AudioManager.ACTION_SCO_AUDIO_STATE_UPDATED))
      listening = true
    } catch (_: Exception) {
      listening = false
    }
  }

  override fun getName() = "RentalHubAudioRoute"

  @ReactMethod fun addListener(eventName: String) {}
  @ReactMethod fun removeListeners(count: Int) {}

  @ReactMethod
  fun watchCallInterruptions(enabled: Boolean, promise: Promise) {
    interruptionHandler.post {
      interruptionHandler.removeCallbacks(interruptionPoll)
      watchingCalls = enabled
      lastInterruption = interruptionState()
      if (enabled) protectMedia(lastInterruption)
      if (enabled) interruptionHandler.post(interruptionPoll)
      promise.resolve(lastInterruption)
    }
  }

  @ReactMethod
  fun setCallMediaTracks(audioId: String, cameraId: String, screenId: String) {
    interruptionHandler.post {
      guardedAudio = audioId
      guardedCamera = cameraId
      guardedScreen = screenId
      if (watchingCalls) protectMedia(interruptionState())
    }
  }

  @ReactMethod
  fun setVideoScreenAwake(enabled: Boolean) {
    videoScreenAwake = enabled
    applyVideoScreenAwake()
    // Upgrade to video releases proximity blanking; downgrade to audio
    // on the earpiece restores it. Route itself is untouched. Only while
    // a call is active, so releasing after the call cannot restart the
    // foreground service.
    if (callActive) applyProximity(routeState().getString("route") ?: "earpiece")
  }

  @ReactMethod
  fun setSharedScreenOrientation(enabled: Boolean, promise: Promise) {
    val activity = MainActivity.currentInstance()
    if (activity == null) { promise.resolve(false); return }
    activity.runOnUiThread {
      activity.requestedOrientation = if (enabled) ActivityInfo.SCREEN_ORIENTATION_SENSOR else ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
      promise.resolve(true)
    }
  }

  private fun outputDevices(): Array<AudioDeviceInfo> {
    return try {
      audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS)
    } catch (_: Exception) {
      emptyArray()
    }
  }

  private fun isBluetoothAvailable(): Boolean {
    if (audio.isBluetoothScoOn) return true
    return outputDevices().any { device ->
      device.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO ||
        device.type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP ||
        (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
          (device.type == AudioDeviceInfo.TYPE_BLE_HEADSET || device.type == AudioDeviceInfo.TYPE_BLE_SPEAKER))
    }
  }

  private fun isWiredAvailable(): Boolean {
    return outputDevices().any { device ->
      device.type == AudioDeviceInfo.TYPE_WIRED_HEADSET ||
        device.type == AudioDeviceInfo.TYPE_WIRED_HEADPHONES ||
        device.type == AudioDeviceInfo.TYPE_USB_HEADSET ||
        device.type == AudioDeviceInfo.TYPE_USB_DEVICE
    }
  }

  private fun routeState(supported: Boolean = true): WritableMap {
    val available = Arguments.createArray()
    available.pushString("earpiece")
    available.pushString("speaker")
    if (isBluetoothAvailable()) available.pushString("bluetooth")
    if (isWiredAvailable()) available.pushString("wired")

    val route = when {
      audio.isBluetoothScoOn || outputDevices().any { it.type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP } -> "bluetooth"
      isWiredAvailable() -> "wired"
      audio.isSpeakerphoneOn -> "speaker"
      else -> "earpiece"
    }

    return Arguments.createMap().apply {
      putString("route", route)
      putArray("available", available)
      putBoolean("supported", supported)
    }
  }

  private fun emitState() {
    try {
      reactApplicationContext.runOnUiQueueThread {
        try {
          reactApplicationContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit("RentalHubAudioRouteChanged", routeState())
        } catch (_: Exception) {}
      }
    } catch (_: Exception) {}
  }

  @ReactMethod
  fun prepareVoiceAudio(promise: Promise) {
    try {
      if (interruptionState() != "idle") { promise.resolve(false); return }
      if (previousVoiceMode == null) previousVoiceMode = audio.mode
      // Use Android's communication audio path, which supports voice echo/noise
      // processing, rather than the normal media playback path.
      audio.mode = AudioManager.MODE_IN_COMMUNICATION
      callActive = true
      RentalHubCallService.start(reactApplicationContext, routeState().getString("route") == "earpiece" && !videoScreenAwake)
      promise.resolve(true)
    } catch (_: Exception) { promise.resolve(false) }
  }

  @ReactMethod
  fun getState(promise: Promise) {
    promise.resolve(routeState(listening))
  }

  @ReactMethod
  fun setRoute(route: String, promise: Promise) {
    try {
      if (interruptionState() != "idle") {
        promise.reject("PHONE_CALL_ACTIVE", "The phone call is using the audio output.")
        return
      }
      when (route) {
        "speaker" -> {
          try { audio.stopBluetoothSco() } catch (_: Exception) {}
          audio.isBluetoothScoOn = false
          audio.isSpeakerphoneOn = true
        }
        "earpiece", "wired" -> {
          audio.isSpeakerphoneOn = false
          audio.isBluetoothScoOn = false
          try { audio.stopBluetoothSco() } catch (_: Exception) {}
        }
        "bluetooth" -> {
          if (!isBluetoothAvailable()) {
            promise.reject("NO_BLUETOOTH_DEVICE", "Connect a Bluetooth audio device first.")
            return
          }
          audio.isSpeakerphoneOn = false
          try { audio.startBluetoothSco() } catch (_: Exception) {}
          audio.isBluetoothScoOn = true
        }
        else -> {
          promise.reject("UNKNOWN_ROUTE", "Unsupported audio route.")
          return
        }
      }
      emitState()
      applyProximity(route)
      promise.resolve(routeState())
    } catch (error: Exception) {
      promise.reject("AUDIO_ROUTE_FAILED", error.message)
    }
  }

  @ReactMethod
  fun restore(promise: Promise) {
    try {
      videoScreenAwake = false
      callActive = false
      applyVideoScreenAwake()
      RentalHubCallService.stop(reactApplicationContext)
      if (interruptionState() != "idle") { promise.resolve(routeState()); return }
      audio.isSpeakerphoneOn = false
      audio.isBluetoothScoOn = false
      try { audio.stopBluetoothSco() } catch (_: Exception) {}
      previousVoiceMode?.let { previous ->
        if (audio.mode == AudioManager.MODE_IN_COMMUNICATION) audio.mode = previous
      }
      previousVoiceMode = null
      promise.resolve(routeState())
    } catch (error: Exception) {
      promise.reject("AUDIO_ROUTE_FAILED", error.message)
    }
  }

  override fun onCatalystInstanceDestroy() {
    videoScreenAwake = false
    callActive = false
    applyVideoScreenAwake()
    RentalHubCallService.stop(reactApplicationContext)
    watchingCalls = false
    interruptionHandler.removeCallbacks(interruptionPoll)
    try {
      previousVoiceMode?.let { previous ->
        if (interruptionState() == "idle" && audio.mode == AudioManager.MODE_IN_COMMUNICATION) audio.mode = previous
      }
      previousVoiceMode = null
      if (listening) {
        audio.unregisterAudioDeviceCallback(audioDeviceCallback)
        reactApplicationContext.unregisterReceiver(scoReceiver)
        listening = false
      }
    } catch (_: Exception) {}
    super.onCatalystInstanceDestroy()
  }
}

class RentalHubAudioRoutePackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
    listOf(RentalHubAudioRouteModule(context))

  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
