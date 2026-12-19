package com.pixel.reimburse

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import com.getcapacitor.*
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import com.pixel.reimburse.transactions.ParsedTransactionInfo
import com.pixel.reimburse.transactions.TransactionOverlayService
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import com.google.mlkit.vision.documentscanner.GmsDocumentScannerOptions
import com.google.mlkit.vision.documentscanner.GmsDocumentScanning
import com.google.mlkit.vision.documentscanner.GmsDocumentScanningResult
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import org.json.JSONArray
import org.json.JSONObject
import org.vosk.Model
import org.vosk.Recognizer
import org.vosk.android.RecognitionListener
import org.vosk.android.SpeechService
import org.vosk.android.StorageService
import java.io.File
import java.io.IOException

@CapacitorPlugin(
    name = "FinancialNotification",
    permissions = [
        Permission(
            strings = [
                android.Manifest.permission.READ_SMS,
                android.Manifest.permission.RECEIVE_SMS
            ],
            alias = "sms"
        ),
        Permission(
            strings = [
                android.Manifest.permission.RECORD_AUDIO
            ],
            alias = "microphone"
        )
    ]
)
class FinancialNotificationPlugin : Plugin() {

    private val PREFS_NAME = "FinancialNotificationPrefs"
    private val KEY_PENDING_DOC_SCAN_CALL_ID = "pending_doc_scan_call_id"
    private var docScannerLauncher: ActivityResultLauncher<IntentSenderRequest>? = null
    private var pendingDocScanCallId: String? = null
    private var speechLauncher: ActivityResultLauncher<Intent>? = null
    private var pendingSpeechCall: PluginCall? = null
    private var voskModel: Model? = null
    private var voskSpeechService: SpeechService? = null
    private var pendingVoskCall: PluginCall? = null
    private val voskTimeoutHandler = android.os.Handler(android.os.Looper.getMainLooper())
    private var voskTimeoutRunnable: Runnable? = null

    private fun decodeScaledBitmapFromStream(
        openStream: () -> java.io.InputStream?,
        maxDimension: Int = 1400
    ): android.graphics.Bitmap? {
        val boundsOpts = android.graphics.BitmapFactory.Options().apply {
            inJustDecodeBounds = true
        }
        openStream()?.use { stream ->
            android.graphics.BitmapFactory.decodeStream(stream, null, boundsOpts)
        }
        var sampleSize = 1
        val rawW = boundsOpts.outWidth
        val rawH = boundsOpts.outHeight
        if (rawW > maxDimension || rawH > maxDimension) {
            val halfW = rawW / 2
            val halfH = rawH / 2
            while ((halfW / sampleSize) >= maxDimension || (halfH / sampleSize) >= maxDimension) {
                sampleSize *= 2
            }
        }
        val decodeOpts = android.graphics.BitmapFactory.Options().apply {
            inSampleSize = sampleSize
        }
        val decoded = openStream()?.use { stream ->
            android.graphics.BitmapFactory.decodeStream(stream, null, decodeOpts)
        } ?: return null

        val w = decoded.width
        val h = decoded.height
        if (w <= maxDimension && h <= maxDimension) {
            return decoded
        }
        val scale = maxDimension.toFloat() / Math.max(w, h).toFloat()
        val targetW = Math.max(1, Math.round(w * scale))
        val targetH = Math.max(1, Math.round(h * scale))
        val scaled = android.graphics.Bitmap.createScaledBitmap(decoded, targetW, targetH, true)
        if (scaled !== decoded) {
            decoded.recycle()
        }
        return scaled
    }

    companion object {
        private var instance: FinancialNotificationPlugin? = null
        private val scheduledRunnables = java.util.concurrent.ConcurrentHashMap<String, Runnable>()
        private val handler = android.os.Handler(android.os.Looper.getMainLooper())

        fun cancelScheduledReminder(id: String) {
            val runnable = scheduledRunnables.remove(id)
            if (runnable != null) {
                handler.removeCallbacks(runnable)
                Log.d("FinancialNotification", "Successfully cancelled reminder: $id")
            }
        }

        fun onTransactionCaptured(context: Context, info: ParsedTransactionInfo) {
            val eventId = "TX_" + System.currentTimeMillis() + "_" + (1000..9999).random()
            val data = JSObject().apply {
                put("eventId", eventId)
                put("amount", info.amount)
                put("merchant", info.merchant)
                put("source", info.sourceApp)
                put("appName", info.sourceApp)
                put("confidence", info.confidenceScore)
                put("type", info.type)
                put("rawText", info.rawText)
                put("timestamp", info.timestamp)
                put("reference", info.transactionId)
                put("transactionId", info.transactionId)
                put("account", info.account ?: "")
                put("bankName", info.bankName ?: "")
                put("referenceNumber", info.referenceNumber ?: "")
                put("matchedKeywords", JSArray(info.matchedKeywords))
                put("rejectionReason", info.rejectionReason ?: "")
            }

            // Always save to persistent queue
            savePendingTransaction(context, data)
            
            // Track for diagnostics
            addToDiagnostics(context, data)

            if (instance != null) {
                Log.d("FinancialNotification", "Notifying JS listeners: transactionDetected")
                instance?.notifyListeners("transactionDetected", data)
            }
        }

        private fun addToDiagnostics(context: Context, data: JSObject) {
            val prefs = context.getSharedPreferences("FinancialDiagnostics", Context.MODE_PRIVATE)
            val history = prefs.getString("history", "[]") ?: "[]"
            try {
                val array = JSONArray(history)
                val newObj = JSONObject(data.toString())
                
                // Keep only last 20
                val newArray = JSONArray()
                newArray.put(newObj)
                for (i in 0 until Math.min(array.length(), 19)) {
                    newArray.put(array.get(i))
                }
                prefs.edit().putString("history", newArray.toString()).apply()
            } catch (e: Exception) {
                Log.e("FinancialNotification", "Error updating diagnostics", e)
            }
        }

        fun logTransactionAttempt(context: Context, info: ParsedTransactionInfo, accepted: Boolean) {
            val data = JSObject().apply {
                put("type", "ATTEMPT")
                put("accepted", accepted)
                put("amount", info.amount)
                put("merchant", info.merchant)
                put("source", info.extractionSource)
                put("confidence", info.confidenceScore)
                put("txnType", info.type)
                put("rawText", info.rawText)
                put("normalizedText", info.normalizedText)
                put("matchedKeywords", JSArray(info.matchedKeywords))
                put("negativeKeywords", JSArray(info.negativeKeywords))
                put("isPromotional", info.isPromotional)
                put("rejectionReason", info.rejectionReason ?: "")
                put("timestamp", info.timestamp)
                
                val breakdown = JSObject()
                info.scoreBreakdown.forEach { (k, v) -> breakdown.put(k, v) }
                put("scoreBreakdown", breakdown)
            }
            addToDiagnostics(context, data)
        }

        fun logRejection(context: Context, text: String, source: String, reason: String, keywords: List<String> = emptyList()) {
            val data = JSObject().apply {
                put("type", "REJECTION")
                put("rawText", text)
                put("source", source)
                put("reason", reason)
                put("confidence", 0)
                put("matchedKeywords", JSArray(keywords))
                put("timestamp", System.currentTimeMillis())
            }
            addToDiagnostics(context, data)
        }

        fun onOverlayAction(context: Context, action: String, amount: Double, merchant: String, category: String? = null, notes: String? = null, persistedNatively: Boolean = false, isReimbursement: Boolean = false) {
            val eventId = "ACT_" + System.currentTimeMillis() + "_" + (1000..9999).random()
            val data = JSObject().apply {
                put("eventId", eventId)
                put("action", action)
                put("amount", amount)
                put("merchant", merchant)
                put("category", category)
                put("notes", notes)
                put("persistedNatively", persistedNatively)
                put("isReimbursement", isReimbursement)
            }
            
            // Always save to persistent queue
            savePendingAction(context, data)

            if (instance != null) {
                instance?.notifyListeners("overlayAction", data)
            }
        }

        private fun savePendingTransaction(context: Context, data: JSObject) {
            val prefs = context.getSharedPreferences("FinancialNotificationPrefs", Context.MODE_PRIVATE)
            val current = prefs.getStringSet("pending_transactions", mutableSetOf()) ?: mutableSetOf()
            val updated = mutableSetOf<String>().apply {
                addAll(current)
                add(data.toString())
            }
            prefs.edit().putStringSet("pending_transactions", updated).apply()
            Log.d("FinancialNotification", "Saved pending transaction to persistent queue.")
        }

        private fun savePendingAction(context: Context, data: JSObject) {
            val prefs = context.getSharedPreferences("FinancialNotificationPrefs", Context.MODE_PRIVATE)
            val current = prefs.getStringSet("pending_actions", mutableSetOf()) ?: mutableSetOf()
            val updated = mutableSetOf<String>().apply {
                addAll(current)
                add(data.toString())
            }
            prefs.edit().putStringSet("pending_actions", updated).apply()
        }
    }

    override fun load() {
        super.load()
        instance = this
        docScannerLauncher = bridge.registerForActivityResult(
            ActivityResultContracts.StartIntentSenderForResult()
        ) { result ->
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val savedId = pendingDocScanCallId ?: prefs.getString(KEY_PENDING_DOC_SCAN_CALL_ID, null)
            pendingDocScanCallId = null
            prefs.edit().remove(KEY_PENDING_DOC_SCAN_CALL_ID).apply()

            val call = savedId?.let { bridge.getSavedCall(it) }
            if (call == null) {
                Log.w("FinancialNotification", "docScannerLauncher received result but no saved PluginCall found.")
                return@registerForActivityResult
            }

            if (result.resultCode != android.app.Activity.RESULT_OK || result.data == null) {
                call.reject("Document scan cancelled")
                bridge.releaseCall(call)
                return@registerForActivityResult
            }

            val scanResult = GmsDocumentScanningResult.fromActivityResultIntent(result.data)
            val pageUri = scanResult?.pages?.firstOrNull()?.imageUri
            if (pageUri == null) {
                call.reject("No scanned page returned")
                bridge.releaseCall(call)
                return@registerForActivityResult
            }

            Thread {
                try {
                    val bitmap = decodeScaledBitmapFromStream(
                        { context.contentResolver.openInputStream(pageUri) },
                        1400
                    )
                    if (bitmap == null) {
                        call.reject("Failed to decode scanned image")
                        bridge.releaseCall(call)
                        return@Thread
                    }

                    val out = java.io.ByteArrayOutputStream()
                    bitmap.compress(android.graphics.Bitmap.CompressFormat.JPEG, 80, out)
                    val jpegBytes = out.toByteArray()

                    // Persist directly into Directory.Data/buxman_media so receipt survives even large bridge transfers
                    var mediaRef: String? = null
                    try {
                        val mediaDir = java.io.File(context.filesDir, "buxman_media")
                        if (!mediaDir.exists()) mediaDir.mkdirs()
                        val fileName = "wallet_${System.currentTimeMillis()}.jpg"
                        val destFile = java.io.File(mediaDir, fileName)
                        java.io.FileOutputStream(destFile).use { fos ->
                            fos.write(jpegBytes)
                        }
                        mediaRef = "media://fs/buxman_media/$fileName"
                    } catch (ioEx: Exception) {
                        Log.w("FinancialNotification", "Could not persist scanned JPEG natively, returning dataUrl only", ioEx)
                    }

                    val b64 = android.util.Base64.encodeToString(jpegBytes, android.util.Base64.NO_WRAP)
                    val dataUrl = "data:image/jpeg;base64,$b64"

                    val image = InputImage.fromBitmap(bitmap, 0)
                    val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
                    recognizer.process(image)
                        .addOnSuccessListener { visionText ->
                            call.resolve(JSObject().apply {
                                put("dataUrl", dataUrl)
                                if (mediaRef != null) put("mediaRef", mediaRef)
                                put("text", visionText.text ?: "")
                            })
                            bridge.releaseCall(call)
                        }
                        .addOnFailureListener {
                            call.resolve(JSObject().apply {
                                put("dataUrl", dataUrl)
                                if (mediaRef != null) put("mediaRef", mediaRef)
                                put("text", "")
                            })
                            bridge.releaseCall(call)
                        }
                } catch (e: Exception) {
                    call.reject("Failed to process scanned document", e)
                    bridge.releaseCall(call)
                }
            }.start()
        }
        speechLauncher = bridge.registerForActivityResult(
            ActivityResultContracts.StartActivityForResult()
        ) { result ->
            val call = pendingSpeechCall
            pendingSpeechCall = null
            if (call == null) return@registerForActivityResult

            if (result.resultCode != android.app.Activity.RESULT_OK || result.data == null) {
                call.reject("Speech recognition cancelled")
                return@registerForActivityResult
            }

            val matches = result.data?.getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS)
                ?: arrayListOf()
            call.resolve(JSObject().apply {
                put("text", matches.firstOrNull() ?: "")
                put("matches", JSArray(matches))
            })
        }
        Log.d("FinancialNotification", "FinancialNotificationPlugin initialized successfully.")
    }

    private fun isMiuiDevice(): Boolean {
        return try {
            val buildClass = Class.forName("miui.os.Build")
            buildClass != null
        } catch (e: Exception) {
            val manufacturer = android.os.Build.MANUFACTURER.lowercase(java.util.Locale.US)
            manufacturer.contains("xiaomi") || manufacturer.contains("redmi") || manufacturer.contains("poco")
        }
    }

    private fun openMiuiPermissionEditor(context: Context): Boolean {
        return try {
            val intent = Intent("miui.intent.action.APP_PERM_EDITOR").apply {
                setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity")
                putExtra("extra_pkgname", context.packageName)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            true
        } catch (e: Exception) {
            Log.e("FinancialNotification", "Failed to open MIUI App Perm Editor directly", e)
            false
        }
    }

    @PluginMethod
    fun openMiuiPermissionSettings(call: PluginCall) {
        val success = openMiuiPermissionEditor(context)
        val result = JSObject().apply {
            put("success", success)
        }
        call.resolve(result)
    }

    @PluginMethod
    fun checkFinancialPermissions(call: PluginCall) {
        val notificationsEnabled = isNotificationServiceEnabled()
        if (notificationsEnabled && !com.pixel.reimburse.transactions.TransactionNotificationListener.isConnected) {
            Log.d("FinancialNotification", "Notification listener enabled but not connected. Rebinding...")
            com.pixel.reimburse.transactions.TransactionNotificationListener.rebindService(context)
        }

        val smsGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.M ||
            (context.checkSelfPermission(android.Manifest.permission.READ_SMS) == android.content.pm.PackageManager.PERMISSION_GRANTED)

        val result = JSObject().apply {
            put("notifications", notificationsEnabled)
            put("overlay", Settings.canDrawOverlays(context))
            put("sms", smsGranted)
            put("isMiui", isMiuiDevice())
        }
        call.resolve(result)
    }

    @PluginMethod
    fun checkSmsPermission(call: PluginCall) {
        val granted = Build.VERSION.SDK_INT < Build.VERSION_CODES.M ||
            (context.checkSelfPermission(android.Manifest.permission.READ_SMS) == android.content.pm.PackageManager.PERMISSION_GRANTED)
        val result = JSObject().apply {
            put("granted", granted)
        }
        call.resolve(result)
    }

    @PluginMethod
    fun requestSmsPermission(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M ||
            context.checkSelfPermission(android.Manifest.permission.READ_SMS) == android.content.pm.PackageManager.PERMISSION_GRANTED) {
            val result = JSObject().apply {
                put("granted", true)
            }
            call.resolve(result)
            return
        }
        requestPermissionForAlias("sms", call, "smsPermsCallback")
    }

    @PermissionCallback
    private fun smsPermsCallback(call: PluginCall) {
        val granted = Build.VERSION.SDK_INT < Build.VERSION_CODES.M ||
            (context.checkSelfPermission(android.Manifest.permission.READ_SMS) == android.content.pm.PackageManager.PERMISSION_GRANTED)
        val result = JSObject().apply {
            put("granted", granted)
        }
        call.resolve(result)
    }

    @PluginMethod
    fun openAppSettings(call: PluginCall) {
        try {
            val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.fromParts("package", context.packageName, null)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            val result = JSObject().apply {
                put("success", true)
            }
            call.resolve(result)
        } catch (e: Exception) {
            Log.e("FinancialNotification", "Failed to open app settings", e)
            call.reject("Failed to open app settings: ${e.message}", e)
        }
    }

    @PluginMethod
    fun scanSmsInbox(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
            context.checkSelfPermission(android.Manifest.permission.READ_SMS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            call.reject("READ_SMS permission not granted")
            return
        }

        val startDateMs = call.getDouble("startDate")?.toLong() 
            ?: (System.currentTimeMillis() - 7 * 24 * 60 * 60 * 1000L)

        val transactions = JSArray()
        val uri = Uri.parse("content://sms/inbox")
        val projection = arrayOf("_id", "address", "body", "date")
        val selection = "date >= ?"
        val selectionArgs = arrayOf(startDateMs.toString())
        val sortOrder = "date DESC"

        try {
            val cursor = context.contentResolver.query(uri, projection, selection, selectionArgs, sortOrder)
            cursor?.use { c ->
                val bodyIdx = c.getColumnIndex("body")
                val addressIdx = c.getColumnIndex("address")
                val dateIdx = c.getColumnIndex("date")

                while (c.moveToNext()) {
                    val body = if (bodyIdx != -1) c.getString(bodyIdx) ?: "" else ""
                    val address = if (addressIdx != -1) c.getString(addressIdx) ?: "SMS" else "SMS"
                    val date = if (dateIdx != -1) c.getLong(dateIdx) else System.currentTimeMillis()

                    if (body.isBlank()) continue

                    val info = com.pixel.reimburse.transactions.TransactionParser.parseTransaction(
                        text = body,
                        packageName = address,
                        title = "SMS Inbox",
                        extractionSource = "SmsInboxScanner"
                    )

                    if (!info.isPromotional && info.confidenceScore >= 40 && info.amount > 0 && (info.type == "debit" || info.type == "credit")) {
                        val obj = JSObject().apply {
                            put("amount", info.amount)
                            put("merchant", info.merchant)
                            put("source", info.sourceApp)
                            put("type", info.type)
                            put("confidence", info.confidenceScore)
                            put("rawText", info.rawText)
                            put("timestamp", date)
                            put("transactionId", info.transactionId)
                            put("account", info.account ?: "")
                        }
                        transactions.put(obj)
                    }
                }
            }

            val res = JSObject().apply {
                put("transactions", transactions)
                put("count", transactions.length())
            }
            call.resolve(res)
        } catch (e: Exception) {
            Log.e("FinancialNotification", "Error scanning SMS inbox", e)
            call.reject("Failed to query SMS inbox: ${e.message}", e)
        }
    }

    @PluginMethod
    fun flushPendingQueue(call: PluginCall) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

        val transactions = prefs.getStringSet("pending_transactions", null)
        if (transactions != null) {
            for (txStr in transactions) {
                try {
                    notifyListeners("transactionDetected", JSObject(txStr))
                } catch (e: Exception) {
                    Log.e("FinancialNotification", "Failed to parse stored transaction", e)
                }
            }
            prefs.edit().remove("pending_transactions").apply()
        }

        val actions = prefs.getStringSet("pending_actions", null)
        if (actions != null) {
            for (actionStr in actions) {
                try {
                    notifyListeners("overlayAction", JSObject(actionStr))
                } catch (e: Exception) {
                    Log.e("FinancialNotification", "Failed to parse stored action", e)
                }
            }
            prefs.edit().remove("pending_actions").apply()
        }

        call.resolve()
    }

    @PluginMethod
    fun openNotificationSettings(call: PluginCall) {
        val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun openOverlaySettings(call: PluginCall) {
        val intent = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:${context.packageName}"))
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun updateCategories(call: PluginCall) {
        val cats = call.getArray("categories")
        if (cats != null) {
            val list = mutableListOf<String>()
            for (i in 0 until cats.length()) {
                list.add(cats.getString(i))
            }
            TransactionOverlayService.updateCategories(list)
        }
        call.resolve()
    }

    @PluginMethod
    fun requestIgnoreBatteryOptimizations(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                Uri.parse("package:${context.packageName}"))
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
        }
        call.resolve()
    }

    @PluginMethod
    fun isIgnoringBatteryOptimizations(call: PluginCall) {
        val powerManager = context.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
        val result = JSObject().apply {
            put("isIgnoring", if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                powerManager.isIgnoringBatteryOptimizations(context.packageName)
            } else {
                true
            })
        }
        call.resolve(result)
    }

    @PluginMethod
    fun simulateTransaction(call: PluginCall) {
        val amount = call.getDouble("amount") ?: 1250.0
        val merchant = call.getString("merchant") ?: "STARBUCKS"
        val appName = call.getString("appName") ?: "GPay"

        Log.d("FinancialNotification", "Simulating transaction: $merchant, $amount")

        val info = ParsedTransactionInfo(
            amount = amount,
            merchant = merchant,
            sourceApp = appName,
            confidenceScore = 100,
            type = "debit",
            transactionId = "SIM${System.currentTimeMillis()}",
            rawText = "Simulated transaction for testing",
            timestamp = System.currentTimeMillis()
        )

        onTransactionCaptured(context, info)

        try {
            val intent = Intent(context, TransactionOverlayService::class.java).apply {
                putExtra("amount", info.amount)
                putExtra("merchant", info.merchant)
                putExtra("appName", info.sourceApp)
                putExtra("rawText", info.rawText)
                putExtra("type", info.type)
                putExtra("account", info.account ?: "")
            }
            context.startService(intent)
        } catch (e: Exception) {
            Log.e("FinancialNotification", "Failed starting TransactionOverlayService", e)
        }

        call.resolve()
    }

    @PluginMethod
    fun simulateNotification(call: PluginCall) {
        val title = call.getString("title") ?: "GPay"
        val text = call.getString("text") ?: "Paid ₹850 to Zomato"
        val packageName = call.getString("packageName") ?: "com.google.android.apps.nbu.paisa.user"

        com.pixel.reimburse.transactions.TransactionDetector.processTransactionContent(
            context = context,
            text = "$title $text",
            packageName = packageName,
            title = title,
            source = "SimulatedNotification"
        )
        call.resolve()
    }

    @PluginMethod
    fun simulateSms(call: PluginCall) {
        val sender = call.getString("sender") ?: "VM-HDFCBK"
        val body = call.getString("body") ?: "Your A/c XXXX is debited with INR 450.00 towards Zomato on 12-05-26. Ref: 987654321"

        com.pixel.reimburse.transactions.TransactionDetector.processTransactionContent(
            context = context,
            text = body,
            packageName = sender,
            title = "SMS",
            source = "SimulatedSms"
        )
        call.resolve()
    }

    @PluginMethod
    fun simulateGPayTransaction(call: PluginCall) {
        val amount = call.getDouble("amount") ?: 1500.0
        val merchant = call.getString("merchant") ?: "Swiggy Instamart"

        val info = ParsedTransactionInfo(
            amount = amount,
            merchant = merchant,
            sourceApp = "GPay",
            confidenceScore = 100,
            type = "debit",
            transactionId = "SIM${System.currentTimeMillis()}",
            rawText = "Paid ₹$amount to $merchant",
            timestamp = System.currentTimeMillis()
        )
        onTransactionCaptured(context, info)

        try {
            val intent = Intent(context, TransactionOverlayService::class.java).apply {
                putExtra("amount", info.amount)
                putExtra("merchant", info.merchant)
                putExtra("appName", info.sourceApp)
                putExtra("rawText", info.rawText)
                putExtra("type", info.type)
                putExtra("account", info.account ?: "")
            }
            context.startService(intent)
        } catch (e: Exception) {}

        call.resolve()
    }

    @PluginMethod
    fun getDiagnostics(call: PluginCall) {
        val prefs = context.getSharedPreferences("FinancialDiagnostics", Context.MODE_PRIVATE)
        val history = prefs.getString("history", "[]") ?: "[]"
        val result = JSObject()
        try {
            result.put("history", JSArray(history))
        } catch (e: Exception) {
            result.put("history", JSArray())
        }
        call.resolve(result)
    }

    @PluginMethod
    fun clearDiagnostics(call: PluginCall) {
        val prefs = context.getSharedPreferences("FinancialDiagnostics", Context.MODE_PRIVATE)
        prefs.edit().remove("history").apply()
        call.resolve()
    }

    @PluginMethod
    fun forceOverlay(call: PluginCall) {
        val amount = call.getDouble("amount") ?: 999.0
        val merchant = call.getString("merchant") ?: "Forced Overlay Test"
        val appName = call.getString("appName") ?: "Debug"
        val type = call.getString("type") ?: "debit"

        try {
            val intent = Intent(context, TransactionOverlayService::class.java).apply {
                putExtra("amount", amount)
                putExtra("merchant", merchant)
                putExtra("appName", appName)
                putExtra("rawText", "Forced manually from developer options")
                putExtra("type", type)
            }
            context.startService(intent)
        } catch (e: Exception) {}

        call.resolve()
    }

    @PluginMethod
    fun acknowledgeEvent(call: PluginCall) {
        val id = call.getString("id")
        if (id != null) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            
            val actions = prefs.getStringSet("pending_actions", mutableSetOf()) ?: mutableSetOf()
            val updatedActions = actions.filterNot { it.contains(id) }.toMutableSet()
            prefs.edit().putStringSet("pending_actions", updatedActions).apply()

            val txs = prefs.getStringSet("pending_transactions", mutableSetOf()) ?: mutableSetOf()
            val updatedTxs = txs.filterNot { it.contains(id) }.toMutableSet()
            prefs.edit().putStringSet("pending_transactions", updatedTxs).apply()
        }
        call.resolve()
    }

    @PluginMethod
    fun updateWidgets(call: PluginCall) {
        try {
            val appWidgetManager = android.appwidget.AppWidgetManager.getInstance(context)
            
            // Trigger Budget Widget update
            val budgetWidgetIntent = Intent(context, com.pixel.reimburse.widgets.BudgetWidgetProvider::class.java).apply {
                action = android.appwidget.AppWidgetManager.ACTION_APPWIDGET_UPDATE
            }
            val budgetWidgetIds = appWidgetManager.getAppWidgetIds(
                android.content.ComponentName(context, com.pixel.reimburse.widgets.BudgetWidgetProvider::class.java)
            )
            budgetWidgetIntent.putExtra(android.appwidget.AppWidgetManager.EXTRA_APPWIDGET_IDS, budgetWidgetIds)
            context.sendBroadcast(budgetWidgetIntent)

            // Trigger Quick Actions Widget update
            val actionsWidgetIntent = Intent(context, com.pixel.reimburse.widgets.QuickActionsWidgetProvider::class.java).apply {
                action = android.appwidget.AppWidgetManager.ACTION_APPWIDGET_UPDATE
            }
            val actionsWidgetIds = appWidgetManager.getAppWidgetIds(
                android.content.ComponentName(context, com.pixel.reimburse.widgets.QuickActionsWidgetProvider::class.java)
            )
            actionsWidgetIntent.putExtra(android.appwidget.AppWidgetManager.EXTRA_APPWIDGET_IDS, actionsWidgetIds)
            context.sendBroadcast(actionsWidgetIntent)

            Log.d("FinancialNotification", "Successfully sent update broadcast to widgets.")
            call.resolve()
        } catch (e: Exception) {
            Log.e("FinancialNotification", "Error forcing widget update", e)
            call.reject("Failed to update widgets", e)
        }
    }

    @PluginMethod
    fun scheduleReminder(call: PluginCall) {
        val id = call.getString("id") ?: return call.reject("ID is required")
        val title = call.getString("title") ?: "Split Bill Reminder"
        val body = call.getString("body") ?: "Pending payment reminder"
        val delaySeconds = call.getInt("delaySeconds") ?: 10

        Log.d("FinancialNotification", "Scheduling reminder ($id): '$title' - '$body' in $delaySeconds seconds")

        cancelScheduledReminder(id)

        val runnable = Runnable {
            try {
                NotificationHelper.showSplitReminderNotification(context, title, body)
                scheduledRunnables.remove(id)
                Log.d("FinancialNotification", "Reminder notification posted successfully for $id")
            } catch (e: Exception) {
                Log.e("FinancialNotification", "Failed to post reminder notification for $id", e)
            }
        }

        scheduledRunnables[id] = runnable
        handler.postDelayed(runnable, delaySeconds * 1000L)

        call.resolve()
    }

    @PluginMethod
    fun cancelReminder(call: PluginCall) {
        val id = call.getString("id") ?: return call.reject("ID is required")
        cancelScheduledReminder(id)
        call.resolve()
    }

    @PluginMethod
    fun setPrivacyScreen(call: PluginCall) {
        val enabled = call.getBoolean("enabled") ?: false
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putBoolean("privacy_screen", enabled).apply()
        activity?.runOnUiThread {
            if (enabled) {
                activity?.window?.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
            } else {
                activity?.window?.clearFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
            }
        }
        call.resolve()
    }

    @PluginMethod
    fun recognizeText(call: PluginCall) {
        val rawBase64 = call.getString("imageBase64")
        val rawFilePath = call.getString("filePath")
        if (rawBase64.isNullOrBlank() && rawFilePath.isNullOrBlank()) {
            call.reject("imageBase64 or filePath is required")
            return
        }
        Thread {
            try {
                val bitmap: android.graphics.Bitmap? = when {
                    !rawFilePath.isNullOrBlank() -> {
                        val relPath = rawFilePath.removePrefix("media://fs/")
                        val file = java.io.File(context.filesDir, relPath)
                        if (!file.exists()) null
                        else decodeScaledBitmapFromStream({ java.io.FileInputStream(file) }, 1600)
                    }
                    rawBase64 != null && rawBase64.startsWith("media://fs/") -> {
                        val relPath = rawBase64.removePrefix("media://fs/")
                        val file = java.io.File(context.filesDir, relPath)
                        if (!file.exists()) null
                        else decodeScaledBitmapFromStream({ java.io.FileInputStream(file) }, 1600)
                    }
                    else -> {
                        val pureB64 = if (rawBase64!!.contains(",")) rawBase64.substringAfter(",") else rawBase64
                        val bytes = android.util.Base64.decode(pureB64, android.util.Base64.DEFAULT)
                        decodeScaledBitmapFromStream({ java.io.ByteArrayInputStream(bytes) }, 1600)
                    }
                }
                if (bitmap == null) {
                    call.reject("Invalid image data")
                    return@Thread
                }
                val image = InputImage.fromBitmap(bitmap, 0)
                val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
                recognizer.process(image)
                    .addOnSuccessListener { visionText ->
                        call.resolve(JSObject().apply {
                            put("text", visionText.text ?: "")
                        })
                    }
                    .addOnFailureListener { e ->
                        call.reject("ML Kit OCR failed", e)
                    }
            } catch (e: Exception) {
                call.reject("Failed to decode image for OCR", e)
            }
        }.start()
    }

    @PluginMethod
    fun scanDocument(call: PluginCall) {
        val act = activity
        val launcher = docScannerLauncher
        if (act == null || launcher == null) {
            call.reject("Document scanner unavailable")
            return
        }
        bridge.saveCall(call)
        pendingDocScanCallId = call.callbackId
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_PENDING_DOC_SCAN_CALL_ID, call.callbackId)
            .apply()

        val options = GmsDocumentScannerOptions.Builder()
            .setGalleryImportAllowed(true)
            .setPageLimit(1)
            .setResultFormats(GmsDocumentScannerOptions.RESULT_FORMAT_JPEG)
            .setScannerMode(GmsDocumentScannerOptions.SCANNER_MODE_FULL)
            .build()
        val scanner = GmsDocumentScanning.getClient(options)
        scanner.getStartScanIntent(act)
            .addOnSuccessListener { intentSender ->
                launcher.launch(IntentSenderRequest.Builder(intentSender).build())
            }
            .addOnFailureListener { e ->
                pendingDocScanCallId = null
                context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .remove(KEY_PENDING_DOC_SCAN_CALL_ID)
                    .apply()
                bridge.releaseCall(call)
                call.reject("Could not launch ML Kit document scanner", e)
            }
    }

    private fun resolveVoskAssetDir(): String? {
        return try {
            val candidates = listOf("vosk-model-small-en-in-0.4", "vosk-model-en-in")
            candidates.firstOrNull { dir ->
                val list = context.assets.list(dir)
                list != null && list.isNotEmpty()
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun hasBundledVoskModel(): Boolean {
        return try {
            val unpacked = File(context.filesDir, "vosk-model-en-in")
            if (unpacked.exists() && unpacked.isDirectory) return true
            resolveVoskAssetDir() != null
        } catch (_: Exception) {
            false
        }
    }

    private fun stopVoskInternal() {
        voskTimeoutRunnable?.let { voskTimeoutHandler.removeCallbacks(it) }
        voskTimeoutRunnable = null
        try {
            voskSpeechService?.stop()
            voskSpeechService?.shutdown()
        } catch (_: Exception) {
        }
        voskSpeechService = null
    }

    private fun startVoskRecognition(call: PluginCall) {
        stopVoskInternal()
        pendingVoskCall = call

        val beginListening: (Model) -> Unit = { model ->
            try {
                val recognizer = Recognizer(model, 16000.0f)
                val service = SpeechService(recognizer, 16000.0f)
                voskSpeechService = service

                val finishWithText: (String) -> Unit = { spoken ->
                    stopVoskInternal()
                    val activeCall = pendingVoskCall
                    pendingVoskCall = null
                    if (activeCall != null) {
                        activeCall.resolve(JSObject().apply {
                            put("text", spoken)
                            put("engine", "vosk")
                        })
                    }
                }

                val timeoutTask = Runnable {
                    finishWithText("")
                }
                voskTimeoutRunnable = timeoutTask
                voskTimeoutHandler.postDelayed(timeoutTask, 7000)

                service.startListening(object : RecognitionListener {
                    override fun onPartialResult(hypothesis: String?) {
                        // Reset silence timeout while user is speaking
                        try {
                            val partial = JSONObject(hypothesis ?: "{}").optString("partial", "").trim()
                            if (partial.isNotEmpty()) {
                                voskTimeoutRunnable?.let {
                                    voskTimeoutHandler.removeCallbacks(it)
                                    voskTimeoutHandler.postDelayed(it, 3500)
                                }
                            }
                        } catch (_: Exception) {
                        }
                    }

                    override fun onResult(hypothesis: String?) {
                        try {
                            val text = JSONObject(hypothesis ?: "{}").optString("text", "").trim()
                            if (text.isNotEmpty()) {
                                finishWithText(text)
                            }
                        } catch (_: Exception) {
                        }
                    }

                    override fun onFinalResult(hypothesis: String?) {
                        try {
                            val text = JSONObject(hypothesis ?: "{}").optString("text", "").trim()
                            finishWithText(text)
                        } catch (_: Exception) {
                            finishWithText("")
                        }
                    }

                    override fun onError(e: Exception?) {
                        stopVoskInternal()
                        val activeCall = pendingVoskCall
                        pendingVoskCall = null
                        if (activeCall != null) {
                            // Fall back to system recognizer if Vosk audio capture fails
                            launchSystemSpeechRecognizer(activeCall)
                        }
                    }

                    override fun onTimeout() {
                        finishWithText("")
                    }
                })
            } catch (e: IOException) {
                stopVoskInternal()
                pendingVoskCall = null
                launchSystemSpeechRecognizer(call)
            }
        }

        val cached = voskModel
        if (cached != null) {
            beginListening(cached)
            return
        }

        val assetDir = resolveVoskAssetDir()
        if (assetDir == null) {
            val unpacked = File(context.filesDir, "vosk-model-en-in")
            if (unpacked.exists() && unpacked.isDirectory) {
                try {
                    val model = Model(unpacked.absolutePath)
                    voskModel = model
                    beginListening(model)
                    return
                } catch (_: Exception) {
                }
            }
            pendingVoskCall = null
            launchSystemSpeechRecognizer(call)
            return
        }

        StorageService.unpack(
            context,
            assetDir,
            "vosk-model-en-in",
            { model ->
                voskModel = model
                beginListening(model)
            },
            { _ ->
                pendingVoskCall = null
                launchSystemSpeechRecognizer(call)
            }
        )
    }

    @PermissionCallback
    private fun microphonePermsCallback(call: PluginCall) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            startVoskRecognition(call)
        } else {
            launchSystemSpeechRecognizer(call)
        }
    }

    private fun launchSystemSpeechRecognizer(call: PluginCall) {
        val launcher = speechLauncher
        if (launcher == null) {
            call.reject("Speech recognizer unavailable")
            return
        }
        val prompt = call.getString("prompt") ?: "Speak your expense..."
        val language = call.getString("language") ?: "en-IN"
        val preferOffline = call.getBoolean("preferOffline") ?: true

        val intent = Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL, android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE, language)
            putExtra(android.speech.RecognizerIntent.EXTRA_PROMPT, prompt)
            putExtra(android.speech.RecognizerIntent.EXTRA_PREFER_OFFLINE, preferOffline)
            putExtra(android.speech.RecognizerIntent.EXTRA_MAX_RESULTS, 3)
        }
        try {
            pendingSpeechCall = call
            launcher.launch(intent)
        } catch (e: Exception) {
            pendingSpeechCall = null
            call.reject("Speech recognition activity not available", e)
        }
    }

    @PluginMethod
    fun recognizeSpeech(call: PluginCall) {
        if (hasBundledVoskModel()) {
            if (getPermissionState("microphone") == PermissionState.GRANTED) {
                startVoskRecognition(call)
            } else {
                requestPermissionForAlias("microphone", call, "microphonePermsCallback")
            }
            return
        }
        launchSystemSpeechRecognizer(call)
    }

    @PluginMethod
    fun stopSpeech(call: PluginCall) {
        stopVoskInternal()
        pendingVoskCall?.resolve(JSObject().put("text", ""))
        pendingVoskCall = null
        call.resolve()
    }

    private fun isNotificationServiceEnabled(): Boolean {
        val enabledListeners = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners")
        return enabledListeners != null && enabledListeners.contains(context.packageName)
    }
}
