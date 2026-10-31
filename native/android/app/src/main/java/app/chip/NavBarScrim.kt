package app.chip

import android.annotation.SuppressLint
import android.app.Activity
import android.content.res.Configuration
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.os.Build
import android.view.MotionEvent
import android.view.View
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

/**
 * Solid strip behind the system navigation bar (back / home / recents or the
 * gesture handle): the theme's --bg with a --line hairline on its inner edge.
 * It replaces the system's translucent scrim, which tinted the bar with
 * whatever photo was behind it.
 *
 * The view covers the whole window but only draws, and only takes touches,
 * inside the navigation-bar inset: at the bottom in portrait, on the left or
 * right with 3-button navigation in landscape. Touches anywhere else return
 * false, so the LynxView underneath gets them. With no bar (or a hidden one)
 * the inset is 0 and the view does nothing.
 */
@SuppressLint("ViewConstructor")
class NavBarScrim(private val activity: Activity) : View(activity) {

    private val hairline = Paint()
    private val fill = Paint()
    private var bar: Insets = Insets.NONE

    init {
        importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
        setWillNotDraw(false)
        applyTheme(resources.configuration)

        ViewCompat.setOnApplyWindowInsetsListener(this) { _, insets ->
            setBar(insets.getInsets(WindowInsetsCompat.Type.navigationBars()))
            insets
        }
    }

    private fun setBar(next: Insets) {
        if (next == bar) return
        bar = next
        invalidate()
    }

    private fun applyTheme(config: Configuration) {
        val dark = (config.uiMode and Configuration.UI_MODE_NIGHT_MASK) != Configuration.UI_MODE_NIGHT_NO
        // The app's --bg / --line for each theme (src/theme/tokens.css).
        fill.color = if (dark) Color.parseColor("#000000") else Color.parseColor("#F4F3EE")
        hairline.color = if (dark) Color.parseColor("#2E2E2E") else Color.parseColor("#D6D4CB")
        WindowCompat.getInsetsController(activity.window, activity.window.decorView).isAppearanceLightNavigationBars = !dark
        invalidate()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        applyTheme(newConfig)
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        // Let the app draw under the bar; we provide the scrim, not the system.
        // Done here, not in init: setContentView re-reads both from the theme,
        // which would bring back the system's translucent 3-button scrim.
        val window = activity.window
        @Suppress("DEPRECATION")
        window.navigationBarColor = Color.TRANSPARENT
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) window.isNavigationBarContrastEnforced = false
        // Insets may already have been dispatched before we were attached.
        ViewCompat.getRootWindowInsets(this)?.let {
            setBar(it.getInsets(WindowInsetsCompat.Type.navigationBars()))
        }
    }

    /** True when (x, y), in this view's coordinates, lies on the navigation bar. */
    private fun onBar(x: Float, y: Float): Boolean =
        (bar.bottom > 0 && y >= height - bar.bottom) ||
            (bar.top > 0 && y < bar.top) ||
            (bar.left > 0 && x < bar.left) ||
            (bar.right > 0 && x >= width - bar.right)

    override fun onDraw(canvas: Canvas) {
        val w = width.toFloat()
        val h = height.toFloat()
        val line = resources.displayMetrics.density.coerceAtLeast(1f)
        if (bar.bottom > 0) {
            val top = h - bar.bottom
            canvas.drawRect(0f, top, w, h, fill)
            canvas.drawRect(0f, top, w, top + line, hairline)
        }
        if (bar.top > 0) {
            canvas.drawRect(0f, 0f, w, bar.top.toFloat(), fill)
            canvas.drawRect(0f, bar.top - line, w, bar.top.toFloat(), hairline)
        }
        if (bar.left > 0) {
            val right = bar.left.toFloat()
            canvas.drawRect(0f, 0f, right, h, fill)
            canvas.drawRect(right - line, 0f, right, h, hairline)
        }
        if (bar.right > 0) {
            val left = w - bar.right
            canvas.drawRect(left, 0f, w, h, fill)
            canvas.drawRect(left, 0f, left + line, h, hairline)
        }
    }

    // A gesture that starts on the bar is swallowed so nothing in the app is hit
    // through it; one that starts anywhere else is declined, and the parent
    // hands it to the LynxView beneath.
    override fun dispatchTouchEvent(event: MotionEvent): Boolean {
        if (event.actionMasked == MotionEvent.ACTION_DOWN && !onBar(event.x, event.y)) return false
        return super.dispatchTouchEvent(event)
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(event: MotionEvent): Boolean = true
}
