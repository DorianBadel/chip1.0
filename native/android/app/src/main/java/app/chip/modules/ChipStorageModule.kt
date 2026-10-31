package app.chip.modules

import android.content.Context
import com.lynx.jsbridge.LynxMethod
import com.lynx.jsbridge.LynxModule
import com.lynx.react.bridge.Callback
import com.lynx.tasm.behavior.LynxContext

/** SharedPreferences-backed key/value store for app state (staged trash, settings). */
class ChipStorageModule(context: Context) : LynxModule(context) {

    private fun prefs() =
        ((mContext as LynxContext).context).getSharedPreferences("chip", Context.MODE_PRIVATE)

    @LynxMethod
    fun getItem(key: String, callback: Callback) {
        callback.invoke(prefs().getString(key, null))
    }

    @LynxMethod
    fun setItem(key: String, value: String) {
        prefs().edit().putString(key, value).apply()
    }

    @LynxMethod
    fun removeItem(key: String) {
        prefs().edit().remove(key).apply()
    }
}
