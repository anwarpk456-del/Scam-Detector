package com.scamcheckbd.callercompanion

import android.content.Context
import android.content.Intent
import android.telecom.Call
import android.telecom.CallScreeningService
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

/**
 * Beyond-Truecaller Real-Time CallScreeningService (Android 10+):
 * 1) Queries /api/caller-lookup in real time (Firestore callerTags + callerVotes + publicReports + telecom metadata)
 * 2) Applies user-configured Auto-Block Scammer / Silence Spammer rules via CallResponse.Builder
 * 3) Triggers CallerOverlayService floating dark-glass card showing Scammer vs Spammer vs Verified badge,
 *    caller display name, confidence percentage, and community report/vote counts.
 * Note: Strictly complies with BTRC & Google Play policies — never fabricates or accesses NID/SIM biometric records.
 */
class ScamCheckCallScreeningService : CallScreeningService() {

    companion object {
        const val PREFS_NAME = "scamcheck_shield_prefs"
        const val KEY_AUTO_BLOCK_SCAMMER = "auto_block_scammer"
        const val KEY_SILENCE_SPAMMER = "silence_spammer"
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onScreenCall(callDetails: Call.Details) {
        val rawNumber = callDetails.handle?.schemeSpecificPart.orEmpty()
        if (rawNumber.isBlank()) {
            respondToCall(callDetails, CallResponse.Builder().build())
            return
        }

        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val autoBlockScammer = prefs.getBoolean(KEY_AUTO_BLOCK_SCAMMER, true)
        val silenceSpammer = prefs.getBoolean(KEY_SILENCE_SPAMMER, true)

        scope.launch {
            // Fast 2.2s budget so telephony ring is never noticeably delayed
            val lookup = withTimeoutOrNull(2200L) {
                fetchRealtimeCallerInfo(rawNumber)
            } ?: fallbackOfflineJson(rawNumber)

            val callerClass = lookup.optString("callerClass", "UNKNOWN_NEUTRAL")
            val recommendedAction = lookup.optString("recommendedAction", "ALLOW_NORMAL")

            val shouldBlock = autoBlockScammer &&
                callerClass == "HIGH_RISK_SCAMMER" &&
                recommendedAction == "AUTO_REJECT"
            val shouldSilence = !shouldBlock && silenceSpammer &&
                (callerClass == "LIKELY_SPAMMER" || recommendedAction == "SILENCE_AND_WARN")

            respondToCall(
                callDetails,
                CallResponse.Builder()
                    .setDisallowCall(shouldBlock)
                    .setRejectCall(shouldBlock)
                    .setSilenceCall(shouldSilence)
                    .setSkipCallLog(false)
                    .setSkipNotification(false)
                    .build()
            )

            val votes = lookup.optJSONObject("communityVotes")
            val intent = Intent(this@ScamCheckCallScreeningService, CallerOverlayService::class.java).apply {
                putExtra(CallerOverlayService.EXTRA_PHONE, lookup.optString("maskedPhone", rawNumber))
                putExtra(CallerOverlayService.EXTRA_NAME, lookup.optString("resolvedDisplayNameBn", "অজানা কলার"))
                putExtra(CallerOverlayService.EXTRA_OPERATOR, lookup.optString("operatorBn", "অপারেটর যাচাইকৃত নয়"))
                putExtra(CallerOverlayService.EXTRA_BADGE, lookup.optString("callerBadgeBn", ""))
                putExtra(CallerOverlayService.EXTRA_VERDICT, lookup.optString("verdict", "low_risk"))
                putExtra(CallerOverlayService.EXTRA_CALLER_CLASS, callerClass)
                putExtra(CallerOverlayService.EXTRA_CLASS_LABEL, lookup.optString("callerClassLabelBn", "অজানা নম্বর"))
                putExtra(CallerOverlayService.EXTRA_ACTION_NOTE, lookup.optString("recommendedActionBn", ""))
                putExtra(CallerOverlayService.EXTRA_CONFIDENCE, lookup.optInt("confidencePct", 35))
                putExtra(CallerOverlayService.EXTRA_RISK_10, lookup.optInt("riskScore10", 2))
                putExtra(CallerOverlayService.EXTRA_REPORTS, lookup.optInt("reportCount", 0))
                putExtra(CallerOverlayService.EXTRA_SCAM_VOTES, votes?.optInt("scammer", 0) ?: 0)
                putExtra(CallerOverlayService.EXTRA_SPAM_VOTES, votes?.optInt("spammer", 0) ?: 0)
                putExtra(CallerOverlayService.EXTRA_AUTO_BLOCKED, shouldBlock)
            }
            startService(intent)
        }
    }

    private fun fetchRealtimeCallerInfo(phoneNumber: String): JSONObject {
        return try {
            val endpoint = URL("${BuildConfig.SCAM_CHECK_API_BASE}/api/caller-lookup")
            val conn = (endpoint.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 1800
                readTimeout = 1800
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
            }
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                writer.write(JSONObject().put("phoneNumber", phoneNumber).toString())
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { it.readText() }
            conn.disconnect()
            JSONObject(body)
        } catch (_: Exception) {
            fallbackOfflineJson(phoneNumber)
        }
    }

    private fun fallbackOfflineJson(phoneNumber: String): JSONObject {
        return JSONObject()
            .put("maskedPhone", phoneNumber)
            .put("resolvedDisplayNameBn", "অফলাইন / নেটওয়ার্ক পাওয়া যায়নি")
            .put("operatorBn", "স্ক্যাম চেক লাইভ সংযোগ ব্যর্থ")
            .put("callerBadgeBn", "সতর্কতা: ইন্টারনেট চালু রাখুন")
            .put("callerClass", "UNKNOWN_NEUTRAL")
            .put("callerClassLabelBn", "অফলাইন সতর্কতা")
            .put("verdict", "unclear")
            .put("riskScore10", 3)
            .put("confidencePct", 20)
            .put("reportCount", 0)
    }
}
