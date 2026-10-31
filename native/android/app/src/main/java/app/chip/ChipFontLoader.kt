package app.chip

import android.content.Context
import android.graphics.Typeface
import com.lynx.tasm.behavior.LynxContext
import com.lynx.tasm.fontface.FontFace
import com.lynx.tasm.loader.LynxFontFaceLoader

/**
 * Serves the `@font-face` URLs in the bundle's CSS from the APK assets, so the
 * app font works offline and on first launch. Any other URL falls through to
 * Lynx's default network loading.
 */
class ChipFontLoader(context: Context) : LynxFontFaceLoader.Loader() {
    private val appContext = context.applicationContext
    private val cache = HashMap<String, Typeface>()

    override fun onLoadFontFace(context: LynxContext?, type: FontFace.TYPE?, src: String?): Typeface? {
        val s = src ?: return null
        val asset = when {
            s.contains("JetBrainsMono-Bold") -> "fonts/JetBrainsMono-Bold.ttf"
            s.contains("JetBrainsMono-Medium") -> "fonts/JetBrainsMono-Medium.ttf"
            s.contains("JetBrainsMono") -> "fonts/JetBrainsMono-Regular.ttf"
            else -> return null
        }
        return cache.getOrPut(asset) { Typeface.createFromAsset(appContext.assets, asset) }
    }
}
