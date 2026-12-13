package com.pixel.reimburse

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Base64
import android.util.Log
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.getcapacitor.BridgeActivity
import java.io.BufferedReader
import java.io.InputStreamReader

class MainActivity : BridgeActivity() {
    private var keepSplashOnScreen: Boolean = true
    private var pendingTransaction: String? = null
    private var transactionReceiver: BroadcastReceiver? = null
    private var safeTopDp: Int = 0
    private var safeBottomDp: Int = 0
    private var safeLeftDp: Int = 0
    private var safeRightDp: Int = 0

    override fun onCreate(savedInstanceState: Bundle?) {
        val splashScreen = installSplashScreen()
        splashScreen.setKeepOnScreenCondition { keepSplashOnScreen }
        Handler(Looper.getMainLooper()).postDelayed({
            keepSplashOnScreen = false
        }, 6000L)

        registerPlugin(FinancialNotificationPlugin::class.java)
        registerPlugin(PdfPickerPlugin::class.java)
        super.onCreate(savedInstanceState)

        val privacyPrefs = getSharedPreferences("FinancialNotificationPrefs", Context.MODE_PRIVATE)
        if (privacyPrefs.getBoolean("privacy_screen", false)) {
            window.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
        }

        ViewCompat.setOnApplyWindowInsetsListener(window.decorView) { _, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val density = resources.displayMetrics.density
            if (density > 0f) {
                safeTopDp = Math.round(bars.top / density)
                safeBottomDp = Math.round(bars.bottom / density)
                safeLeftDp = Math.round(bars.left / density)
                safeRightDp = Math.round(bars.right / density)
                injectSafeAreaInsets()
            }
            insets
        }
        ViewCompat.requestApplyInsets(window.decorView)

        // Improved WebChromeClient for handling permissions specifically
        bridge.webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    val resources = request.resources
                    for (resource in resources) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE == resource) {
                            if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED) {
                                request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
                            } else {
                                requestPermissions(arrayOf(android.Manifest.permission.RECORD_AUDIO), 102)
                                request.deny()
                            }
                        } else if (PermissionRequest.RESOURCE_VIDEO_CAPTURE == resource) {
                            if (checkSelfPermission(android.Manifest.permission.CAMERA) == android.content.pm.PackageManager.PERMISSION_GRANTED) {
                                request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
                            } else {
                                request.deny()
                            }
                        }
                    }
                }
            }
        }

        transactionReceiver = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) {
                if ("com.pixel.reimburse.TRANSACTION_DETECTED" == intent.action) {
                    val body = intent.getStringExtra("body")
                    dispatchTransaction(body)
                }
            }
        }

        val filter = IntentFilter("com.pixel.reimburse.TRANSACTION_DETECTED")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(transactionReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            registerReceiver(transactionReceiver, filter)
        }
        
        // Add JS Interface for legacy native calls
        bridge.webView.addJavascriptInterface(NativeBridge(), "NativeBridge")

        // Check if we were started with transaction data
        handleIntent(intent)
    }

    inner class NativeBridge {
        @JavascriptInterface
        fun hideSplash() {
            runOnUiThread {
                keepSplashOnScreen = false
            }
        }

        @JavascriptInterface
        fun getSafeAreaInsets(): String {
            return "{\"top\":$safeTopDp,\"bottom\":$safeBottomDp,\"left\":$safeLeftDp,\"right\":$safeRightDp}"
        }

        @JavascriptInterface
        fun openNotificationSettings() {
            val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
            startActivity(intent)
        }

        @JavascriptInterface
        fun openOverlaySettings() {
            val intent = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:$packageName"))
            startActivity(intent)
        }

        @JavascriptInterface
        fun requestSMSPermission() {
            runOnUiThread {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    requestPermissions(arrayOf(
                        android.Manifest.permission.RECEIVE_SMS, 
                        android.Manifest.permission.READ_SMS
                    ), 101)
                }
            }
        }

        @JavascriptInterface
        fun openAppSettings() {
            runOnUiThread {
                try {
                    val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                        data = Uri.fromParts("package", packageName, null)
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    startActivity(intent)
                } catch (e: Exception) {
                    Log.e("MainActivity", "Failed to open app settings", e)
                }
            }
        }

        @JavascriptInterface
        fun checkSMSPermission(): Boolean {
            return Build.VERSION.SDK_INT < Build.VERSION_CODES.M ||
                (checkSelfPermission(android.Manifest.permission.RECEIVE_SMS) == android.content.pm.PackageManager.PERMISSION_GRANTED &&
                 checkSelfPermission(android.Manifest.permission.READ_SMS) == android.content.pm.PackageManager.PERMISSION_GRANTED)
        }

        @JavascriptInterface
        fun requestMicrophonePermission() {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                requestPermissions(arrayOf(android.Manifest.permission.RECORD_AUDIO), 102)
            }
        }

        @JavascriptInterface
        fun checkMicrophonePermission(): Boolean {
            return Build.VERSION.SDK_INT < Build.VERSION_CODES.M ||
                checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED
        }

        @JavascriptInterface
        fun checkNotificationPermission(): Boolean {
            val enabledListeners = Settings.Secure.getString(contentResolver, "enabled_notification_listeners")
            return enabledListeners != null && enabledListeners.contains(packageName)
        }

        @JavascriptInterface
        fun checkOverlayPermission(): Boolean {
            return Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(this@MainActivity)
        }

        @JavascriptInterface
        fun pickFile() {
            val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "*/*"
                putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/json", "text/csv", "text/comma-separated-values"))
            }
            startActivityForResult(intent, 103)
        }

        @JavascriptInterface
        fun getPendingTransaction(): String? {
            val temp = pendingTransaction
            pendingTransaction = null // Clear after read
            return temp
        }

        @JavascriptInterface
        fun launchUpiPayment(upiUrl: String, targetPackage: String?): Boolean {
            return try {
                runOnUiThread {
                    try {
                        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(upiUrl))
                        if (!targetPackage.isNullOrBlank()) {
                            intent.setPackage(targetPackage)
                            startActivityForResult(intent, 104)
                        } else {
                            val chooser = Intent.createChooser(intent, "Pay via UPI App")
                            startActivityForResult(chooser, 104)
                        }
                    } catch (e: Exception) {
                        Log.e("MainActivity", "Failed to launch UPI with package $targetPackage", e)
                        try {
                            val fallback = Intent(Intent.ACTION_VIEW, Uri.parse(upiUrl))
                            val chooser = Intent.createChooser(fallback, "Pay via UPI App")
                            startActivityForResult(chooser, 104)
                        } catch (e2: Exception) {
                            Log.e("MainActivity", "Fallback chooser also failed", e2)
                        }
                    }
                }
                true
            } catch (e: Exception) {
                Log.e("MainActivity", "Failed to launch UPI intent", e)
                false
            }
        }
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == 104) {
            val response = data?.getStringExtra("response") ?: data?.getStringExtra("Status") ?: ""
            val isSuccess = response.contains("Status=SUCCESS", ignoreCase = true) ||
                            response.contains("Status=Submitted", ignoreCase = true) ||
                            response.contains("SUCCESS", ignoreCase = true) ||
                            resultCode == RESULT_OK

            Log.d("MainActivity", "UPI Payment Result: resultCode=$resultCode, isSuccess=$isSuccess, response=$response")

            bridge?.webView?.post {
                val cleanResponse = response.replace("'", "\\'")
                bridge?.webView?.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('upi-payment-result', { detail: { success: $isSuccess, resultCode: $resultCode, response: '$cleanResponse' } }));",
                    null
                )
            }
            return
        }

        if (requestCode == 103 && resultCode == RESULT_OK && data != null) {
            val uri = data.data
            if (uri != null) {
                try {
                    val inputStream = contentResolver.openInputStream(uri)
                    val reader = BufferedReader(InputStreamReader(inputStream))
                    val stringBuilder = StringBuilder()
                    var line: String?
                    while (reader.readLine().also { line = it } != null) {
                        stringBuilder.append(line).append("\n")
                    }
                    inputStream?.close()
                    val content = stringBuilder.toString()
                    
                    // Send content back to JS
                    bridge.webView.post {
                        val encoded = Base64.encodeToString(content.toByteArray(), Base64.NO_WRAP)
                        bridge.webView.evaluateJavascript(
                            "window.dispatchEvent(new CustomEvent('file-picked', { detail: { content: atob('$encoded') } }));",
                            null
                        )
                    }
                } catch (e: Exception) {
                    Log.e("MainActivity", "File read error", e)
                }
            }
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 101) {
            val granted = grantResults.isNotEmpty() && grantResults.all { it == android.content.pm.PackageManager.PERMISSION_GRANTED }
            bridge?.webView?.post {
                bridge.webView.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('sms-permission-result', { detail: { granted: $granted } }));",
                    null
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIntent(intent)
    }

    private fun handleIntent(intent: Intent?) {
        if (intent == null) return

        if (Intent.ACTION_SEND == intent.action) {
            val type = intent.type ?: ""
            if (type == "text/plain") {
                val sharedText = intent.getStringExtra(Intent.EXTRA_TEXT)
                if (!sharedText.isNullOrBlank()) {
                    dispatchShareIntent("text", sharedText)
                    return
                }
            } else if (type.startsWith("image/")) {
                val imageUri: Uri? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
                } else {
                    @Suppress("DEPRECATION")
                    intent.getParcelableExtra(Intent.EXTRA_STREAM)
                }
                if (imageUri != null) {
                    Thread {
                        try {
                            val inputStream = contentResolver.openInputStream(imageUri)
                            val bitmap = android.graphics.BitmapFactory.decodeStream(inputStream)
                            inputStream?.close()
                            if (bitmap != null) {
                                val maxDim = 1400
                                val scale = minOf(1f, maxDim.toFloat() / maxOf(bitmap.width, bitmap.height))
                                val scaled = if (scale < 1f) {
                                    android.graphics.Bitmap.createScaledBitmap(
                                        bitmap,
                                        (bitmap.width * scale).toInt(),
                                        (bitmap.height * scale).toInt(),
                                        true
                                    )
                                } else bitmap
                                val out = java.io.ByteArrayOutputStream()
                                scaled.compress(android.graphics.Bitmap.CompressFormat.JPEG, 82, out)
                                val b64 = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
                                val dataUrl = "data:image/jpeg;base64,$b64"
                                dispatchShareIntent("image", dataUrl)
                            }
                        } catch (e: Exception) {
                            Log.e("MainActivity", "Failed to read shared image", e)
                        }
                    }.start()
                    return
                }
            }
        }
        
        val data: Uri? = intent.data
        if (data != null && "pixelreimburse" == data.scheme) {
            dispatchDeepLink(data.toString())
            return
        }

        if (intent.hasExtra("body")) {
            val body = intent.getStringExtra("body")
            pendingTransaction = body
            dispatchTransaction(body)
        }
    }

    private fun dispatchShareIntent(shareType: String, payload: String) {
        val webView = bridge?.webView ?: return
        webView.post {
            val encoded = Base64.encodeToString(payload.toByteArray(Charsets.UTF_8), Base64.NO_WRAP)
            val field = if (shareType == "image") "dataUrl" else "text"
            val js = """
                window.dispatchEvent(new CustomEvent('app-share-intent', {
                  detail: {
                    type: '$shareType',
                    $field: decodeURIComponent(escape(atob('$encoded')))
                  }
                }));
            """.trimIndent()
            webView.evaluateJavascript(js, null)
        }
    }

    private fun dispatchDeepLink(url: String) {
        if (bridge == null || bridge.webView == null) return
        bridge.webView.post {
            val encodedUrl = Base64.encodeToString(url.toByteArray(), Base64.NO_WRAP)
            bridge.webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('app-deep-link', { detail: { url: atob('$encodedUrl') } }));",
                null
            )
        }
    }

    private fun dispatchTransaction(body: String?) {
        if (body == null || bridge == null || bridge.webView == null) return
        
        bridge.webView.post {
            val encodedBody = Base64.encodeToString(body.toByteArray(), Base64.NO_WRAP)
            bridge.webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('notification-transaction', { detail: { body: atob('$encodedBody') } }));",
                null
            )
        }
    }

    override fun onPause() {
        super.onPause()
        bridge.webView.onPause()
        bridge.webView.pauseTimers()
    }

    private fun injectSafeAreaInsets() {
        val webView = bridge?.webView ?: return
        webView.post {
            val js = """
                (function() {
                  var r = document.documentElement;
                  if (!r) return;
                  r.style.setProperty('--native-safe-area-top', '${safeTopDp}px');
                  r.style.setProperty('--native-safe-area-bottom', '${safeBottomDp}px');
                  r.style.setProperty('--native-safe-area-left', '${safeLeftDp}px');
                  r.style.setProperty('--native-safe-area-right', '${safeRightDp}px');
                })();
            """.trimIndent()
            webView.evaluateJavascript(js, null)
        }
    }

    override fun onResume() {
        super.onResume()
        bridge.webView.onResume()
        bridge.webView.resumeTimers()
        ViewCompat.requestApplyInsets(window.decorView)
        injectSafeAreaInsets()

        // Auto-heal notification listener connection if enabled but not connected
        val enabledListeners = Settings.Secure.getString(contentResolver, "enabled_notification_listeners")
        val isServiceEnabled = enabledListeners != null && enabledListeners.contains(packageName)
        if (isServiceEnabled && !com.pixel.reimburse.transactions.TransactionNotificationListener.isConnected) {
            Log.d("MainActivity", "Notification listener enabled but not active. Rebinding on app resume...")
            com.pixel.reimburse.transactions.TransactionNotificationListener.rebindService(this)
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        transactionReceiver?.let {
            unregisterReceiver(it)
        }
        bridge.webView.destroy()
    }
}
