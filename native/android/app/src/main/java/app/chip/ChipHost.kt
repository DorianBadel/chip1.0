package app.chip

import android.app.Activity
import android.content.Intent
import android.content.IntentSender
import java.lang.ref.WeakReference

/**
 * Bridge between native modules (which only get an application Context) and
 * the foreground Activity, which is needed to ask for runtime permissions and
 * to launch the MediaStore write / trash / favorite consent dialogs.
 */
object ChipHost {
    interface Delegate {
        fun requestPermissions(permissions: Array<String>, onResult: (granted: Map<String, Boolean>) -> Unit)
        fun launchIntentSender(sender: IntentSender, onResult: (ok: Boolean) -> Unit)
        /** Opens a screen such as a settings page; `onReturn` runs when the user comes back. */
        fun launchIntent(intent: Intent, onReturn: () -> Unit)
    }

    private var activityRef: WeakReference<Activity>? = null
    private var delegateRef: WeakReference<Delegate>? = null

    fun attach(activity: Activity, delegate: Delegate) {
        activityRef = WeakReference(activity)
        delegateRef = WeakReference(delegate)
    }

    fun detach(activity: Activity) {
        if (activityRef?.get() === activity) {
            activityRef = null
            delegateRef = null
        }
    }

    val activity: Activity? get() = activityRef?.get()
    val delegate: Delegate? get() = delegateRef?.get()
}
