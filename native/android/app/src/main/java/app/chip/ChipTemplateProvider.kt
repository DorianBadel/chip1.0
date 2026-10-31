package app.chip

import android.content.Context
import com.lynx.tasm.provider.AbsTemplateProvider
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL

/**
 * Loads the Lynx bundle either from `assets/` (release) or from the rspeedy
 * dev server (`http://<host>:3000/main.lynx.bundle`) when the url is http(s).
 */
class ChipTemplateProvider(context: Context) : AbsTemplateProvider() {
    private val appContext = context.applicationContext

    override fun loadTemplate(uri: String, callback: Callback) {
        Thread {
            try {
                val bytes = if (uri.startsWith("http://") || uri.startsWith("https://")) {
                    val conn = URL(uri).openConnection() as HttpURLConnection
                    conn.connectTimeout = 10_000
                    conn.readTimeout = 30_000
                    conn.inputStream.use { it.readBytes() }
                } else {
                    appContext.assets.open(uri).use { input ->
                        ByteArrayOutputStream().also { input.copyTo(it) }.toByteArray()
                    }
                }
                callback.onSuccess(bytes)
            } catch (e: Exception) {
                callback.onFailed(e.message ?: "failed to load $uri")
            }
        }.start()
    }
}
