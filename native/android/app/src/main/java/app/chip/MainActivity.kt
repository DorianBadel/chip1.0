package app.chip

import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.IntentSender
import android.content.res.Configuration
import android.graphics.Color
import android.os.Bundle
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.widget.FrameLayout
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.lynx.tasm.LynxError
import com.lynx.tasm.LynxView
import com.lynx.tasm.LynxViewBuilder
import com.lynx.tasm.LynxViewClient
import com.lynx.react.bridge.JavaOnlyArray
import com.lynx.xelement.XElementBehaviors

class MainActivity : AppCompatActivity(), ChipHost.Delegate {

    private lateinit var lynxView: LynxView
    private lateinit var errorView: TextView
    private var permissionCallback: ((Map<String, Boolean>) -> Unit)? = null
    private var intentCallback: ((Boolean) -> Unit)? = null
    private var returnCallback: (() -> Unit)? = null
    private var lastInsets: Map<String, Any>? = null
    private var lastViewport: Map<String, Any>? = null

    private val permissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
            permissionCallback?.invoke(result)
            permissionCallback = null
        }

    private val intentLauncher =
        registerForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) { result ->
            intentCallback?.invoke(result.resultCode == RESULT_OK)
            intentCallback = null
        }

    private val screenLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
            returnCallback?.invoke()
            returnCallback = null
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        ChipHost.attach(this, this)

        lynxView = LynxViewBuilder()
            .setTemplateProvider(ChipTemplateProvider(this))
            // <svg> and <input> are XElements; without this they render nothing.
            .addBehaviors(XElementBehaviors().create())
            .build(this)
        lynxView.addLynxViewClient(lifecycleLogger)

        // Native error overlay: a failed bundle must never be a silent black screen.
        errorView = TextView(this).apply {
            setTextColor(Color.parseColor("#FF5A4E"))
            setBackgroundColor(Color.parseColor("#CC050605"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            typeface = android.graphics.Typeface.MONOSPACE
            setPadding(40, 160, 40, 40)
            visibility = android.view.View.GONE
            gravity = Gravity.TOP
        }

        val root = FrameLayout(this).apply {
            setBackgroundColor(themeBackground())
            addView(lynxView, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
            // Full size: it draws (and takes touches) only inside the nav-bar rects, wherever the bar is.
            addView(NavBarScrim(this@MainActivity), FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
            addView(errorView, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT))
        }
        setContentView(root)

        // Edge to edge: JS lays its bars out around the real status / nav bar
        // sizes, read from `lynx.__globalProps.insets` (dp, i.e. CSS px).
        // getInsets (not ...IgnoringVisibility), so a hidden bar reports 0.
        // Android 16 enforces edge to edge and ignores adjustResize, so the
        // keyboard height goes to JS too and the sheets lift themselves.
        ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            val density = resources.displayMetrics.density
            val next = mapOf<String, Any>(
                "top" to bars.top / density,
                "bottom" to bars.bottom / density,
                "left" to bars.left / density,
                "right" to bars.right / density,
                "keyboard" to ime.bottom / density,
            )
            if (next != lastInsets) {
                lastInsets = next
                lynxView.updateGlobalProps(mapOf<String, Any>("insets" to next))
            }
            insets
        }

        // The window size in dp, as `lynx.__globalProps.viewport`. SystemInfo is
        // fixed at launch, and rotation does not recreate the activity, so this
        // is how JS learns the landscape (or split-screen) size.
        root.addOnLayoutChangeListener { _, left, top, right, bottom, _, _, _, _ ->
            if (right <= left || bottom <= top) return@addOnLayoutChangeListener
            val density = resources.displayMetrics.density
            val next = mapOf<String, Any>(
                "width" to (right - left) / density,
                "height" to (bottom - top) / density,
            )
            if (next != lastViewport) {
                lastViewport = next
                lynxView.updateGlobalProps(mapOf<String, Any>("viewport" to next))
            }
        }

        // `gradlew assembleDebug -PchipDev=true` points at the rspeedy dev server
        // (run `adb reverse tcp:3000 tcp:3000` first); otherwise the bundled asset is used.
        val url = if (BuildConfig.CHIP_DEV_SERVER) DEV_BUNDLE_URL else "main.lynx.bundle"
        Log.i(TAG, "loading $url")
        applySystemTheme()
        lynxView.renderTemplateUrl(url, "")

        // Hardware back / back gesture goes to JS, which pops its own stack and
        // calls ChipApp.exit() once there is nothing left to pop.
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                lynxView.sendGlobalEvent("hardwareBack", JavaOnlyArray())
            }
        })
    }

    private val lifecycleLogger = object : LynxViewClient() {
        override fun onPageStart(url: String?) {
            Log.i(TAG, "onPageStart $url")
        }
        override fun onRuntimeReady() {
            Log.i(TAG, "onRuntimeReady")
        }
        override fun onLoadSuccess() {
            Log.i(TAG, "onLoadSuccess")
            // Insets usually arrive before the bundle has loaded; send them again now.
            lastInsets?.let { lynxView.updateGlobalProps(mapOf<String, Any>("insets" to it)) }
            lastViewport?.let { lynxView.updateGlobalProps(mapOf<String, Any>("viewport" to it)) }
        }
        override fun onFirstScreen() {
            Log.i(TAG, "onFirstScreen")
        }
        override fun onLoadFailed(message: String?) {
            Log.e(TAG, "onLoadFailed $message")
            showError("Load failed\n$message")
        }
        override fun onReceivedError(error: LynxError?) {
            if (error == null) return
            val text = "[${error.level}] ${error.errorCode}/${error.subCode}: ${error.summaryMessage}\n${error.rootCause ?: error.msg}\n${error.fixSuggestion ?: ""}"
            // 301xx = a single image failed to load; that is a logcat matter, not a broken app.
            if (error.level == LynxError.LEVEL_ERROR && error.errorCode / 100 != 3) {
                Log.e(TAG, text)
                showError(text)
            } else {
                Log.w(TAG, text)
            }
        }
    }

    private fun showError(text: String) {
        runOnUiThread {
            errorView.text = if (errorView.visibility == android.view.View.VISIBLE) "${errorView.text}\n\n$text" else text
            errorView.visibility = android.view.View.VISIBLE
        }
    }

    private val isNight: Boolean
        get() = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES

    /** `--bg` of the current theme in `src/theme/tokens.css`: pure black for AMOLED, warm white for light. */
    private fun themeBackground(): Int = if (isNight) Color.BLACK else Color.parseColor("#F4F3EE")

    /**
     * Tells JS the system theme (`lynx.__globalProps.theme`) and matches the
     * window behind it. `uiMode` is in configChanges, so a theme switch lands
     * here live instead of recreating the activity and losing the stack.
     * The nav bar is NavBarScrim's; only the status bar icons are set here.
     */
    private fun applySystemTheme() {
        val bg = themeBackground()
        window.decorView.setBackgroundColor(bg)
        (lynxView.parent as? android.view.View)?.setBackgroundColor(bg)
        WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightStatusBars = !isNight
        lynxView.updateGlobalProps(mapOf<String, Any>("theme" to if (isNight) "dark" else "light"))
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        applySystemTheme()
    }

    override fun onDestroy() {
        ChipHost.detach(this)
        lynxView.destroy()
        super.onDestroy()
    }

    override fun requestPermissions(permissions: Array<String>, onResult: (Map<String, Boolean>) -> Unit) {
        permissionCallback = onResult
        permissionLauncher.launch(permissions)
    }

    override fun launchIntentSender(sender: IntentSender, onResult: (Boolean) -> Unit) {
        intentCallback = onResult
        intentLauncher.launch(IntentSenderRequest.Builder(sender).build())
    }

    override fun launchIntent(intent: Intent, onReturn: () -> Unit) {
        returnCallback = onReturn
        try {
            screenLauncher.launch(intent)
        } catch (e: ActivityNotFoundException) {
            returnCallback = null
            onReturn()
        }
    }

    companion object {
        const val TAG = "Chip"

        /** `bun run dev` prints the bundle URL; with `adb reverse tcp:3000 tcp:3000` localhost works on a device. */
        const val DEV_BUNDLE_URL = "http://localhost:3000/main.lynx.bundle?fullscreen=true"
    }
}
