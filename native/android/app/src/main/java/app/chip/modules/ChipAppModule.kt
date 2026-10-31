package app.chip.modules

import android.content.Context
import app.chip.ChipHost
import com.lynx.jsbridge.LynxMethod
import com.lynx.jsbridge.LynxModule

/** Host-app chores that need the Activity. Contract: `ChipApp` in `src/typing.d.ts`. */
class ChipAppModule(context: Context) : LynxModule(context) {

    /** Called by JS when the back button is pressed with nothing left to pop. */
    @LynxMethod
    fun exit() {
        val activity = ChipHost.activity ?: return
        activity.runOnUiThread { activity.finish() }
    }
}
