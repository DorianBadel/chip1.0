package app.chip

import android.app.Application
import android.graphics.Typeface
import com.lynx.tasm.behavior.shadow.text.TypefaceCache
import com.lynx.tasm.loader.LynxFontFaceLoader
import app.chip.modules.ChipAppModule
import app.chip.modules.ChipPhotosModule
import app.chip.modules.ChipStorageModule
import com.facebook.drawee.backends.pipeline.Fresco
import com.facebook.imagepipeline.cache.MemoryCacheParams
import com.facebook.imagepipeline.core.ImagePipelineConfig
import java.util.concurrent.TimeUnit
import com.facebook.imagepipeline.memory.BitmapPoolType
import com.facebook.imagepipeline.memory.PoolConfig
import com.facebook.imagepipeline.memory.PoolFactory
import com.lynx.service.http.LynxHttpService
import com.lynx.service.image.LynxImageService
import com.lynx.service.log.LynxLogService
import com.lynx.tasm.LynxEnv
import com.lynx.tasm.service.LynxServiceCenter

class ChipApplication : Application() {

    override fun onCreate() {
        super.onCreate()
        initLynxServices()
        initLynxEnv()
    }

    private fun initLynxServices() {
        // The legacy pooled allocator has a hard cap (~192 MB) and once every decoded
        // bitmap on screen adds up to it, every further decode fails for good. Plain
        // allocation lets the GC reclaim bitmaps as views release them.
        val poolConfig = PoolConfig.newBuilder()
            .setBitmapPoolType(BitmapPoolType.DUMMY)
            .setIgnoreBitmapPoolHardCap(true)
            .build()
        val factory = PoolFactory(poolConfig)
        val config = ImagePipelineConfig.newBuilder(applicationContext)
            .setPoolFactory(factory)
            // Decode content:// photos at the size the <image> is laid out at instead of full-res.
            // Fresco also serves MediaStore thumbnails for small content://media/ requests.
            .setDownsampleEnabled(true)
            .setResizeAndRotateEnabledForNetwork(true)
            // Full-res photos decode to ~7 MB each; without a cap the decoded-bitmap cache
            // grows until the pool's 192 MB hard cap and every further load fails.
            .setBitmapMemoryCacheParamsSupplier {
                MemoryCacheParams(
                    64 * 1024 * 1024, // total bytes
                    96, // entries
                    16 * 1024 * 1024, // eviction queue bytes
                    16, // eviction queue entries
                    12 * 1024 * 1024, // largest single entry
                    TimeUnit.MINUTES.toMillis(5),
                )
            }
            .build()
        Fresco.initialize(applicationContext, config)

        LynxServiceCenter.inst().registerService(LynxImageService.getInstance())
        LynxServiceCenter.inst().registerService(LynxLogService)
        LynxServiceCenter.inst().registerService(LynxHttpService)
    }

    private fun initLynxEnv() {
        LynxEnv.inst().init(this, null, ChipTemplateProvider(this), null)
        // Serve the CSS @font-face URLs from assets, and pre-register the family as a fallback.
        LynxFontFaceLoader.setLoader(ChipFontLoader(this))
        TypefaceCache.cacheTypefaceFromAssets(assets, "JetBrains Mono", Typeface.NORMAL, "fonts/JetBrainsMono-Regular.ttf")
        TypefaceCache.cacheTypefaceFromAssets(assets, "JetBrains Mono", Typeface.BOLD, "fonts/JetBrainsMono-Bold.ttf")
        // Names must match `src/typing.d.ts`.
        LynxEnv.inst().registerModule("ChipPhotos", ChipPhotosModule::class.java)
        LynxEnv.inst().registerModule("ChipStorage", ChipStorageModule::class.java)
        LynxEnv.inst().registerModule("ChipApp", ChipAppModule::class.java)
        // <video> for the viewer. XElementBehaviors() only bundles the core and <svg> generators.
        LynxEnv.inst().addBehaviors(com.lynx.xelement.video.BehaviorGenerator.getBehaviors())
    }
}
