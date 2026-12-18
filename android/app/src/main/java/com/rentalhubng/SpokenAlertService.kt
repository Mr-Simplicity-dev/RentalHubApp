package com.rentalhubng

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import org.json.JSONObject
import java.util.ArrayDeque
import java.util.Locale
import java.util.UUID

object SpokenAlerts {
  private const val PREFS = "rentalhub_spoken_alerts"
  private const val SEEN_TTL_MS = 15 * 60 * 1000L

  fun handle(context: Context, data: JSONObject): Boolean {
    if (data.optString("type") != "spoken_alert") return false
    if (!IncomingCalls.owns(context, data)) return true
    val text = data.optString("spokenText").trim()
    if (text.isEmpty()) return true
    val textEn = data.optString("spokenTextEn").trim().ifEmpty { text }
    val language = data.optString("language", "en").trim().lowercase(Locale.US).split('-', '_').firstOrNull() ?: "en"
    val key = data.optString("spokenKey").ifBlank { data.optString("eventId") }.ifBlank { "$language:${text.take(80)}" }
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val now = System.currentTimeMillis()
    if (prefs.getLong("seen:$key", 0L) > now - SEEN_TTL_MS) return true
    val edit = prefs.edit().putLong("seen:$key", now)
    for ((name, value) in prefs.all) {
      if (name.startsWith("seen:") && value is Long && value < now - SEEN_TTL_MS) edit.remove(name)
    }
    edit.apply()
    try {
      SpokenAlertService.speak(context, text, textEn, language)
    } catch (error: Exception) {
      prefs.edit().remove("seen:$key").apply()
      android.util.Log.w("RentalHubSpoken", "Could not start spoken alert", error)
    }
    return true
  }
}

class SpokenAlertService : Service(), TextToSpeech.OnInitListener {
  companion object {
    private const val CHANNEL = "spoken-alerts-service"
    private const val NOTIFICATION_ID = 73021
    private const val EXTRA_TEXT = "text"
    private const val EXTRA_TEXT_EN = "text_en"
    private const val EXTRA_LANGUAGE = "language"

    fun speak(context: Context, text: String, textEn: String, language: String) {
      val intent = Intent(context, SpokenAlertService::class.java)
        .putExtra(EXTRA_TEXT, text)
        .putExtra(EXTRA_TEXT_EN, textEn)
        .putExtra(EXTRA_LANGUAGE, language)
      ContextCompat.startForegroundService(context, intent)
    }
  }

  private data class Speech(val text: String, val textEn: String, val language: String)

  private val queue = ArrayDeque<Speech>()
  private var tts: TextToSpeech? = null
  private var ready = false
  private var speaking = false
  private var wakeLock: PowerManager.WakeLock? = null

  override fun onCreate() {
    super.onCreate()
    createChannel()
    acquireWakeLock()
    tts = TextToSpeech(this, this)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    startForegroundNotification()
    val text = intent?.getStringExtra(EXTRA_TEXT)?.trim().orEmpty()
    if (text.isEmpty()) {
      if (!speaking && queue.isEmpty()) stopSelf()
      return START_NOT_STICKY
    }
    queue.addLast(
      Speech(
        text,
        intent?.getStringExtra(EXTRA_TEXT_EN)?.trim().orEmpty().ifEmpty { text },
        intent?.getStringExtra(EXTRA_LANGUAGE) ?: "en"
      )
    )
    drain()
    return START_NOT_STICKY
  }

  override fun onInit(status: Int) {
    if (status != TextToSpeech.SUCCESS) {
      stopSelf()
      return
    }
    ready = true
    tts?.setSpeechRate(0.92f)
    tts?.setPitch(1.0f)
    if (Build.VERSION.SDK_INT >= 21) {
      tts?.setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ASSISTANCE_ACCESSIBILITY)
          .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
          .build()
      )
    }
    tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
      override fun onStart(utteranceId: String?) {}
      override fun onDone(utteranceId: String?) = finishUtterance()
      @Deprecated("Deprecated in Java")
      override fun onError(utteranceId: String?) = finishUtterance()
      override fun onError(utteranceId: String?, errorCode: Int) = finishUtterance()
    })
    drain()
  }

  private fun drain() {
    if (!ready || speaking) return
    val next = queue.pollFirst()
    if (next == null) {
      stopSelf()
      return
    }
    speaking = true
    val locale = localeFor(next.language)
    val available = tts?.isLanguageAvailable(locale) ?: TextToSpeech.LANG_NOT_SUPPORTED
    val useLocalized = available >= TextToSpeech.LANG_AVAILABLE
    val localeResult = tts?.setLanguage(if (useLocalized) locale else Locale.ENGLISH)
    val text = if (useLocalized && localeResult != null && localeResult >= TextToSpeech.LANG_AVAILABLE) next.text else next.textEn
    val result = tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, UUID.randomUUID().toString())
    if (result == TextToSpeech.ERROR) finishUtterance()
  }

  private fun finishUtterance() {
    speaking = false
    if (queue.isEmpty()) stopSelf() else drain()
  }

  private fun localeFor(language: String): Locale = when (language.lowercase(Locale.US)) {
    "ha" -> Locale("ha", "NG")
    "ig" -> Locale("ig", "NG")
    "yo" -> Locale("yo", "NG")
    else -> Locale.ENGLISH
  }

  private fun createChannel() {
    if (Build.VERSION.SDK_INT < 26) return
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (manager.getNotificationChannel(CHANNEL) == null) {
      val channel = NotificationChannel(CHANNEL, "Amana RentalHub voice alerts", NotificationManager.IMPORTANCE_MIN).apply {
        setShowBadge(false)
        setSound(null, null)
        enableVibration(false)
        lockscreenVisibility = Notification.VISIBILITY_PRIVATE
      }
      manager.createNotificationChannel(channel)
    }
  }

  private fun startForegroundNotification() {
    val intent = Intent(this, MainActivity::class.java)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    val pending = PendingIntent.getActivity(
      this,
      NOTIFICATION_ID,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    val notification = NotificationCompat.Builder(this, CHANNEL)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle("Amana RentalHub voice alert")
      .setContentText("Playing your alert")
      .setContentIntent(pending)
      .setSilent(true)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setPriority(NotificationCompat.PRIORITY_MIN)
      .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
      .build()
    if (Build.VERSION.SDK_INT >= 29) {
      startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
  }

  private fun acquireWakeLock() {
    if (wakeLock?.isHeld == true) return
    val power = getSystemService(Context.POWER_SERVICE) as PowerManager
    wakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "RentalHub:spoken-alert").apply {
      acquire(60_000L)
    }
  }

  private fun releaseWakeLock() {
    try {
      if (wakeLock?.isHeld == true) wakeLock?.release()
    } catch (_: Exception) {
    }
    wakeLock = null
  }

  override fun onDestroy() {
    queue.clear()
    speaking = false
    tts?.stop()
    tts?.shutdown()
    tts = null
    releaseWakeLock()
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null
}
