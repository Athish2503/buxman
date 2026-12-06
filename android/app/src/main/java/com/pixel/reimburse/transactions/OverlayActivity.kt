package com.pixel.reimburse.transactions

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ObjectAnimator
import android.animation.ValueAnimator
import android.content.Context
import android.content.res.ColorStateList
import android.os.Build
import android.os.Bundle
import android.transition.AutoTransition
import android.transition.TransitionManager
import android.util.Log
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.animation.AccelerateInterpolator
import android.view.animation.DecelerateInterpolator
import android.view.animation.OvershootInterpolator
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.view.ContextThemeWrapper
import androidx.core.content.ContextCompat
import com.google.android.material.chip.Chip
import com.pixel.reimburse.R
import com.pixel.reimburse.FinancialNotificationPlugin
import com.pixel.reimburse.databinding.LayoutTransactionOverlayBinding

class OverlayActivity : AppCompatActivity() {

    private lateinit var binding: LayoutTransactionOverlayBinding
    private var selectedCategory: String? = null
    private var isSavingOrDismissing = false
    private var pulseAnimator: ObjectAnimator? = null

    // Default categories if loading from storage fails
    private var categories: List<String> = listOf("Meals", "Travel", "Shopping", "Health", "Other")

    companion object {
        private const val TAG = "TRANSACTION_DEBUG"
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Log.d(TAG, "OverlayActivity created and initializing UI components directly.")

        val amount = intent.getDoubleExtra("amount", 0.0)
        val merchant = intent.getStringExtra("merchant") ?: "Unknown Merchant"
        val appName = intent.getStringExtra("appName") ?: "System"
        val rawText = intent.getStringExtra("rawText") ?: ""
        val type = intent.getStringExtra("type") ?: "debit"
        val confidenceScore = intent.getIntExtra("confidenceScore", 0)
        val account = intent.getStringExtra("account") ?: ""

        // Inflate using view binding
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                window.addFlags(WindowManager.LayoutParams.FLAG_BLUR_BEHIND)
                window.setBackgroundBlurRadius(48)
            }
            binding = LayoutTransactionOverlayBinding.inflate(layoutInflater)
            setContentView(binding.root)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to inflate overlay layout inside activity", e)
            finish()
            return
        }

        setupUI(amount, merchant, appName, type, account)
        setupAnimations()
    }

    override fun onNewIntent(intent: android.content.Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        Log.d(TAG, "OverlayActivity onNewIntent called, refreshing UI components.")
        
        // Reset state flags
        isSavingOrDismissing = false
        binding.layoutSuccessAnimation.visibility = View.GONE
        
        val amount = intent.getDoubleExtra("amount", 0.0)
        val merchant = intent.getStringExtra("merchant") ?: "Unknown Merchant"
        val appName = intent.getStringExtra("appName") ?: "System"
        val type = intent.getStringExtra("type") ?: "debit"
        val account = intent.getStringExtra("account") ?: ""

        setupUI(amount, merchant, appName, type, account)
        setupAnimations()
    }

    private fun startPulseAnimation() {
        pulseAnimator?.cancel()
        pulseAnimator = ObjectAnimator.ofFloat(binding.ivHeaderDot, "alpha", 1.0f, 0.25f, 1.0f).apply {
            duration = 1400
            repeatCount = ValueAnimator.INFINITE
            start()
        }
    }

    private fun formatCategoryLabel(category: String): String {
        val lower = category.lowercase()
        return when {
            lower.contains("meal") || lower.contains("food") || lower.contains("dining") -> "🍔 $category"
            lower.contains("travel") || lower.contains("ride") || lower.contains("cab") || lower.contains("fuel") -> "🚕 $category"
            lower.contains("shop") || lower.contains("store") || lower.contains("retail") -> "🛍️ $category"
            lower.contains("health") || lower.contains("med") || lower.contains("doctor") -> "🏥 $category"
            lower.contains("salary") || lower.contains("income") || lower.contains("payroll") -> "💼 $category"
            lower.contains("refund") -> "↩️ $category"
            lower.contains("gift") -> "🎁 $category"
            lower.contains("bill") || lower.contains("util") || lower.contains("recharge") -> "⚡ $category"
            else -> "🏷️ $category"
        }
    }

    private fun setupUI(amount: Double, merchant: String, appName: String, type: String, account: String) {
        val isCredit = type == "credit"
        val isQuickAdd = appName == "Widget" && merchant.isBlank() && amount == 0.0
        // Indigo Flow Semantic Accents
        val primaryColor = ContextCompat.getColor(this, R.color.colorPrimary)
        val accentColor = when {
            isQuickAdd -> ContextCompat.getColor(this, R.color.quick_add_accent)
            isCredit -> ContextCompat.getColor(this, R.color.credit_accent)
            else -> ContextCompat.getColor(this, R.color.debit_accent)
        }
        val textPrimaryColor = ContextCompat.getColor(this, R.color.text_primary)
        val pillBgColor = ContextCompat.getColor(this, R.color.glass_pill_bg)
        val pillStrokeColor = ContextCompat.getColor(this, R.color.glass_pill_stroke)
        val displayMerchant = when {
            isQuickAdd -> "Enter merchant name below"
            merchant.isBlank() || merchant == "UNKNOWN MERCHANT" -> "Unknown Merchant"
            else -> merchant
        }
        val displayAccount = if (account.isBlank()) "Account ending ****" else account

        // Value Hierarchy
        if (isQuickAdd) {
            binding.tvOverlayAmount.visibility = View.GONE
            binding.tvOverlayMerchant.visibility = View.GONE
            binding.etQuickAmount.visibility = View.VISIBLE
            binding.tvAmountPrefix.visibility = View.VISIBLE
            binding.etQuickVendor.visibility = View.VISIBLE
            binding.etQuickAmount.requestFocus()
        } else {
            binding.tvOverlayAmount.text = "₹${"%.2f".format(amount)}"
            binding.tvOverlayAmount.setTextColor(accentColor)
            binding.tvOverlayMerchant.text = "$displayMerchant • $displayAccount"
            binding.tvOverlayAmount.visibility = View.VISIBLE
            binding.tvOverlayMerchant.visibility = View.VISIBLE
            binding.etQuickAmount.visibility = View.GONE
            binding.tvAmountPrefix.visibility = View.GONE
            binding.etQuickVendor.visibility = View.GONE
        }

        // Live Status Pill & Pulse Dot
        binding.tvSourceApp.text = when {
            isQuickAdd -> "Quick add"
            isCredit -> "Money received"
            else -> "Debit detected"
        }
        binding.tvSourceApp.setTextColor(accentColor)
        binding.ivHeaderDot.setColorFilter(accentColor)
        startPulseAnimation()

        // Action button tint & text
        binding.btnOverlaySave.backgroundTintList = ColorStateList.valueOf(primaryColor)
        binding.btnOverlaySave.setTextColor(0xFFFFFFFF.toInt())
        binding.btnOverlaySave.text = when {
            isQuickAdd -> "Save expense"
            isCredit -> "Record income"
            else -> "Record expense"
        }

        // Hide reimbursable switch for credit alerts
        binding.switchReimbursable.visibility = if (isCredit) View.GONE else View.VISIBLE
        binding.switchReimbursable.isChecked = false

        binding.switchSplit.visibility = if (isCredit) View.GONE else View.VISIBLE
        binding.switchSplit.isChecked = false
        binding.layoutSplitSection.visibility = View.GONE

        // Expandable split section toggle with smooth transition
        binding.switchSplit.setOnCheckedChangeListener { _, isChecked ->
            TransitionManager.beginDelayedTransition(binding.cardContainer, AutoTransition().apply { duration = 250 })
            binding.layoutSplitSection.visibility = if (isChecked) View.VISIBLE else View.GONE
            updateSplitSummary(amount)
        }

        binding.btnOverlaySaveUpi.setOnClickListener {
            val enteredUpi = binding.etOverlayUpiId.text.toString().trim()
            if (enteredUpi.isNotBlank()) {
                saveUpiIdToStorage(enteredUpi)
                binding.etOverlayUpiId.clearFocus()
                val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? android.view.inputmethod.InputMethodManager
                imm?.hideSoftInputFromWindow(binding.etOverlayUpiId.windowToken, 0)
                updateSplitSummary(amount)
            }
        }

        val contacts = loadContactsFromStorage()
        if (contacts.isEmpty()) {
            binding.tvSplitSummary.text = "No contacts found. Please add contacts in the main app."
        } else {
            binding.chipGroupSplitContacts.removeAllViews()
            contacts.forEach { (contactId, name) ->
                val themedCtx = ContextThemeWrapper(this, R.style.AppTheme)
                val chip = Chip(themedCtx, null, com.google.android.material.R.attr.chipStyle)
                chip.text = name
                chip.isCheckable = true
                chip.setTextColor(textPrimaryColor)
                chip.chipBackgroundColor = ColorStateList.valueOf(pillBgColor)
                chip.chipStrokeColor = ColorStateList.valueOf(pillStrokeColor)
                chip.chipStrokeWidth = 1f
                chip.tag = contactId

                chip.setOnCheckedChangeListener { _, isChecked ->
                    if (isChecked) {
                        chip.setTextColor(0xFFFFFFFF.toInt())
                        chip.chipBackgroundColor = ColorStateList.valueOf(primaryColor)
                        chip.chipStrokeColor = ColorStateList.valueOf(primaryColor)
                    } else {
                        chip.setTextColor(textPrimaryColor)
                        chip.chipBackgroundColor = ColorStateList.valueOf(pillBgColor)
                        chip.chipStrokeColor = ColorStateList.valueOf(pillStrokeColor)
                    }
                    updateSplitSummary(amount)
                }
                binding.chipGroupSplitContacts.addView(chip)
            }
        }

        // Category Pills setup (Pair of canonical ID -> display label)
        binding.chipGroupOverlayCategories.removeAllViews()
        val currentCategories: List<Pair<String, String>> = if (isCredit) {
            listOf(
                "salary" to "Salary",
                "refund" to "Refund",
                "cash_deposit" to "Cash Deposit",
                "gift" to "Gift",
                "other" to "Other"
            )
        } else {
            loadCategoriesWithIdsFromStorage()
        }

        currentCategories.forEach { (catId, catLabel) ->
            val themedCtx = ContextThemeWrapper(this, R.style.AppTheme)
            val chip = Chip(themedCtx, null, com.google.android.material.R.attr.chipStyle)
            chip.text = formatCategoryLabel(catLabel)
            chip.isCheckable = true
            chip.setTextColor(textPrimaryColor)
            chip.chipBackgroundColor = ColorStateList.valueOf(pillBgColor)
            chip.chipStrokeColor = ColorStateList.valueOf(pillStrokeColor)
            chip.chipStrokeWidth = 1f

            chip.setOnCheckedChangeListener { _, isChecked ->
                if (isChecked) {
                    selectedCategory = catId
                    chip.setTextColor(0xFFFFFFFF.toInt())
                    chip.chipBackgroundColor = ColorStateList.valueOf(primaryColor)
                    chip.chipStrokeColor = ColorStateList.valueOf(primaryColor)
                    chip.chipStrokeWidth = 1.5f
                } else {
                    if (selectedCategory == catId) selectedCategory = null
                    chip.setTextColor(textPrimaryColor)
                    chip.chipBackgroundColor = ColorStateList.valueOf(pillBgColor)
                    chip.chipStrokeColor = ColorStateList.valueOf(pillStrokeColor)
                    chip.chipStrokeWidth = 1f
                }
            }
            binding.chipGroupOverlayCategories.addView(chip)
        }

        // Close/Dismiss buttons
        binding.btnCloseOverlay.setOnClickListener { dismissWithAnimation() }
        binding.btnOverlayDismiss.setOnClickListener {
            FinancialNotificationPlugin.onOverlayAction(this, "dismiss", amount, merchant)
            dismissWithAnimation()
        }

        binding.btnOverlaySave.setOnClickListener {
            if (isSavingOrDismissing) return@setOnClickListener
            binding.btnOverlaySave.isEnabled = false
            
            val notes = binding.etOverlayNotes.text.toString()
            val category = selectedCategory ?: if (isCredit) "income" else "other"
            val isReimbursement = if (isCredit) false else binding.switchReimbursable.isChecked
            val splitContacts = if (binding.switchSplit.isChecked) getSelectedContacts() else emptyList()

            // In quick-add mode, read amount and merchant from editable fields
            val finalAmount = if (isQuickAdd) {
                binding.etQuickAmount.text.toString().toDoubleOrNull() ?: 0.0
            } else amount
            val finalMerchant = if (isQuickAdd) {
                binding.etQuickVendor.text.toString().trim().ifBlank { "Quick Add" }
            } else merchant

            if (isQuickAdd && finalAmount <= 0.0) {
                binding.etQuickAmount.error = "Enter an amount"
                binding.etQuickAmount.requestFocus()
                binding.btnOverlaySave.isEnabled = true
                return@setOnClickListener
            }

            Log.d(TAG, "Saving: $finalMerchant | $finalAmount | Category: $category")
            val success = persistTransactionNatively(finalAmount, finalMerchant, category, notes, type, isReimbursement, splitContacts)

            if (success) {
                FinancialNotificationPlugin.onOverlayAction(this, "save", finalAmount, finalMerchant, category, notes, true, isReimbursement)
                playSuccessAnimationAndDismiss()
            } else {
                binding.btnOverlaySave.isEnabled = true
                binding.btnOverlaySave.text = "Retry Save"
                binding.btnOverlaySave.backgroundTintList = ColorStateList.valueOf(0xFFF59E0B.toInt())
            }
        }

        // Setup touch-outside layout clicks to dismiss
        binding.overlayRoot.setOnClickListener {
            dismissWithAnimation()
        }
        binding.cardContainer.setOnClickListener {
            // Consume event to block touches from dismissing activity
        }

        setupDragBehavior()
    }

    private fun setupAnimations() {
        binding.cardContainer.apply {
            alpha = 0f
            scaleX = 0.95f
            scaleY = 0.95f
            translationY = 150f
            animate()
                .alpha(1f)
                .scaleX(1f)
                .scaleY(1f)
                .translationY(0f)
                .setDuration(450)
                .setInterpolator(OvershootInterpolator(1.1f))
                .start()
        }
    }

    private fun setupDragBehavior() {
        val touchListener = object : View.OnTouchListener {
            private var initialTouchY = 0f
            private var initialY = 0f

            override fun onTouch(v: View, event: MotionEvent): Boolean {
                if (isSavingOrDismissing) return false

                when (event.action) {
                    MotionEvent.ACTION_DOWN -> {
                        initialTouchY = event.rawY
                        initialY = binding.cardContainer.translationY
                        return true
                    }
                    MotionEvent.ACTION_MOVE -> {
                        val deltaY = event.rawY - initialTouchY
                        if (deltaY < 0) {
                            binding.cardContainer.translationY = initialY + deltaY
                            binding.cardContainer.alpha = (1f + deltaY / 600f).coerceIn(0.3f, 1f)
                        } else {
                            binding.cardContainer.translationY = initialY + (deltaY * 0.4f)
                        }
                        return true
                    }
                    MotionEvent.ACTION_UP -> {
                        val deltaY = event.rawY - initialTouchY
                        if (deltaY < -200) {
                            dismissWithAnimation()
                        } else {
                            // Snap back
                            binding.cardContainer.animate()
                                .translationY(0f)
                                .alpha(1f)
                                .setDuration(250)
                                .setInterpolator(OvershootInterpolator())
                                .start()
                        }
                        return true
                    }
                }
                return false
            }
        }

        binding.cardContainer.setOnTouchListener(touchListener)
        binding.viewDragHandle.setOnTouchListener(touchListener)
    }

    private fun dismissWithAnimation() {
        if (isSavingOrDismissing) return
        isSavingOrDismissing = true
        pulseAnimator?.cancel()

        binding.cardContainer.animate()
            .alpha(0f)
            .scaleX(0.92f)
            .scaleY(0.92f)
            .translationY(-150f)
            .setDuration(300)
            .setInterpolator(AccelerateInterpolator())
            .setListener(object : AnimatorListenerAdapter() {
                override fun onAnimationEnd(animation: Animator) {
                    finish()
                    overridePendingTransition(0, 0)
                }
            })
            .start()
    }

    private fun playSuccessAnimationAndDismiss() {
        isSavingOrDismissing = true
        pulseAnimator?.cancel()
        binding.etOverlayNotes.clearFocus()

        binding.layoutSuccessAnimation.apply {
            visibility = View.VISIBLE
            alpha = 0f
            animate().alpha(1f).setDuration(180).start()
        }

        binding.ivSuccessTick.apply {
            scaleX = 0f
            scaleY = 0f
            animate()
                .scaleX(1.1f)
                .scaleY(1.1f)
                .setDuration(350)
                .setInterpolator(OvershootInterpolator(2f))
                .withEndAction {
                    animate().scaleX(1f).scaleY(1f).setDuration(150).start()
                }
                .start()
        }

        binding.viewBurstRing.apply {
            scaleX = 0.1f
            scaleY = 0.1f
            alpha = 1f
            animate()
                .scaleX(3.8f)
                .scaleY(3.8f)
                .alpha(0f)
                .setDuration(550)
                .setInterpolator(DecelerateInterpolator())
                .start()
        }

        binding.root.postDelayed({
            finish()
            overridePendingTransition(0, 0)
        }, 1100)
    }

    private fun loadCategoriesWithIdsFromStorage(): List<Pair<String, String>> {
        try {
            val prefs = getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE)
            val categoryKey = "reimburse_categories_v1"
            val jsonStr = prefs.getString(categoryKey, null)
            if (jsonStr != null) {
                val array = org.json.JSONArray(jsonStr)
                val list = mutableListOf<Pair<String, String>>()
                for (i in 0 until array.length()) {
                    val obj = array.getJSONObject(i)
                    if (obj.optBoolean("isVisible", true)) {
                        val label = obj.getString("label")
                        val id = obj.optString("id").takeIf { it.isNotBlank() } ?: label.lowercase()
                        list.add(id to label)
                    }
                }
                if (list.isNotEmpty()) return list
            }
        } catch (e: Exception) {
            Log.e(TAG, "Failed to load categories from CapacitorStorage", e)
        }
        return categories.map { label ->
            val mappedId = when (label.lowercase()) {
                "food", "meals & dining" -> "meals"
                "shopping", "supplies" -> "supplies"
                else -> label.lowercase().replace(" ", "_")
            }
            mappedId to label
        }
    }

    private fun loadCategoriesFromStorage(): List<String> =
        loadCategoriesWithIdsFromStorage().map { it.second }

    private fun loadContactsFromStorage(): List<Pair<String, String>> {
        val list = mutableListOf<Pair<String, String>>()
        try {
            val prefs = getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE)
            val contactsKey = "reimburse_contacts"
            val jsonStr = prefs.getString(contactsKey, null)
            if (jsonStr != null) {
                val array = org.json.JSONArray(jsonStr)
                for (i in 0 until array.length()) {
                    val obj = array.getJSONObject(i)
                    val id = obj.getString("id")
                    val name = obj.getString("name")
                    list.add(Pair(id, name))
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Failed to load contacts from CapacitorStorage", e)
        }
        return list
    }

    private fun loadUpiIdFromStorage(): String? {
        try {
            val prefs = getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE)
            val settingsKey = "reimburse_settings_v2"
            val jsonStr = prefs.getString(settingsKey, null)
            if (jsonStr != null) {
                val obj = org.json.JSONObject(jsonStr)
                val upiId = obj.optString("upiId", "")
                if (upiId.isNotBlank()) return upiId
            }
        } catch (e: Exception) {
            Log.e(TAG, "Failed to load upiId from CapacitorStorage", e)
        }
        return null
    }

    private fun loadUserNameFromStorage(): String {
        try {
            val prefs = getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE)
            val settingsKey = "reimburse_settings_v2"
            val jsonStr = prefs.getString(settingsKey, null)
            if (jsonStr != null) {
                val obj = org.json.JSONObject(jsonStr)
                val billedFrom = obj.optJSONObject("billedFrom")
                if (billedFrom != null) {
                    val name = billedFrom.optString("name")
                    if (!name.isNullOrBlank()) return name
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Failed to load userName from CapacitorStorage", e)
        }
        return "User"
    }

    private fun loadSettingsFromStorage(): org.json.JSONObject? {
        try {
            val prefs = getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE)
            val settingsKey = "reimburse_settings_v2"
            val jsonStr = prefs.getString(settingsKey, null)
            if (jsonStr != null) {
                return org.json.JSONObject(jsonStr)
            }
        } catch (e: Exception) {
            Log.e(TAG, "Failed to load settings from CapacitorStorage", e)
        }
        return null
    }

    private fun saveUpiIdToStorage(upiId: String) {
        try {
            val prefs = getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE)
            val settingsKey = "reimburse_settings_v2"
            val jsonStr = prefs.getString(settingsKey, null)
            val settingsObj = if (jsonStr != null) {
                org.json.JSONObject(jsonStr)
            } else {
                org.json.JSONObject()
            }
            settingsObj.put("upiId", upiId)
            prefs.edit().putString(settingsKey, settingsObj.toString()).commit()
            Log.d(TAG, "UPI ID saved natively: $upiId")
        } catch (e: Exception) {
            Log.e(TAG, "Failed to save UPI ID natively", e)
        }
    }

    private fun updateSplitSummary(totalAmount: Double) {
        val selectedChips = getSelectedContacts()

        TransitionManager.beginDelayedTransition(binding.cardContainer, AutoTransition().apply { duration = 200 })

        if (selectedChips.isEmpty()) {
            binding.tvSplitSummary.text = "Select contacts to calculate split"
            binding.layoutOverlayUpiSetup.visibility = View.GONE
            binding.layoutOverlayQrContainer.visibility = View.GONE
            return
        }

        val totalPeople = selectedChips.size + 1
        val splitAmount = totalAmount / totalPeople
        val formattedSplit = "₹%,.2f".format(splitAmount)
        binding.tvSplitSummary.text = "Split equally: $totalPeople people. Your share: $formattedSplit. Others owe: $formattedSplit each."

        val upiId = loadUpiIdFromStorage()
        if (upiId.isNullOrBlank()) {
            binding.layoutOverlayUpiSetup.visibility = View.VISIBLE
            binding.layoutOverlayQrContainer.visibility = View.GONE
        } else {
            binding.layoutOverlayUpiSetup.visibility = View.GONE
            binding.layoutOverlayQrContainer.visibility = View.VISIBLE

            val name = loadUserNameFromStorage()
            val upiUrl = "upi://pay?pa=${upiId.trim()}&pn=${java.net.URLEncoder.encode(name, "UTF-8")}&am=${"%.2f".format(splitAmount)}&cu=INR"

            val settings = loadSettingsFromStorage()
            val accentColorHex = settings?.optString("accentColor", "#FB7185") ?: "#FB7185"
            val darkColor = try {
                android.graphics.Color.parseColor(accentColorHex)
            } catch (e: Exception) {
                0xFFFB7185.toInt()
            }

            val qrBitmap = QRCodeGenerator.generate(upiUrl, 400, darkColor, android.graphics.Color.WHITE)
            if (qrBitmap != null) {
                binding.ivOverlayQr.setImageBitmap(qrBitmap)
                binding.tvOverlayQrDetails.text = "Scan to pay ₹${"%.2f".format(splitAmount)} to $upiId"
            }
        }
    }

    private fun getSelectedContacts(): List<Pair<String, String>> {
        val list = mutableListOf<Pair<String, String>>()
        try {
            for (i in 0 until binding.chipGroupSplitContacts.childCount) {
                val chip = binding.chipGroupSplitContacts.getChildAt(i) as? Chip
                if (chip != null && chip.isChecked) {
                    val contactId = chip.tag as? String ?: ""
                    val rawName = chip.text.toString().replace("👤 ", "")
                    list.add(Pair(contactId, rawName))
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Failed to get selected contacts", e)
        }
        return list
    }

    private fun persistTransactionNatively(
        amount: Double, 
        merchant: String, 
        category: String, 
        notes: String, 
        type: String, 
        isReimbursement: Boolean,
        selectedContacts: List<Pair<String, String>> = emptyList()
    ): Boolean {
        try {
            val prefs = getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE)
            val storageKey = "reimburse_expenses_v2"
            val existingJsonStr = prefs.getString(storageKey, "[]") ?: "[]"
            val jsonArray = org.json.JSONArray(existingJsonStr)

            val now = System.currentTimeMillis()
            val dateStr = java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(java.util.Date(now))
            val isoTimeStr = java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", java.util.Locale.US).apply {
                timeZone = java.util.TimeZone.getTimeZone("UTC")
            }.format(java.util.Date(now))

            val splitObj = if (selectedContacts.isNotEmpty()) {
                val totalPeople = selectedContacts.size + 1
                val splitAmount = amount / totalPeople
                
                val membersArray = org.json.JSONArray()
                for (contact in selectedContacts) {
                    val memberObj = org.json.JSONObject().apply {
                        put("contactId", contact.first)
                        put("amount", splitAmount)
                        put("paid", false)
                    }
                    membersArray.put(memberObj)
                }
                
                org.json.JSONObject().apply {
                    put("totalAmount", amount)
                    put("splitType", "equal")
                    put("userPaid", true)
                    put("members", membersArray)
                }
            } else null

            val newExpense = org.json.JSONObject().apply {
                put("id", "TXN_" + java.util.UUID.randomUUID().toString().substring(0, 8))
                put("date", dateStr)
                put("vendor", merchant)
                put("category", category)
                put("amount", amount)
                put("currency", "INR")
                put("description", notes.ifBlank { "Captured via Smart Overlay" })
                put("status", "approved")
                put("type", type)
                put("isReimbursement", isReimbursement)
                put("createdAt", isoTimeStr)
                put("updatedAt", isoTimeStr)
                if (splitObj != null) {
                    put("split", splitObj)
                }
            }

            val updatedArray = org.json.JSONArray().apply {
                put(newExpense)
                for (i in 0 until jsonArray.length()) put(jsonArray.getJSONObject(i))
            }

            return prefs.edit().putString(storageKey, updatedArray.toString()).commit()
        } catch (e: Exception) {
            Log.e(TAG, "Persistence failure", e)
            return false
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        pulseAnimator?.cancel()
    }
}

