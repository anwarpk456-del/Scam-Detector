package com.scamcheckbd.callercompanion

import android.app.Service
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Floating Beyond-Truecaller dark-glass overlay card displayed over incoming calls
 * showing Scammer vs Spammer vs Verified classification, caller name, telecom operator,
 * confidence score, community reports/votes, and auto-block status.
 */
class CallerOverlayService : Service() {

    companion object {
        const val EXTRA_PHONE = "extra_phone"
        const val EXTRA_NAME = "extra_name"
        const val EXTRA_OPERATOR = "extra_operator"
        const val EXTRA_BADGE = "extra_badge"
        const val EXTRA_VERDICT = "extra_verdict"
        const val EXTRA_CALLER_CLASS = "extra_caller_class"
        const val EXTRA_CLASS_LABEL = "extra_class_label"
        const val EXTRA_ACTION_NOTE = "extra_action_note"
        const val EXTRA_CONFIDENCE = "extra_confidence"
        const val EXTRA_RISK_10 = "extra_risk_10"
        const val EXTRA_REPORTS = "extra_reports"
        const val EXTRA_SCAM_VOTES = "extra_scam_votes"
        const val EXTRA_SPAM_VOTES = "extra_spam_votes"
        const val EXTRA_AUTO_BLOCKED = "extra_auto_blocked"
    }

    private var windowManager: WindowManager? = null
    private var overlayView: View? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (!Settings.canDrawOverlays(this)) {
            stopSelf()
            return START_NOT_STICKY
        }

        removeExistingOverlay()

        val phone = intent?.getStringExtra(EXTRA_PHONE).orEmpty()
        val name = intent?.getStringExtra(EXTRA_NAME).orEmpty()
        val operator = intent?.getStringExtra(EXTRA_OPERATOR).orEmpty()
        val badge = intent?.getStringExtra(EXTRA_BADGE).orEmpty()
        val callerClass = intent?.getStringExtra(EXTRA_CALLER_CLASS).orEmpty()
        val classLabel = intent?.getStringExtra(EXTRA_CLASS_LABEL).orEmpty()
        val actionNote = intent?.getStringExtra(EXTRA_ACTION_NOTE).orEmpty()
        val confidence = intent?.getIntExtra(EXTRA_CONFIDENCE, 35) ?: 35
        val risk10 = intent?.getIntExtra(EXTRA_RISK_10, 2) ?: 2
        val reports = intent?.getIntExtra(EXTRA_REPORTS, 0) ?: 0
        val scamVotes = intent?.getIntExtra(EXTRA_SCAM_VOTES, 0) ?: 0
        val spamVotes = intent?.getIntExtra(EXTRA_SPAM_VOTES, 0) ?: 0
        val autoBlocked = intent?.getBooleanExtra(EXTRA_AUTO_BLOCKED, false) ?: false

        val isScammer = callerClass == "HIGH_RISK_SCAMMER" || reports > 0
        val isSpammer = !isScammer && callerClass == "LIKELY_SPAMMER"
        val isVerified = callerClass == "VERIFIED_BUSINESS" || callerClass == "COMMUNITY_NAMED"

        val accentColor = when {
            isScammer -> Color.parseColor("#EF4444")
            isSpammer -> Color.parseColor("#F59E0B")
            isVerified -> Color.parseColor("#10B981")
            else -> Color.parseColor("#3B82F6")
        }

        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(42, 34, 42, 34)
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#0B1222"))
                cornerRadius = 40f
                setStroke(5, accentColor)
            }
            elevation = 24f
        }

        val headerPrefix = when {
            autoBlocked -> "🚫 অটো-ব্লকড স্ক্যামার ($risk10/10 · $confidence%)"
            isScammer -> "🚨 $classLabel ($risk10/10 · $confidence%)"
            isSpammer -> "⚠️ $classLabel ($risk10/10 · $confidence%)"
            isVerified -> "✅ $classLabel ($confidence%)"
            else -> "🛡️ স্ক্যাম চেক লাইভ কলার শিল্ড"
        }

        val headerRow = TextView(this).apply {
            text = headerPrefix
            setTextColor(accentColor)
            setTypeface(null, Typeface.BOLD)
            textSize = 13.5f
        }

        val nameView = TextView(this).apply {
            text = name
            setTextColor(Color.parseColor("#F8FAFC"))
            setTypeface(null, Typeface.BOLD)
            textSize = 19f
            setPadding(0, 10, 0, 4)
        }

        val detailView = TextView(this).apply {
            text = "$phone • $operator"
            setTextColor(Color.parseColor("#94A3B8"))
            textSize = 13f
        }

        val signalLine = TextView(this).apply {
            text = if (reports > 0 || scamVotes > 0 || spamVotes > 0) {
                "$badge · রিপোর্ট: $reports · স্ক্যামার ভোট: $scamVotes · স্প্যাম: $spamVotes"
            } else {
                badge
            }
            setTextColor(if (isScammer) Color.parseColor("#FCA5A5") else Color.parseColor("#CBD5E1"))
            textSize = 12f
            setPadding(0, 8, 0, 6)
        }

        val policyView = TextView(this).apply {
            text = actionNote
            setTextColor(Color.parseColor("#E2E8F0"))
            textSize = 12f
            setPadding(0, 0, 0, 14)
        }

        val closeBtn = Button(this).apply {
            text = "বন্ধ করুন"
            setTextColor(Color.WHITE)
            background = GradientDrawable().apply {
                setColor(accentColor)
                cornerRadius = 22f
            }
            setOnClickListener {
                removeExistingOverlay()
                stopSelf()
            }
        }

        container.addView(headerRow)
        container.addView(nameView)
        container.addView(detailView)
        container.addView(signalLine)
        if (actionNote.isNotBlank()) container.addView(policyView)
        container.addView(closeBtn)

        val layoutFlag = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            layoutFlag,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            y = 130
        }

        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        overlayView = container
        windowManager?.addView(overlayView, params)

        return START_NOT_STICKY
    }

    private fun removeExistingOverlay() {
        overlayView?.let { view ->
            runCatching { windowManager?.removeView(view) }
            overlayView = null
        }
    }

    override fun onDestroy() {
        removeExistingOverlay()
        super.onDestroy()
    }
}
