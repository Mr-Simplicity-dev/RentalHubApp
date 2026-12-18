package com.rentalhubng
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.app.KeyguardManager
import android.content.Context
import android.os.Build
import android.view.WindowManager
import android.content.Intent
import android.view.View
import android.view.ViewGroup
import android.view.Gravity
import android.widget.FrameLayout
import android.widget.TextView
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import expo.modules.ReactActivityDelegateWrapper
import com.swmansion.rnscreens.fragment.restoration.RNScreensFragmentFactory

import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {
  private var lockedCallCover: View? = null
  private val coverHandler = Handler(Looper.getMainLooper())
  // Hang guard: the cover is clickable/focusable and sits above the whole
  // React tree. It was removed only when JS next polled the native guard,
  // so a stalled JS thread (or a locked answer cleared elsewhere) left the
  // app visible but completely touch-dead until backgrounded and resumed.
  // While the keyguard is locked the cover stays (privacy); the moment the
  // phone is unlocked — or there is no locked answer at all — it removes
  // itself without depending on JS.
  private val coverWatchdog = object : Runnable {
    override fun run() {
      if (lockedCallCover == null) return
      val keyguard = getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager
      val lockedId = IncomingCalls.lockedAnswer()
      if (lockedId == null || keyguard?.isKeyguardLocked != true) {
        if (lockedId != null) IncomingCalls.clearLockedAnswer(lockedId)
        setCallAboveLock(false)
        removeLockedCallCover()
        return
      }
      coverHandler.postDelayed(this, 1000)
    }
  }
  private fun protectLockedCall() {
    IncomingCalls.restoreLockedAnswer(this)
    if (IncomingCalls.lockedAnswer() == null) return
    if (lockedCallCover == null) {
      val cover = FrameLayout(this).apply {
        setBackgroundColor(0xff071a3d.toInt())
        isClickable = true
        isFocusable = true
        addView(TextView(this@MainActivity).apply {
          text = "Connecting Amana RentalHub call…"
          setTextColor(0xffffffff.toInt())
          textSize = 18f
          gravity = Gravity.CENTER
        }, FrameLayout.LayoutParams(-1, -1))
      }
      (window.decorView as ViewGroup).addView(cover, FrameLayout.LayoutParams(-1, -1))
      lockedCallCover = cover
    }
    coverHandler.removeCallbacks(coverWatchdog)
    coverHandler.postDelayed(coverWatchdog, 1000)
    setCallAboveLock(true)
  }
  fun removeLockedCallCover() {
    coverHandler.removeCallbacks(coverWatchdog)
    lockedCallCover?.let { (it.parent as? ViewGroup)?.removeView(it) }
    lockedCallCover = null
  }
  companion object {
    private var instance = java.lang.ref.WeakReference<MainActivity>(null)
    fun currentInstance(): MainActivity? = instance.get()?.takeUnless { it.isFinishing || it.isDestroyed }
  }
  @Suppress("DEPRECATION")
  fun setCallAboveLock(enabled: Boolean) {
    if (Build.VERSION.SDK_INT >= 27) {
      setShowWhenLocked(enabled)
      setTurnScreenOn(enabled)
    } else {
      val flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
      if (enabled) window.addFlags(flags) else window.clearFlags(flags)
    }
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "RentalHubMobile"

  override fun onCreate(savedInstanceState: Bundle?) {
    instance = java.lang.ref.WeakReference(this)
    installSplashScreen()
    supportFragmentManager.fragmentFactory = RNScreensFragmentFactory()
    super.onCreate(savedInstanceState)
    IncomingCalls.recordSummaryTap(this, intent)
    protectLockedCall()
  }

  override fun onNewIntent(intent: Intent) {
    IncomingCalls.recordSummaryTap(this, intent)
    protectLockedCall()
    super.onNewIntent(intent)
  }

  override fun onResume() {
    super.onResume()
    IncomingCalls.setActivityResumed(this, true)
    // Returning to the app must never leave a stale cover eating touches.
    if (lockedCallCover != null) {
      coverHandler.removeCallbacks(coverWatchdog)
      coverHandler.post(coverWatchdog)
    }
  }

  override fun onDestroy() {
    coverHandler.removeCallbacksAndMessages(null)
    super.onDestroy()
  }

  override fun onPause() {
    IncomingCalls.setActivityResumed(this, false)
    super.onPause()
  }

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      ReactActivityDelegateWrapper(this, BuildConfig.IS_NEW_ARCHITECTURE_ENABLED, DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled))
}
