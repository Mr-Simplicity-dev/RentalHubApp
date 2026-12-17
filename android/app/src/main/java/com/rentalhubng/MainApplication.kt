@file:Suppress("DEPRECATION", "OVERRIDE_DEPRECATION")
package com.rentalhubng
import android.content.res.Configuration
import expo.modules.ApplicationLifecycleDispatcher
import expo.modules.ExpoModulesPackage
import expo.modules.ExpoReactHostFactory

import com.facebook.react.modules.i18nmanager.I18nUtil
import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeHost
import com.facebook.react.ReactPackage
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.load
import com.facebook.react.defaults.DefaultReactNativeHost
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.soloader.SoLoader
import com.oney.WebRTCModule.WebRTCModuleOptions
import com.paystack.android.core.Paystack

class MainApplication : Application(), ReactApplication {

  private val allPackages: List<ReactPackage> =
      PackageList(this).packages.apply {
          add(ExpoModulesPackage())
          add(RentalHubPaystackPackage())
          add(RentalHubUpdatePackage())
          add(RentalHubCallSoundPackage())
          add(RentalHubIncomingCallsPackage())
          add(RentalHubAudioRoutePackage())
      }

  @Suppress("DEPRECATION", "OVERRIDE_DEPRECATION")
  override val reactNativeHost: ReactNativeHost =
      object : DefaultReactNativeHost(this) {
        override fun getPackages(): List<ReactPackage> = allPackages

        override fun getJSMainModuleName(): String = "index"

        override fun getUseDeveloperSupport(): Boolean = BuildConfig.DEBUG

        override val isNewArchEnabled: Boolean = BuildConfig.IS_NEW_ARCHITECTURE_ENABLED
        override val isHermesEnabled: Boolean = BuildConfig.IS_HERMES_ENABLED
      }

  override val reactHost: ReactHost
    get() = ExpoReactHostFactory.getDefaultReactHost(applicationContext, allPackages, "index")

  override fun onCreate() {
    super.onCreate()
    IncomingCalls.prepareNotifications { ready ->
      if (!ready) android.util.Log.w("RentalHubPush", "Notification account protection is not ready")
    }
    WebRTCModuleOptions.getInstance().enableMediaProjectionService = true
    I18nUtil.instance.apply {
      allowRTL(this@MainApplication, false)
      forceRTL(this@MainApplication, false)
      swapLeftAndRightInRTL(this@MainApplication, false)
    }
    SoLoader.init(this, OpenSourceMergedSoMapping)
    try {
      Paystack.builder()
        .setPublicKey(BuildConfig.PAYSTACK_PUBLIC_KEY)
        .setLoggingEnabled(BuildConfig.DEBUG)
        .build()
    } catch (error: Throwable) {
      // Best-effort: the checkout sheet surfaces its own error if init failed.
    }
    if (BuildConfig.IS_NEW_ARCHITECTURE_ENABLED) {
      load()
    }
    ApplicationLifecycleDispatcher.onApplicationCreate(this)
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    ApplicationLifecycleDispatcher.onConfigurationChanged(this, newConfig)
  }
}
