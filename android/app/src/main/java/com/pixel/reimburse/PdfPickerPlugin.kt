package com.pixel.reimburse

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import android.util.Base64
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "PdfPicker")
class PdfPickerPlugin : Plugin() {

    @PluginMethod
    fun pickPdf(call: PluginCall) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "application/pdf"
        }
        startActivityForResult(call, intent, "handlePickPdfResult")
    }

    @ActivityCallback
    private fun handlePickPdfResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return

        if (result.resultCode != Activity.RESULT_OK) {
            call.reject("PDF selection cancelled")
            return
        }

        val uri: Uri? = result.data?.data
        if (uri == null) {
            call.reject("No PDF file selected")
            return
        }

        try {
            val resolver = context.contentResolver
            var fileName = "statement.pdf"
            resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    if (idx >= 0) {
                        val name = cursor.getString(idx)
                        if (!name.isNullOrBlank()) fileName = name
                    }
                }
            }

            val bytes = resolver.openInputStream(uri)?.use { it.readBytes() }
            if (bytes == null || bytes.isEmpty()) {
                call.reject("Could not read PDF file")
                return
            }

            val ret = JSObject().apply {
                put("name", fileName)
                put("base64", Base64.encodeToString(bytes, Base64.NO_WRAP))
            }
            call.resolve(ret)
        } catch (e: Exception) {
            call.reject("Failed to read PDF: ${e.message}")
        }
    }
}
