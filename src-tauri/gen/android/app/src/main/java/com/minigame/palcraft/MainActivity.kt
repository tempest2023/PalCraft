package com.minigame.palcraft

import android.os.Bundle
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge

class MainActivity : TauriActivity() {
  private var appWebView: WebView? = null
  private var backDispatchInProgress = false

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)

    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        if (backDispatchInProgress) return
        val webView = appWebView
        if (webView == null) {
          isEnabled = false
          onBackPressedDispatcher.onBackPressed()
          isEnabled = true
          return
        }

        backDispatchInProgress = true
        webView.evaluateJavascript(
          """
          (() => {
            const handler = window.__PALCRAFT_HANDLE_NATIVE_BACK__;
            return typeof handler === "function" && handler() === true;
          })()
          """.trimIndent(),
        ) { handled ->
          backDispatchInProgress = false
          if (handled != "true") {
            isEnabled = false
            onBackPressedDispatcher.onBackPressed()
            isEnabled = true
          }
        }
      }
    })
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    appWebView = webView
  }

  override fun onDestroy() {
    appWebView = null
    super.onDestroy()
  }
}
