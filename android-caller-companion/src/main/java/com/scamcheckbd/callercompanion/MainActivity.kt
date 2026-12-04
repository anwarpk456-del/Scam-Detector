package com.scamcheckbd.callercompanion

import android.Manifest
import android.app.role.RoleManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.CheckBox
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat

/**
 * Companion launcher activity requesting Call Screening Role, Overlay permission,
 * Phone State permission, and Auto-Block Scammer / Silence Spammer toggles.
 */
class MainActivity : AppCompatActivity() {

    private val roleLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { refreshStatus() }

    private val permLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { refreshStatus() }

    private lateinit var statusView: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val prefs = getSharedPreferences(
            ScamCheckCallScreeningService.PREFS_NAME,
            Context.MODE_PRIVATE
        )

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 72, 48, 48)
        }

        val title = TextView(this).apply {
            text = "স্ক্যাম চেক — অ্যাডভান্সড রিয়েল-টাইম কলার শিল্ড"
            textSize = 20f
        }

        val note = TextView(this).apply {
            text = "কল আসার সাথে সাথে স্ক্যামার, স্প্যামার ও ভেরিফায়েড কলার নাম দেখায় এবং নিশ্চিত স্ক্যামার কল অটো-ব্লক করে। " +
                "বিঃদ্রঃ গোপনীয়তা ও বিটিআরসি নীতিমালার কারণে কোনো সরকারি এনআইডি ডেটা প্রদর্শন করা হয় না।"
            textSize = 14f
            setPadding(0, 20, 0, 20)
        }

        statusView = TextView(this).apply {
            textSize = 14f
            setPadding(0, 0, 0, 20)
        }

        val chkAutoBlock = CheckBox(this).apply {
            text = "নিশ্চিত স্ক্যামার (AUTO_REJECT) কল স্বয়ংক্রিয়ভাবে ব্লক করুন"
            isChecked = prefs.getBoolean(ScamCheckCallScreeningService.KEY_AUTO_BLOCK_SCAMMER, true)
            setOnCheckedChangeListener { _, checked ->
                prefs.edit().putBoolean(ScamCheckCallScreeningService.KEY_AUTO_BLOCK_SCAMMER, checked).apply()
            }
        }

        val chkSilenceSpam = CheckBox(this).apply {
            text = "সম্ভাব্য স্প্যামার / টেলিমার্কেটার কল সাইলেন্ট রাখুন"
            isChecked = prefs.getBoolean(ScamCheckCallScreeningService.KEY_SILENCE_SPAMMER, true)
            setOnCheckedChangeListener { _, checked ->
                prefs.edit().putBoolean(ScamCheckCallScreeningService.KEY_SILENCE_SPAMMER, checked).apply()
            }
        }

        val btnCallRole = Button(this).apply {
            text = "১. ডিফল্ট কলার-আইডি ও স্প্যাম শিল্ড সক্রিয় করুন"
            setOnClickListener { requestCallScreeningRole() }
        }

        val btnOverlay = Button(this).apply {
            text = "২. ভাসমান কলার কার্ড (Overlay) অনুমতি দিন"
            setOnClickListener {
                if (!Settings.canDrawOverlays(this@MainActivity)) {
                    startActivity(
                        Intent(
                            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                            Uri.parse("package:$packageName")
                        )
                    )
                }
            }
        }

        val btnPhonePerms = Button(this).apply {
            text = "৩. কল শনাক্তকরণ পারমিশন দিন"
            setOnClickListener {
                permLauncher.launch(
                    arrayOf(
                        Manifest.permission.READ_PHONE_STATE,
                        Manifest.permission.READ_CALL_LOG
                    )
                )
            }
        }

        root.addView(title)
        root.addView(note)
        root.addView(statusView)
        root.addView(chkAutoBlock)
        root.addView(chkSilenceSpam)
        root.addView(btnCallRole)
        root.addView(btnOverlay)
        root.addView(btnPhonePerms)
        setContentView(root)

        refreshStatus()
    }

    private fun requestCallScreeningRole() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val rm = getSystemService(RoleManager::class.java)
            if (rm != null && rm.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING) &&
                !rm.isRoleHeld(RoleManager.ROLE_CALL_SCREENING)
            ) {
                roleLauncher.launch(rm.createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING))
            }
        }
    }

    private fun refreshStatus() {
        val overlayOk = Settings.canDrawOverlays(this)
        val phoneOk = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.READ_PHONE_STATE
        ) == PackageManager.PERMISSION_GRANTED
        val roleOk = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            getSystemService(RoleManager::class.java)?.isRoleHeld(RoleManager.ROLE_CALL_SCREENING) == true
        } else true

        statusView.text = "সার্ভার: ${BuildConfig.SCAM_CHECK_API_BASE}\n" +
            "Call Screening Role: ${if (roleOk) "সক্রিয়" else "অপেক্ষমাণ"}\n" +
            "Overlay Popup: ${if (overlayOk) "সক্রিয়" else "অপেক্ষমাণ"}\n" +
            "Phone State: ${if (phoneOk) "সক্রিয়" else "অপেক্ষমাণ"}"
    }
}
