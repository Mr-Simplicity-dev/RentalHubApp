package com.rentalhubng

import android.app.*
import android.content.*
import android.media.AudioAttributes
import android.net.Uri
import android.os.*
import android.view.Gravity
import android.widget.*
import androidx.core.app.NotificationCompat
import androidx.core.app.Person
import androidx.core.graphics.drawable.IconCompat
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import com.google.firebase.messaging.RemoteMessage
import com.google.firebase.messaging.FirebaseMessaging
import expo.modules.notifications.service.ExpoFirebaseMessagingService
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

object IncomingCalls {
  private var ringWakeLock: PowerManager.WakeLock? = null
  @Synchronized fun acquireRingWakeLock(c: Context, ms: Long) { try { if (ringWakeLock?.isHeld != true) ringWakeLock = (c.getSystemService(Context.POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "RentalHub:ringing").apply { setReferenceCounted(false); acquire(ms.coerceIn(1000, 90000)) } } catch (_: Exception) {} }
  @Synchronized fun releaseRingWakeLock() { try { if (ringWakeLock?.isHeld == true) ringWakeLock?.release() } catch (_: Exception) {} ; ringWakeLock = null }
  fun prepareNotifications(finished: (Boolean) -> Unit) {
    try {
      val messaging = FirebaseMessaging.getInstance()
      messaging.setNotificationDelegationEnabled(false).addOnCompleteListener { task ->
        val ready = runCatching { task.isSuccessful && !messaging.isNotificationDelegationEnabled }.getOrDefault(false)
        finished(ready)
      }
    } catch (_: Exception) { finished(false) }
  }
  private const val PREFS = "rentalhub_incoming_calls"
  private const val SUMMARY_CHANNEL = "unread-activity"
  private val SUMMARY_ID = "rentalhub-unread-summary".hashCode()
  const val SUMMARY_ACTION = "com.rentalhubng.OPEN_UNREAD_ACTIVITY"
  private val worker = Executors.newSingleThreadExecutor()
  @Volatile private var active = false
  @Volatile private var activityResumed = false
  @Volatile private var lockedAnswerId: String? = null
  fun lockedAnswer() = lockedAnswerId
  fun clearLockedAnswer(id: String) { if (lockedAnswerId == id) lockedAnswerId = null }
  @Synchronized fun restoreLockedAnswer(c: Context) {
    if (lockedAnswerId != null) return
    val keyguard = c.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
    if (!keyguard.isKeyguardLocked) return
    val data = runCatching { JSONObject(prefs(c).getString("answer", "") ?: "") }.getOrNull()
    if (data != null && valid(c, data)) lockedAnswerId = data.optString("callId")
  }
  private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
  private fun manager(c: Context) = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
  private fun identifier(id: String) = "call:$id".hashCode()
  private fun validId(id: String) = id.matches(Regex("[0-9a-fA-F-]{36}"))
  fun expiry(data: JSONObject): Long {
    val raw = data.optString("expiresAt").trim()
    if (raw.isEmpty()) return 0L
    // Accept ISO-8601 with or without fractional seconds / offset; the old
    // single SSS'Z' pattern silently dropped otherwise-valid calls.
    try { return java.time.Instant.parse(raw).toEpochMilli() } catch (_: Exception) {}
    try { return java.time.OffsetDateTime.parse(raw).toInstant().toEpochMilli() } catch (_: Exception) {}
    for (pattern in listOf("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", "yyyy-MM-dd'T'HH:mm:ss'Z'")) {
      try {
        return java.text.SimpleDateFormat(pattern, java.util.Locale.US)
          .apply { timeZone = java.util.TimeZone.getTimeZone("UTC"); isLenient = false }
          .parse(raw)?.time ?: 0L
      } catch (_: Exception) {}
    }
    return 0L
  }
  fun foreground(c: Context): Boolean {
    val power = c.getSystemService(Context.POWER_SERVICE) as PowerManager
    val keyguard = c.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
    return active && activityResumed && power.isInteractive && !keyguard.isKeyguardLocked
  }
  @Synchronized fun setActivityResumed(c: Context, resumed: Boolean) {
    activityResumed = resumed
    if (!resumed || foreground(c)) setForeground(c, active)
  }
  fun current(c: Context): JSONObject? = try {
    val data = JSONObject(prefs(c).getString("call", "") ?: "")
    if (valid(c, data)) data else null
  } catch (_: Exception) { null }
  fun owns(c: Context, data: JSONObject) = data.optString("receiverId") == prefs(c).getString("user", "") && data.optString("receiverId").isNotEmpty()
  @Synchronized fun configureUnreadSummary(c: Context, enabled: Boolean, template: String) {
    prefs(c).edit().putBoolean("summary_enabled", enabled).putString("summary_template", template.take(600)).apply()
    if (!enabled) manager(c).cancel(SUMMARY_ID)
  }
  @Synchronized fun updateUnreadSummary(c: Context, activity: JSONObject, bodyOverride: String? = null) {
    val prefs = prefs(c)
    if (prefs.getString("user", "").isNullOrEmpty()) return
    val total = activity.optInt("total", -1)
    if (total < 0) return
    val stamp = activity.optLong("asOf", 0L)
    if (stamp > 0L && stamp < prefs.getLong("summary_at", 0L)) return
    if (stamp > 0L) prefs.edit().putLong("summary_at", stamp).apply()
    if (total == 0 || !prefs.getBoolean("summary_enabled", false)) {
      manager(c).cancel(SUMMARY_ID)
      return
    }
    val missed = activity.optInt("missed", -1)
    val messages = activity.optInt("messages", -1)
    val updates = activity.optInt("updates", -1)
    val template = prefs.getString("summary_template", "{missed} missed calls · {messages} unread messages · {updates} other updates") ?: ""
    val body = bodyOverride?.takeIf { it.isNotBlank() } ?: if (missed >= 0 && messages >= 0 && updates >= 0 && missed.toLong() + messages + updates == total.toLong()) {
      template.replace("{missed}", missed.toString()).replace("{messages}", messages.toString()).replace("{updates}", updates.toString())
    } else "$total unread updates"
    try {
      val nm = manager(c)
      if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(SUMMARY_CHANNEL) == null) {
        nm.createNotificationChannel(NotificationChannel(SUMMARY_CHANNEL, "Unread activity", NotificationManager.IMPORTANCE_LOW).apply {
          setShowBadge(true); setSound(null, null); enableVibration(false); lockscreenVisibility = Notification.VISIBILITY_PRIVATE
        })
      }
      val intent = Intent(c, MainActivity::class.java).setAction(SUMMARY_ACTION)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      val pending = PendingIntent.getActivity(c, SUMMARY_ID, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
      val notification = NotificationCompat.Builder(c, SUMMARY_CHANNEL)
        .setSmallIcon(R.mipmap.ic_launcher).setContentTitle("Amana RentalHub NG").setContentText(body)
        .setStyle(NotificationCompat.BigTextStyle().bigText(body)).setNumber(total)
        .setContentIntent(pending).setAutoCancel(false).setOngoing(false).setOnlyAlertOnce(true)
        .setSilent(true).setPriority(NotificationCompat.PRIORITY_LOW).setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
        .build()
      nm.notify(SUMMARY_ID, notification)
    } catch (_: Exception) {}
  }
  fun updateSummaryFromPush(c: Context, data: JSONObject) {
    if (!owns(c, data)) return
    data.optJSONObject("unreadActivity")?.let { updateUnreadSummary(c, it) }
  }
  @Synchronized fun recordSummaryTap(c: Context, intent: Intent?) {
    if (intent?.action != SUMMARY_ACTION) return
    val owner = prefs(c).getString("user", "") ?: ""
    if (owner.isNotEmpty()) prefs(c).edit().putString("summary_tap_owner", owner).apply()
  }
  @Synchronized fun consumeSummaryTap(c: Context): Boolean {
    val owner = prefs(c).getString("summary_tap_owner", "") ?: ""
    prefs(c).edit().remove("summary_tap_owner").apply()
    return owner.isNotEmpty() && owner == prefs(c).getString("user", "")
  }
  private fun valid(c: Context, data: JSONObject): Boolean {
    val remaining = expiry(data) - System.currentTimeMillis()
    return owns(c, data) && validId(data.optString("callId")) && remaining in 1..90000 && data.optString("alertToken").isNotEmpty() && prefs(c).getLong("closed:${data.optString("callId")}", 0) < System.currentTimeMillis()
  }
  @Synchronized fun configure(c: Context, user: String, active: Boolean) {
    if (prefs(c).getString("user", "") != user) {
      manager(c).cancelAll()
      prefs(c).edit().clear().putString("user", user).apply()
    }
    setForeground(c, active)
  }
  @Synchronized fun setForeground(c: Context, active: Boolean) {
    this.active = active
    val data = current(c) ?: return
    if (lockedAnswerId == data.optString("callId")) return
    if (foreground(c)) manager(c).cancel(identifier(data.optString("callId"))) else present(c, data)
  }
  fun receive(c: Context, data: JSONObject) {
    if (!owns(c, data) || !validId(data.optString("callId"))) return
    if (data.optString("type") == "call_cancelled") { close(c, data.optString("callId")); return }
    if (!valid(c, data)) return
    val old = current(c)
    if (old != null && old.optString("callId") != data.optString("callId") && valid(c, old)) return
    prefs(c).edit().putString("call", data.toString()).apply()
    acquireRingWakeLock(c, (expiry(data) - System.currentTimeMillis()).coerceAtLeast(1000))
    if (!foreground(c)) try { present(c, data).get(9, java.util.concurrent.TimeUnit.SECONDS) } catch (_: Exception) {}
  }
  private fun request(data: JSONObject, decline: Boolean, presented: Boolean = false): Boolean {
    val action = if (presented) "presented" else if (decline) "decline" else "status"
    val url = "https://rentalhub.com.ng/api/voice/calls/${data.optString("callId")}/notification-$action"
    val connection = URL(url).openConnection() as HttpURLConnection
    try {
      connection.connectTimeout = 4000; connection.readTimeout = 4000
      connection.instanceFollowRedirects = false
      connection.requestMethod = if (decline || presented) "POST" else "GET"
      connection.setRequestProperty("Authorization", "Bearer ${data.optString("alertToken")}")
      connection.setRequestProperty("X-RentalHub-Client", "native")
      if (connection.responseCode != 200) { android.util.Log.w("RentalHubCalls", "Call check denied: HTTP ${connection.responseCode}"); return false }
      val result = JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
      return result.optBoolean("success") && (decline || (if (presented) result.optBoolean("confirmed") else result.optBoolean("ringing")))
    } finally { connection.disconnect() }
  }
  private fun pending(c: Context, id: String, action: String, activity: Boolean): PendingIntent {
    val intent = Intent(c, if (activity) IncomingCallActivity::class.java else IncomingCallDeclineReceiver::class.java)
      .setAction(action).setData(Uri.parse("rentalhub-internal://call/$id/$action")).putExtra("callId", id)
    return if (activity) PendingIntent.getActivity(c, identifier(id + action), intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
      else PendingIntent.getBroadcast(c, identifier(id + action), intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }
  private fun present(c: Context, data: JSONObject): java.util.concurrent.Future<*> {
    return worker.submit {
      try {
        if (!valid(c, data) || lockedAnswerId == data.optString("callId") || !request(data, false) || foreground(c) || current(c)?.optString("callId") != data.optString("callId")) return@submit
        val sound = data.optString("sound").let { if (it in listOf("normal", "greeting", "silent")) it else "normal" }
        var channelId = "incoming-$sound-v2"
        if (Build.VERSION.SDK_INT >= 26 && manager(c).getNotificationChannel(channelId)?.importance == NotificationManager.IMPORTANCE_NONE) channelId = "incoming-calls-fallback-v1"
        val nm = manager(c)
        if (Build.VERSION.SDK_INT >= 26) {
          val channel = NotificationChannel(channelId, "Incoming calls: $sound", NotificationManager.IMPORTANCE_HIGH)
          channel.setShowBadge(false); channel.enableVibration(sound != "silent")
          val uri = if (sound == "silent") null else Uri.parse("android.resource://${c.packageName}/raw/call_$sound")
          channel.setSound(uri, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).build())
          nm.createNotificationChannel(channel)
        }
        val id = data.optString("callId")
        val answer = pending(c, id, "answer", true)
        val decline = pending(c, id, "decline", false)
        val fullScreen = pending(c, id, "show", true)
        val callerName = data.optString("callerName", "Amana RentalHub caller").take(120)
        val callerDetail = data.optString("callerDetail").take(160)
        val person = Person.Builder().setName(callerName)
          .setIcon(IconCompat.createWithResource(c, R.mipmap.ic_launcher))
          .setImportant(true).build()
        val publicVersion = NotificationCompat.Builder(c, channelId)
          .setSmallIcon(R.mipmap.ic_launcher)
          .setContentTitle("Incoming call")
          .setContentText("Open Amana RentalHub to answer.")
          .setCategory(NotificationCompat.CATEGORY_CALL)
          .build()
        val notification = NotificationCompat.Builder(c, channelId)
          .setSmallIcon(R.mipmap.ic_launcher).setContentTitle("Incoming call: $callerName")
          .setContentText(callerDetail.ifBlank { "Open Amana RentalHub to answer." }).setCategory(NotificationCompat.CATEGORY_CALL)
          .setPriority(NotificationCompat.PRIORITY_MAX).setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
          .setPublicVersion(publicVersion)
          .setOngoing(true).setAutoCancel(false).setOnlyAlertOnce(true).setNumber(0)
          .setTimeoutAfter((expiry(data) - System.currentTimeMillis()).coerceAtLeast(1))
          .setContentIntent(fullScreen).setFullScreenIntent(fullScreen, true)
          .setStyle(NotificationCompat.CallStyle.forIncomingCall(person, decline, answer))
          .setDeleteIntent(decline)
        if (Build.VERSION.SDK_INT < 26 && sound != "silent") notification.setSound(Uri.parse("android.resource://${c.packageName}/raw/call_$sound"))
        val built = notification.build()
        if (sound != "silent") built.flags = built.flags or Notification.FLAG_INSISTENT
        var alertPosted = false
        synchronized(this@IncomingCalls) {
          if (valid(c, data) && lockedAnswerId != id && !foreground(c)) {
            if (!androidx.core.app.NotificationManagerCompat.from(c).areNotificationsEnabled()) return@submit
            if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(channelId)?.importance == NotificationManager.IMPORTANCE_NONE) { /* fallback also muted: still post heads-up */ }
            if (Build.VERSION.SDK_INT < 26) {
              val alarm = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
              alarm.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP,
                SystemClock.elapsedRealtime() + (expiry(data) - System.currentTimeMillis()).coerceAtLeast(1),
                pending(c, id, "expire", false))
            }
            nm.notify(identifier(id), built)
            alertPosted = true
          }
        }
        // Report presentation only after Android accepted the alert; never before.
        if (alertPosted) runCatching { request(data, false, presented = true) }
      } catch (error: Exception) { android.util.Log.w("RentalHubCalls", "Call alert unavailable: ${error.javaClass.simpleName}") }
    }
  }
  @Synchronized fun close(c: Context, id: String) {
    // Only release the ring wake lock when closing the call that holds it;
    // a stale close for an old call must not cut a live ring short.
    if (current(c)?.optString("callId") == id) releaseRingWakeLock()
    if (!validId(id)) return
    if (Build.VERSION.SDK_INT < 26) {
      val timeout = pending(c, id, "expire", false)
      (c.getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(timeout)
      timeout.cancel()
    }
    manager(c).cancel(identifier(id))
    val edit = prefs(c).edit().putLong("closed:$id", System.currentTimeMillis() + 90000)
    for ((key, value) in prefs(c).all) if (key.startsWith("closed:") && value is Long && value < System.currentTimeMillis()) edit.remove(key)
    if (current(c)?.optString("callId") == id) edit.remove("call")
    val answer = runCatching { JSONObject(prefs(c).getString("answer", "") ?: "") }.getOrNull()
    if (answer?.optString("callId") == id) edit.remove("answer")
    edit.apply()
  }
  fun decline(c: Context, id: String, finished: () -> Unit) {
    val data = current(c)
    val authorized = data != null && data.optString("callId") == id && valid(c, data)
    close(c, id)
    worker.execute { try { if (authorized) request(data!!, true) } catch (_: Exception) {} finally { finished() } }
  }
  fun answer(c: Context, id: String) {
    val data = current(c) ?: return
    if (data.optString("callId") != id || !valid(c, data)) return
    manager(c).cancel(identifier(id))
    val keyguard = c.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
    if (keyguard.isKeyguardLocked) lockedAnswerId = id
    prefs(c).edit().putString("answer", data.toString()).apply()
    c.startActivity(Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP))
  }
  fun consumeAnswer(c: Context): String? {
    val raw = prefs(c).getString("answer", null) ?: return null
    val data = runCatching { JSONObject(raw) }.getOrNull()
    if (data == null || !valid(c, data)) {
      prefs(c).edit().remove("answer").apply()
      return null
    }
    return JSONObject().put("callId", data.optString("callId")).put("receiverId", data.optString("receiverId")).put("expiresAt", data.optString("expiresAt")).toString()
  }
}

class RentalHubMessagingService : ExpoFirebaseMessagingService() {
  override fun handleIntent(intent: Intent) {
    val data = try { JSONObject(intent.getStringExtra("body") ?: "{}") } catch (_: Exception) { JSONObject() }
    if (data.has("receiverId") && !IncomingCalls.owns(this, data)) return
    IncomingCalls.updateSummaryFromPush(this, data)
    if (SpokenAlerts.handle(this, data)) return
    super.handleIntent(intent)
  }
  override fun onMessageReceived(message: RemoteMessage) {
    android.util.Log.i("RentalHubCalls", "Push received priority=${message.priority} original=${message.originalPriority}")
    val data = try { JSONObject(message.data["body"] ?: "{}") } catch (_: Exception) { JSONObject() }
    if (data.has("receiverId") && !IncomingCalls.owns(this, data)) return
    IncomingCalls.updateSummaryFromPush(this, data)
    if (SpokenAlerts.handle(this, data)) return
    if (data.optString("type") in listOf("incoming_call", "call_cancelled")) {
      IncomingCalls.receive(this, data)
      if (IncomingCalls.foreground(this) && data.optString("type") == "incoming_call") super.onMessageReceived(message)
    } else super.onMessageReceived(message)
  }
}

class IncomingCallDeclineReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == "expire") {
      IncomingCalls.close(context, intent.getStringExtra("callId") ?: "")
      return
    }
    val result = goAsync()
    IncomingCalls.decline(context, intent.getStringExtra("callId") ?: "") { result.finish() }
  }
}

class IncomingCallActivity : Activity() {
  private val handler = Handler(Looper.getMainLooper())
  private val check = object : Runnable { override fun run() {
    val call = IncomingCalls.current(this@IncomingCallActivity)
    if (call == null || call.optString("callId") != intent.getStringExtra("callId")) finish() else handler.postDelayed(this, 500)
  } }
  override fun onCreate(state: Bundle?) {
    super.onCreate(state)
    if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true) }
    else window.addFlags(android.view.WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or android.view.WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
    val data = IncomingCalls.current(this) ?: run { finish(); return }
    if (data.optString("callId") != intent.getStringExtra("callId")) { finish(); return }
    val remaining = IncomingCalls.expiry(data) - System.currentTimeMillis()
    if (remaining <= 0) { finish(); return }
    val id = data.optString("callId")
    fun accept() { IncomingCalls.answer(this@IncomingCallActivity, id); finish() }
    val layout = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER; setPadding(32, 32, 32, 32); setBackgroundColor(0xff071a3d.toInt()) }
    layout.addView(ImageView(this).apply {
      setImageResource(R.mipmap.ic_launcher)
      contentDescription = "Amana RentalHub"
    }, LinearLayout.LayoutParams(96, 96).apply { gravity = Gravity.CENTER })
    layout.addView(TextView(this).apply { text = "Amana RentalHub NG"; textSize = 20f; gravity = Gravity.CENTER; setTextColor(-1); setPadding(0, 16, 0, 8) })
    layout.addView(TextView(this).apply {
      text = "Incoming Amana RentalHub call"
      textSize = 16f
      gravity = Gravity.CENTER
      setTextColor(0xffCBD5E1.toInt())
    })
    layout.addView(TextView(this).apply {
      text = data.optString("callerName", "Amana RentalHub caller").take(120)
      textSize = 24f
      gravity = Gravity.CENTER
      setTextColor(-1)
      setPadding(0, 8, 0, 8)
    })
    val callerDetail = data.optString("callerDetail").take(160)
    if (callerDetail.isNotBlank()) {
      layout.addView(TextView(this).apply {
        text = callerDetail
        textSize = 16f
        gravity = Gravity.CENTER
        setTextColor(0xffCBD5E1.toInt())
        setPadding(0, 0, 0, 32)
      })
    }
    val density = resources.displayMetrics.density
    layout.addView(Button(this).apply { text = "Decline"; contentDescription = "Decline call"; minHeight = (56 * density).toInt(); setOnClickListener { IncomingCalls.decline(this@IncomingCallActivity, id) {}; finish() } }, LinearLayout.LayoutParams(-1, -2).apply { topMargin = (16 * density).toInt() })
    layout.addView(Button(this).apply { text = "Answer"; contentDescription = "Answer call"; minHeight = (56 * density).toInt(); setOnClickListener { accept() } }, LinearLayout.LayoutParams(-1, -2).apply { topMargin = (12 * density).toInt() })
    setContentView(layout)
    handler.postDelayed({ finish() }, remaining.coerceAtMost(90000))
    handler.post(check)
    if (intent.action == "answer") accept()
  }
  override fun onDestroy() { handler.removeCallbacksAndMessages(null); super.onDestroy() }
}

class RentalHubIncomingCallsModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  override fun getName() = "RentalHubIncomingCalls"
  @ReactMethod fun prepareNotifications(promise: Promise) {
    IncomingCalls.prepareNotifications { ready ->
      if (ready) promise.resolve(true)
      else promise.reject("PUSH_ACCOUNT_PROTECTION", "Phone alerts could not be prepared. Please try again.")
    }
  }
  @ReactMethod fun configure(userId: String, foreground: Boolean) = IncomingCalls.configure(reactApplicationContext, userId, foreground)
  @ReactMethod fun setForeground(active: Boolean) = IncomingCalls.setForeground(reactApplicationContext, active)
  @ReactMethod fun dismiss(callId: String) = IncomingCalls.close(reactApplicationContext, callId)
  @ReactMethod fun consumeAnswer(promise: Promise) = promise.resolve(IncomingCalls.consumeAnswer(reactApplicationContext))
  @ReactMethod fun configureUnreadSummary(enabled: Boolean, template: String) = IncomingCalls.configureUnreadSummary(reactApplicationContext, enabled, template)
  @ReactMethod fun updateUnreadSummary(total: Int, missed: Int, messages: Int, updates: Int, asOf: Double, body: String, promise: Promise) {
    IncomingCalls.updateUnreadSummary(reactApplicationContext, JSONObject().put("total", total).put("missed", missed)
      .put("messages", messages).put("updates", updates).put("asOf", asOf.toLong()), body)
    promise.resolve(true)
  }
  @ReactMethod fun consumeUnreadSummaryTap(promise: Promise) = promise.resolve(IncomingCalls.consumeSummaryTap(reactApplicationContext))
  @ReactMethod fun getLockedAnswer(promise: Promise) {
    val activity = MainActivity.currentInstance()
    val id = IncomingCalls.lockedAnswer()
    if (activity == null || id == null) { promise.resolve(id); return }
    activity.runOnUiThread {
      val keyguard = activity.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
      if (!keyguard.isKeyguardLocked && IncomingCalls.lockedAnswer() == id) {
        activity.setCallAboveLock(false)
        activity.removeLockedCallCover()
        IncomingCalls.clearLockedAnswer(id)
      }
      promise.resolve(IncomingCalls.lockedAnswer())
    }
  }
  @ReactMethod fun showLockedCall(id: String, promise: Promise) {
    val activity = MainActivity.currentInstance()
    if (activity == null) { promise.resolve(false); return }
    activity.runOnUiThread {
      if (IncomingCalls.lockedAnswer() != id) { promise.resolve(false); return@runOnUiThread }
      activity.setCallAboveLock(true)
      activity.removeLockedCallCover()
      promise.resolve(true)
    }
  }
  @ReactMethod fun finishLockedCall(id: String, promise: Promise) {
    val activity = MainActivity.currentInstance()
    if (activity == null) { promise.resolve(false); return }
    activity.runOnUiThread {
      if (IncomingCalls.lockedAnswer() != id) { promise.resolve(false); return@runOnUiThread }
      activity.setCallAboveLock(false)
      IncomingCalls.clearLockedAnswer(id)
      activity.removeLockedCallCover()
      promise.resolve(true)
    }
  }
  @ReactMethod fun canUseFullScreen(promise: Promise) {
    val manager = reactApplicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    promise.resolve(Build.VERSION.SDK_INT < 34 || manager.canUseFullScreenIntent())
  }
  @ReactMethod fun getCallReadiness(promise: Promise) {
    val c = reactApplicationContext
    val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val pm = c.getSystemService(Context.POWER_SERVICE) as PowerManager
    val map = Arguments.createMap()
    map.putBoolean("fullScreen", Build.VERSION.SDK_INT < 34 || nm.canUseFullScreenIntent())
    map.putBoolean("batteryUnrestricted", if (Build.VERSION.SDK_INT >= 23) pm.isIgnoringBatteryOptimizations(c.packageName) else true)
    map.putBoolean("dndBlocking", nm.currentInterruptionFilter != NotificationManager.INTERRUPTION_FILTER_ALL && nm.currentInterruptionFilter != NotificationManager.INTERRUPTION_FILTER_UNKNOWN)
    map.putBoolean("notificationsEnabled", androidx.core.app.NotificationManagerCompat.from(c).areNotificationsEnabled())
    promise.resolve(map)
  }
  @ReactMethod fun requestBatteryExemption() {
    try { reactApplicationContext.startActivity(Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:${reactApplicationContext.packageName}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Exception) {}
  }
  @ReactMethod fun openCallSettings() {
    val action = if (Build.VERSION.SDK_INT >= 34) "android.settings.MANAGE_APP_USE_FULL_SCREEN_INTENT" else android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS
    try { reactApplicationContext.startActivity(Intent(action, Uri.parse("package:${reactApplicationContext.packageName}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Exception) {}
  }
}

class RentalHubIncomingCallsPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> = listOf(RentalHubIncomingCallsModule(context))
  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
