package com.rentalhubng

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

/**
 * Keeps a RentalHub WebRTC call alive when the screen dims or locks.
 *
 * v2 corrections over the first version handed over on 2026-12-17:
 *  - Proximity screen-off is only held on the earpiece route. On speaker,
 *    Bluetooth, wired headset or a video call the screen must not blank
 *    when a hand passes the sensor.
 *  - Tries microphone|camera foreground-service types and falls back to
 *    microphone only, so a video call keeps its camera in the background
 *    when CAMERA is granted, while a voice-only call (camera not granted)
 *    still starts instead of throwing on Android 14+.
 *  - START_NOT_STICKY: if Android kills the service, it must not resurrect
 *    itself with a "call in progress" notification after the call is over.
 */
class RentalHubCallService : Service() {
  companion object {
    private const val CHANNEL = "rentalhub-call-service"
    private const val NOTIFICATION_ID = 73022
    private const val ACTION_SET_PROXIMITY = "com.rentalhubng.call.SET_PROXIMITY"
    private const val EXTRA_PROXIMITY = "proximity"

    /** Start the service. [earpiece] true only when audio is on the earpiece. */
    fun start(context: Context, earpiece: Boolean) {
      try {
        val intent = Intent(context, RentalHubCallService::class.java)
          .putExtra(EXTRA_PROXIMITY, earpiece)
        ContextCompat.startForegroundService(context, intent)
      } catch (_: Exception) {
        // Foreground-service start can be refused from the background on
        // Android 12+. Never crash the call because of it.
      }
    }

    /** Follow audio-route changes mid-call: proximity only on earpiece. */
    fun setProximity(context: Context, earpiece: Boolean) {
      try {
        val intent = Intent(context, RentalHubCallService::class.java)
          .setAction(ACTION_SET_PROXIMITY)
          .putExtra(EXTRA_PROXIMITY, earpiece)
        context.startService(intent)
      } catch (_: Exception) {
      }
    }

    fun stop(context: Context) {
      try { context.stopService(Intent(context, RentalHubCallService::class.java)) } catch (_: Exception) {}
    }
  }

  private var wakeLock: PowerManager.WakeLock? = null
  private var proximityLock: PowerManager.WakeLock? = null

  override fun onCreate() {
    super.onCreate()
    createChannel()
    val power = getSystemService(Context.POWER_SERVICE) as PowerManager
    wakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "RentalHub:call").apply {
      setReferenceCounted(false)
      acquire(4 * 60 * 60 * 1000L)
    }
    if (power.isWakeLockLevelSupported(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK)) {
      proximityLock = power.newWakeLock(
        PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK, "RentalHub:call-proximity"
      ).apply { setReferenceCounted(false) }
    }
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val pending = PendingIntent.getActivity(
      this, NOTIFICATION_ID,
      Intent(this, MainActivity::class.java)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    val notification = NotificationCompat.Builder(this, CHANNEL)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle("RentalHub call in progress")
      .setContentText("Tap to return to your call")
      .setContentIntent(pending)
      .setSilent(true).setOngoing(true).setOnlyAlertOnce(true)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
      .build()
    if (Build.VERSION.SDK_INT >= 29) {
      try {
        startForeground(
          NOTIFICATION_ID, notification,
          ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE or
            ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA
        )
      } catch (_: Exception) {
        // CAMERA not granted (voice-only call): microphone alone is enough.
        startForeground(
          NOTIFICATION_ID, notification,
          ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
        )
      }
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
    applyProximity(intent?.getBooleanExtra(EXTRA_PROXIMITY, false) == true)
    return START_NOT_STICKY
  }

  private fun applyProximity(earpiece: Boolean) {
    val lock = proximityLock ?: return
    try {
      if (earpiece && !lock.isHeld) lock.acquire(4 * 60 * 60 * 1000L)
      if (!earpiece && lock.isHeld) lock.release()
    } catch (_: Exception) {
    }
  }

  private fun createChannel() {
    if (Build.VERSION.SDK_INT < 26) return
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (manager.getNotificationChannel(CHANNEL) == null) {
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL, "RentalHub calls", NotificationManager.IMPORTANCE_LOW).apply {
          setShowBadge(false); setSound(null, null); enableVibration(false)
          lockscreenVisibility = Notification.VISIBILITY_PRIVATE
        }
      )
    }
  }

  override fun onDestroy() {
    try { if (proximityLock?.isHeld == true) proximityLock?.release() } catch (_: Exception) {}
    try { if (wakeLock?.isHeld == true) wakeLock?.release() } catch (_: Exception) {}
    try {
      if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE)
      else @Suppress("DEPRECATION") stopForeground(true)
    } catch (_: Exception) {}
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null
}
