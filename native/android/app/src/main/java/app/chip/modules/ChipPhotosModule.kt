package app.chip.modules

import android.Manifest
import android.content.ClipData
import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.provider.Settings
import androidx.appcompat.app.AlertDialog
import androidx.core.content.ContextCompat
import androidx.exifinterface.media.ExifInterface
import app.chip.ChipHost
import com.lynx.jsbridge.LynxMethod
import com.lynx.jsbridge.LynxModule
import com.lynx.react.bridge.Callback
import com.lynx.react.bridge.JavaOnlyArray
import com.lynx.react.bridge.JavaOnlyMap
import com.lynx.react.bridge.ReadableArray
import com.lynx.react.bridge.ReadableMap
import com.lynx.tasm.behavior.LynxContext
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.Executors

/**
 * Photo library bridge for Chip, backed by MediaStore.
 *
 * Notes on Android semantics:
 *  - "Albums" are MediaStore buckets (folders). A photo lives in exactly one
 *    bucket, so addToAlbum *moves* the file into `Pictures/<album>/` and
 *    removeFromAlbum moves it back to `DCIM/Camera/`.
 *  - setDate rewrites EXIF DateTimeOriginal/Digitized/DateTime and the
 *    MediaStore DATE_TAKEN column, so Google Photos, Samsung Gallery etc. all
 *    agree. On Android 11+ the system shows a one-time consent dialog per batch.
 *  - Those consent dialogs (write, trash, favorite) are skipped once the user turns
 *    on "Media management" for Chip (MANAGE_MEDIA, Android 12+). offerMediaManagement
 *    suggests it once, before the first write.
 *  - trash uses MediaStore.createTrashRequest (Android 11+), which lands in the
 *    gallery's own trash with the usual 30-day recovery window.
 *  - Videos come back as "photos" with mediaType = "video". Their URI loads a
 *    poster frame into <image> (Fresco) and plays in <video> (ExoPlayer). setDate
 *    only updates MediaStore for them, since MP4 has no EXIF.
 */
class ChipPhotosModule(context: Context) : LynxModule(context) {

    private val io = Executors.newSingleThreadExecutor()
    private val ctx: Context get() = (mContext as LynxContext).context
    private val resolver get() = ctx.contentResolver
    /** Photos and videos are read together from the Files table, filtered by MEDIA_TYPE. */
    private val collection: Uri = MediaStore.Files.getContentUri("external")
    private val imageCollection: Uri =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL)
        else MediaStore.Images.Media.EXTERNAL_CONTENT_URI
    private val videoCollection: Uri =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL)
        else MediaStore.Video.Media.EXTERNAL_CONTENT_URI
    private val mediaFilter =
        "${MediaStore.Files.FileColumns.MEDIA_TYPE} IN (${MediaStore.Files.FileColumns.MEDIA_TYPE_IMAGE}, ${MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO})"

    /* ------------------------------- helpers ------------------------------- */

    private fun ok(data: Any?): JavaOnlyMap = JavaOnlyMap().apply {
        putBoolean("ok", true)
        when (data) {
            null -> putNull("data")
            is JavaOnlyMap -> putMap("data", data)
            is JavaOnlyArray -> putArray("data", data)
            is String -> putString("data", data)
            else -> putString("data", data.toString())
        }
    }

    private fun fail(message: String?): JavaOnlyMap = JavaOnlyMap().apply {
        putBoolean("ok", false)
        putString("error", message ?: "unknown error")
    }

    private fun async(callback: Callback, block: () -> Any?) {
        io.execute {
            val result = try { ok(block()) } catch (e: Exception) { fail(e.message) }
            ChipHost.activity?.runOnUiThread { callback.invoke(result) } ?: callback.invoke(result)
        }
    }

    /** Typed Images/Video URIs: Fresco, ExoPlayer and the MediaStore consent requests all want these, not Files URIs. */
    private fun uriFor(id: Long, video: Boolean): Uri =
        ContentUris.withAppendedId(if (video) videoCollection else imageCollection, id)

    /** Typed URIs for ids that came from JS, looked up in one query. */
    private fun urisFor(ids: List<String>): List<Uri> {
        if (ids.isEmpty()) return emptyList()
        val videos = HashSet<Long>()
        resolver.query(
            collection,
            arrayOf(MediaStore.Files.FileColumns._ID, MediaStore.Files.FileColumns.MEDIA_TYPE),
            "${MediaStore.Files.FileColumns._ID} IN (${ids.joinToString(",") { "?" }})",
            ids.toTypedArray(),
            null,
        )?.use { c ->
            while (c.moveToNext()) {
                if (c.getInt(1) == MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO) videos.add(c.getLong(0))
            }
        }
        return ids.map { it.toLong() }.map { uriFor(it, it in videos) }
    }

    private fun readPermissions(): List<String> =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) listOf(Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.READ_MEDIA_VIDEO)
        else listOf(Manifest.permission.READ_EXTERNAL_STORAGE)

    private fun granted(permission: String): Boolean =
        ContextCompat.checkSelfPermission(ctx, permission) == PackageManager.PERMISSION_GRANTED

    /** Photos are enough to use the app; videos are asked for alongside but never required. */
    private fun hasRead(): Boolean = granted(readPermissions().first())

    private fun hasAllReads(): Boolean = readPermissions().all(::granted)

    private fun hasPartial(): Boolean =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE &&
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED) == PackageManager.PERMISSION_GRANTED

    /* ----------------------------- permissions ----------------------------- */

    @LynxMethod
    fun requestPermission(callback: Callback) {
        if (hasAllReads()) return callback.invoke("granted")
        val delegate = ChipHost.delegate ?: return callback.invoke(
            when {
                hasRead() -> "granted"
                hasPartial() -> "limited"
                else -> "denied"
            }
        )
        val perms = buildList {
            addAll(readPermissions())
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) add(Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) add(Manifest.permission.ACCESS_MEDIA_LOCATION)
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) add(Manifest.permission.WRITE_EXTERNAL_STORAGE)
        }.toTypedArray()
        delegate.requestPermissions(perms) {
            callback.invoke(
                when {
                    hasRead() -> "granted"
                    hasPartial() -> "limited"
                    else -> "denied"
                }
            )
        }
    }

    /* ------------------------------- queries ------------------------------- */

    private val projection = arrayOf(
        MediaStore.Images.Media._ID,
        MediaStore.Images.Media.DATE_TAKEN,
        MediaStore.Images.Media.DATE_ADDED,
        MediaStore.Images.Media.DATE_MODIFIED,
        MediaStore.Images.Media.WIDTH,
        MediaStore.Images.Media.HEIGHT,
        MediaStore.Images.Media.MIME_TYPE,
        MediaStore.Images.Media.SIZE,
        MediaStore.Images.Media.DISPLAY_NAME,
        MediaStore.Images.Media.BUCKET_ID,
        MediaStore.Images.Media.BUCKET_DISPLAY_NAME,
        MediaStore.Images.Media.RELATIVE_PATH,
        MediaStore.Images.Media.IS_FAVORITE,
        MediaStore.Files.FileColumns.MEDIA_TYPE,
        MediaStore.Video.VideoColumns.DURATION,
    )

    private data class Row(
        val id: Long, val takenAt: Long, val modifiedAt: Long, val width: Int, val height: Int,
        val mime: String, val size: Long, val name: String, val bucketId: String, val bucketName: String,
        val relativePath: String, val favorite: Boolean, val video: Boolean, val durationMs: Long,
    )

    private val Row.uri: Uri get() = uriFor(id, video)

    private fun query(where: String?, args: Array<String>?, limit: Int = 0, offset: Int = 0): List<Row> {
        val out = ArrayList<Row>()
        val selection = if (where == null) mediaFilter else "$mediaFilter AND ($where)"
        // Photos without an EXIF date get a 0 DATE_TAKEN; sort them by the file date instead of at the end.
        val sort = "COALESCE(NULLIF(${MediaStore.Images.Media.DATE_TAKEN}, 0), ${MediaStore.Images.Media.DATE_ADDED} * 1000, ${MediaStore.Images.Media.DATE_MODIFIED} * 1000) DESC"
        val simpleSort = "${MediaStore.Images.Media.DATE_TAKEN} DESC, ${MediaStore.Images.Media.DATE_ADDED} DESC"
        val cursor = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val bundle = android.os.Bundle().apply {
                putString(android.content.ContentResolver.QUERY_ARG_SQL_SELECTION, selection)
                putStringArray(android.content.ContentResolver.QUERY_ARG_SQL_SELECTION_ARGS, args)
                putString(android.content.ContentResolver.QUERY_ARG_SQL_SORT_ORDER, sort)
                if (limit > 0) putInt(android.content.ContentResolver.QUERY_ARG_LIMIT, limit)
                if (offset > 0) putInt(android.content.ContentResolver.QUERY_ARG_OFFSET, offset)
                putInt(MediaStore.QUERY_ARG_MATCH_TRASHED, MediaStore.MATCH_EXCLUDE)
            }
            try {
                resolver.query(collection, projection, bundle, null)
            } catch (e: Exception) {
                bundle.putString(android.content.ContentResolver.QUERY_ARG_SQL_SORT_ORDER, simpleSort)
                resolver.query(collection, projection, bundle, null)
            }
        } else {
            val sortLimit = if (limit > 0) "$sort LIMIT $limit OFFSET $offset" else sort
            resolver.query(collection, projection, selection, args, sortLimit)
        } ?: return out

        cursor.use { c ->
            val iId = c.getColumnIndexOrThrow(MediaStore.Images.Media._ID)
            val iTaken = c.getColumnIndexOrThrow(MediaStore.Images.Media.DATE_TAKEN)
            val iAdded = c.getColumnIndexOrThrow(MediaStore.Images.Media.DATE_ADDED)
            val iMod = c.getColumnIndexOrThrow(MediaStore.Images.Media.DATE_MODIFIED)
            val iW = c.getColumnIndexOrThrow(MediaStore.Images.Media.WIDTH)
            val iH = c.getColumnIndexOrThrow(MediaStore.Images.Media.HEIGHT)
            val iMime = c.getColumnIndexOrThrow(MediaStore.Images.Media.MIME_TYPE)
            val iSize = c.getColumnIndexOrThrow(MediaStore.Images.Media.SIZE)
            val iName = c.getColumnIndexOrThrow(MediaStore.Images.Media.DISPLAY_NAME)
            val iBucket = c.getColumnIndexOrThrow(MediaStore.Images.Media.BUCKET_ID)
            val iBucketName = c.getColumnIndexOrThrow(MediaStore.Images.Media.BUCKET_DISPLAY_NAME)
            val iRel = c.getColumnIndex(MediaStore.Images.Media.RELATIVE_PATH)
            val iFav = c.getColumnIndex(MediaStore.Images.Media.IS_FAVORITE)
            val iType = c.getColumnIndexOrThrow(MediaStore.Files.FileColumns.MEDIA_TYPE)
            val iDuration = c.getColumnIndex(MediaStore.Video.VideoColumns.DURATION)
            while (c.moveToNext()) {
                val taken = c.getLong(iTaken).takeIf { it > 0 }
                    ?: (c.getLong(iAdded) * 1000).takeIf { it > 0 }
                    ?: (c.getLong(iMod) * 1000).takeIf { it > 0 }
                    ?: System.currentTimeMillis()
                val id = c.getLong(iId)
                val video = c.getInt(iType) == MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO
                // MediaStore's _SIZE can be stale (a few bytes) after another app rewrote the file; ask the file itself then.
                val size = c.getLong(iSize).let { s -> if (s < 1024) fileSize(uriFor(id, video)) ?: s else s }
                out.add(
                    Row(
                        id = id,
                        takenAt = taken,
                        modifiedAt = c.getLong(iMod) * 1000,
                        width = c.getInt(iW),
                        height = c.getInt(iH),
                        mime = c.getString(iMime) ?: "image/*",
                        size = size,
                        name = c.getString(iName) ?: "",
                        bucketId = c.getString(iBucket) ?: "",
                        bucketName = c.getString(iBucketName) ?: "",
                        relativePath = if (iRel >= 0) c.getString(iRel) ?: "" else "",
                        favorite = iFav >= 0 && c.getInt(iFav) == 1,
                        video = video,
                        durationMs = if (iDuration >= 0) c.getLong(iDuration) else 0,
                    )
                )
            }
        }
        return out
    }

    private fun fileSize(uri: Uri): Long? =
        runCatching { resolver.openFileDescriptor(uri, "r")?.use { it.statSize } }.getOrNull()?.takeIf { it > 0 }

    private fun Row.toMap(): JavaOnlyMap = JavaOnlyMap().apply {
        val uri = uri.toString()
        putString("id", id.toString())
        putString("uri", uri)
        // Fresco serves MediaStore thumbnails for small content:// requests, and a poster frame for videos.
        putString("thumbUri", uri)
        putInt("width", width)
        putInt("height", height)
        putDouble("takenAt", takenAt.toDouble())
        putDouble("modifiedAt", modifiedAt.toDouble())
        putBoolean("isFavorite", favorite)
        putString("mime", mime)
        putDouble("sizeBytes", size.toDouble())
        putString("fileName", name)
        putArray("albumIds", JavaOnlyArray().apply { if (isUserAlbumPath(relativePath)) pushString(bucketId) })
        putString("mediaType", if (video) "video" else "image")
        putDouble("durationMs", if (video) durationMs.toDouble() else 0.0)
    }

    /** Camera roll folders are not "albums"; everything else under Pictures/ or DCIM/ is. */
    private fun isUserAlbumPath(relativePath: String): Boolean {
        val p = relativePath.trimEnd('/')
        if (p.equals("DCIM/Camera", true) || p.equals("DCIM", true) || p.equals("Pictures", true)) return false
        if (p.startsWith("Pictures/Screenshots", true) || p.startsWith("DCIM/Screenshots", true)) return false
        return p.startsWith("Pictures/", true) || p.startsWith("DCIM/", true)
    }

    @LynxMethod
    fun getMonths(callback: Callback) = async(callback) {
        val cal = Calendar.getInstance()
        data class Acc(var count: Int, var newest: Long, var cover: Uri, val year: Int, val month: Int)
        val months = LinkedHashMap<String, Acc>()
        for (r in query(null, null)) {
            cal.timeInMillis = r.takenAt
            val y = cal.get(Calendar.YEAR)
            val m = cal.get(Calendar.MONTH) + 1
            val key = String.format(Locale.US, "%04d-%02d", y, m)
            val acc = months.getOrPut(key) { Acc(0, 0, r.uri, y, m) }
            acc.count++
            if (r.takenAt > acc.newest) { acc.newest = r.takenAt; acc.cover = r.uri }
        }
        JavaOnlyArray().apply {
            months.entries.sortedByDescending { it.key }.forEach { (key, a) ->
                pushMap(JavaOnlyMap().apply {
                    putString("key", key)
                    putInt("year", a.year)
                    putInt("month", a.month)
                    putInt("count", a.count)
                    putString("coverUri", a.cover.toString())
                })
            }
        }
    }

    @LynxMethod
    fun getPhotos(q: ReadableMap, callback: Callback) = async(callback) {
        val sel = ArrayList<String>()
        val args = ArrayList<String>()
        if (q.hasKey("from")) {
            val from = q.getDouble("from").toLong()
            sel.add("(${MediaStore.Images.Media.DATE_TAKEN} >= ? OR (${MediaStore.Images.Media.DATE_TAKEN} IS NULL AND ${MediaStore.Images.Media.DATE_ADDED} * 1000 >= ?))")
            args.add(from.toString()); args.add(from.toString())
        }
        if (q.hasKey("to")) {
            val to = q.getDouble("to").toLong()
            sel.add("(${MediaStore.Images.Media.DATE_TAKEN} < ? OR (${MediaStore.Images.Media.DATE_TAKEN} IS NULL AND ${MediaStore.Images.Media.DATE_ADDED} * 1000 < ?))")
            args.add(to.toString()); args.add(to.toString())
        }
        if (q.hasKey("albumId")) {
            sel.add("${MediaStore.Images.Media.BUCKET_ID} = ?")
            args.add(q.getString("albumId"))
        }
        if (q.hasKey("favoritesOnly") && q.getBoolean("favoritesOnly") && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            sel.add("${MediaStore.Images.Media.IS_FAVORITE} = 1")
        }
        val limit = if (q.hasKey("limit")) q.getInt("limit") else 0
        val offset = if (q.hasKey("offset")) q.getInt("offset") else 0
        val rows = query(sel.joinToString(" AND ").ifEmpty { null }, args.toTypedArray().ifEmpty { null }, limit, offset)
        JavaOnlyArray().apply { rows.forEach { pushMap(it.toMap()) } }
    }

    @LynxMethod
    fun getAlbums(callback: Callback) = async(callback) {
        data class Acc(val title: String, var count: Int, var newest: Long, var cover: Uri)
        val buckets = LinkedHashMap<String, Acc>()
        for (r in query(null, null)) {
            if (!isUserAlbumPath(r.relativePath)) continue
            val acc = buckets.getOrPut(r.bucketId) { Acc(r.bucketName, 0, 0, r.uri) }
            acc.count++
            if (r.takenAt > acc.newest) { acc.newest = r.takenAt; acc.cover = r.uri }
        }
        JavaOnlyArray().apply {
            buckets.entries.sortedBy { it.value.title.lowercase() }.forEach { (id, a) ->
                pushMap(JavaOnlyMap().apply {
                    putString("id", id)
                    putString("title", a.title)
                    putInt("count", a.count)
                    putString("coverUri", a.cover.toString())
                    putString("kind", "user")
                })
            }
        }
    }

    @LynxMethod
    fun getPhotoInfo(id: String, callback: Callback) = async(callback) {
        val row = query("${MediaStore.Images.Media._ID} = ?", arrayOf(id)).firstOrNull() ?: error("Photo not found")
        val uri = row.uri
        JavaOnlyMap().apply {
            putString("id", id)
            putString("fileName", row.name)
            putString("path", row.relativePath + row.name)
            if (!row.video) try {
                val locUri = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) MediaStore.setRequireOriginal(uri) else uri
                resolver.openInputStream(locUri)?.use { input ->
                    val exif = ExifInterface(input)
                    val make = exif.getAttribute(ExifInterface.TAG_MAKE)
                    val model = exif.getAttribute(ExifInterface.TAG_MODEL)
                    if (make != null || model != null) putString("camera", listOfNotNull(make, model).joinToString(" "))
                    exif.getAttribute(ExifInterface.TAG_LENS_MODEL)?.let { putString("lens", it) }
                    exif.getAttributeInt(ExifInterface.TAG_ISO_SPEED_RATINGS, 0).takeIf { it > 0 }?.let { putInt("iso", it) }
                    exif.getAttributeDouble(ExifInterface.TAG_EXPOSURE_TIME, 0.0).takeIf { it > 0 }?.let {
                        putString("exposure", if (it < 1) "1/${Math.round(1 / it)} s" else "${it} s")
                    }
                    exif.getAttributeDouble(ExifInterface.TAG_F_NUMBER, 0.0).takeIf { it > 0 }?.let { putString("aperture", "f/$it") }
                    exif.getAttributeDouble(ExifInterface.TAG_FOCAL_LENGTH, 0.0).takeIf { it > 0 }?.let { putString("focalLength", "$it mm") }
                    exif.latLong?.let { putDouble("latitude", it[0]); putDouble("longitude", it[1]) }
                }
            } catch (_: Exception) { /* EXIF is best-effort */ }
        }
    }

    /** Videos play straight from their MediaStore URI; ExoPlayer reads content:// itself. */
    @LynxMethod
    fun getVideoUri(id: String, callback: Callback) = async(callback) {
        uriFor(id.toLong(), video = true).toString()
    }

    /* -------------------------------- writes ------------------------------- */

    /**
     * With MANAGE_MEDIA (Android 12+) the write / trash / favorite requests are granted
     * without a dialog. Offer it once, before the first request; `then` runs whatever the answer.
     */
    private fun offerMediaManagement(then: () -> Unit) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || MediaStore.canManageMedia(ctx)) return then()
        val prefs = ctx.getSharedPreferences("chip.media", Context.MODE_PRIVATE)
        val activity = ChipHost.activity
        val delegate = ChipHost.delegate
        if (activity == null || delegate == null || prefs.getBoolean("manageMediaOffered", false)) return then()
        prefs.edit().putBoolean("manageMediaOffered", true).apply()
        activity.runOnUiThread {
            var opened = false
            AlertDialog.Builder(activity)
                .setTitle("Edit photos without asking each time?")
                .setMessage(
                    "Android asks before Chip changes any photo. Turn on media management for Chip once, " +
                        "and album moves, dates, favourites and deletes go through without a prompt."
                )
                .setPositiveButton("Open settings") { _, _ ->
                    opened = true
                    val intent = Intent(Settings.ACTION_REQUEST_MANAGE_MEDIA, Uri.parse("package:${ctx.packageName}"))
                    delegate.launchIntent(intent) { then() }
                }
                .setNegativeButton("Not now", null)
                .setOnDismissListener { if (!opened) then() }
                .show()
        }
    }

    /** Ask for write consent on Android 11+, then run `block` on the IO thread. */
    private fun withWriteAccess(uris: List<Uri>, callback: Callback, block: () -> Any?) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            offerMediaManagement {
                val delegate = ChipHost.delegate ?: return@offerMediaManagement callback.invoke(fail("No foreground activity"))
                val pi = MediaStore.createWriteRequest(resolver, uris)
                delegate.launchIntentSender(pi.intentSender) { granted ->
                    if (granted) async(callback, block) else callback.invoke(fail("Write access was declined"))
                }
            }
        } else {
            async(callback, block)
        }
    }

    @LynxMethod
    fun setDate(id: String, takenAt: Double, callback: Callback) {
        val uri = urisFor(listOf(id)).first()
        val isVideo = uri.toString().startsWith(videoCollection.toString())
        val millis = takenAt.toLong()
        withWriteAccess(listOf(uri), callback) {
            // 1. EXIF — what Google Photos and most galleries trust. Videos have none; MediaStore alone carries their date.
            if (!isVideo) resolver.openFileDescriptor(uri, "rw")?.use { pfd ->
                val exif = ExifInterface(pfd.fileDescriptor)
                val local = SimpleDateFormat("yyyy:MM:dd HH:mm:ss", Locale.US).format(Date(millis))
                val offset = SimpleDateFormat("XXX", Locale.US).apply { timeZone = TimeZone.getDefault() }.format(Date(millis))
                exif.setAttribute(ExifInterface.TAG_DATETIME_ORIGINAL, local)
                exif.setAttribute(ExifInterface.TAG_DATETIME_DIGITIZED, local)
                exif.setAttribute(ExifInterface.TAG_DATETIME, local)
                exif.setAttribute(ExifInterface.TAG_OFFSET_TIME_ORIGINAL, offset)
                exif.setAttribute(ExifInterface.TAG_OFFSET_TIME_DIGITIZED, offset)
                exif.setAttribute(ExifInterface.TAG_OFFSET_TIME, offset)
                exif.setAttribute(ExifInterface.TAG_SUBSEC_TIME_ORIGINAL, String.format(Locale.US, "%03d", millis % 1000))
                exif.saveAttributes()
            } ?: error("Could not open photo for writing")
            // 2. MediaStore — what the system picker and older galleries sort by.
            val values = ContentValues().apply { put(MediaStore.Images.Media.DATE_TAKEN, millis) }
            resolver.update(uri, values, null, null)
            null
        }
    }

    @LynxMethod
    fun setFavorite(id: String, value: Boolean, callback: Callback) {
        val uri = urisFor(listOf(id)).first()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            offerMediaManagement {
                val delegate = ChipHost.delegate ?: return@offerMediaManagement callback.invoke(fail("No foreground activity"))
                val pi = MediaStore.createFavoriteRequest(resolver, listOf(uri), value)
                delegate.launchIntentSender(pi.intentSender) { granted ->
                    callback.invoke(if (granted) ok(null) else fail("Declined"))
                }
            }
        } else {
            // No system favorite flag before Android 11; remember it locally.
            ctx.getSharedPreferences("chip.favorites", Context.MODE_PRIVATE).edit().putBoolean(id, value).apply()
            callback.invoke(ok(null))
        }
    }

    @LynxMethod
    fun trash(ids: ReadableArray, callback: Callback) {
        val uris = urisFor((0 until ids.size()).map { ids.getString(it) })
        if (uris.isEmpty()) return callback.invoke(ok(null))
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            offerMediaManagement {
                val delegate = ChipHost.delegate ?: return@offerMediaManagement callback.invoke(fail("No foreground activity"))
                val pi = MediaStore.createTrashRequest(resolver, uris, true)
                delegate.launchIntentSender(pi.intentSender) { granted ->
                    callback.invoke(if (granted) ok(null) else fail("Deletion was declined"))
                }
            }
        } else {
            async(callback) {
                for (u in uris) resolver.delete(u, null, null)
                null
            }
        }
    }

    /* -------------------------------- share -------------------------------- */

    /** MediaStore URIs go straight to the chooser; the read grant travels with the ClipData, so no FileProvider is needed. */
    @LynxMethod
    fun share(ids: ReadableArray, callback: Callback) {
        val activity = ChipHost.activity ?: return callback.invoke(fail("No foreground activity"))
        val uris = urisFor((0 until ids.size()).map { ids.getString(it) })
        if (uris.isEmpty()) return callback.invoke(ok(null))
        val videos = uris.count { it.toString().startsWith(videoCollection.toString()) }
        val type = when (videos) {
            0 -> "image/*"
            uris.size -> "video/*"
            else -> "*/*"
        }
        val send = if (uris.size == 1) {
            Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_STREAM, uris.first())
        } else {
            Intent(Intent.ACTION_SEND_MULTIPLE).putParcelableArrayListExtra(Intent.EXTRA_STREAM, ArrayList(uris))
        }
        send.type = type
        send.clipData = ClipData.newRawUri(null, uris.first()).apply { uris.drop(1).forEach { addItem(ClipData.Item(it)) } }
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        activity.runOnUiThread {
            try {
                activity.startActivity(Intent.createChooser(send, null))
                callback.invoke(ok(null))
            } catch (e: Exception) {
                callback.invoke(fail(e.message))
            }
        }
    }

    /* -------------------------------- albums ------------------------------- */

    private fun albumsDir(): String = "${Environment.DIRECTORY_PICTURES}/"

    @LynxMethod
    fun createAlbum(title: String, callback: Callback) = async(callback) {
        val safe = title.replace(Regex("[\\\\/:*?\"<>|]"), "_").trim()
        require(safe.isNotEmpty()) { "Album name is empty" }
        // A bucket exists once a file lives in it; we return a synthetic id built from the path,
        // which equals MediaStore's BUCKET_ID (lower-case hash of the directory path) after first move.
        val path = albumsDir() + safe + "/"
        val root = Environment.getExternalStorageDirectory().absolutePath
        java.io.File("$root/$path").mkdirs()
        JavaOnlyMap().apply {
            putString("id", bucketIdFor("$root/${path.trimEnd('/')}"))
            putString("title", safe)
            putInt("count", 0)
            putString("kind", "user")
        }
    }

    /** MediaStore computes BUCKET_ID as the hash of the lower-cased parent directory path. */
    private fun bucketIdFor(dirPath: String): String = dirPath.lowercase().hashCode().toString()

    private fun movePhotos(ids: ReadableArray, targetRelativePath: String, callback: Callback) =
        movePhotos((0 until ids.size()).map { ids.getString(it) }, targetRelativePath, callback) {}

    /** `after` runs on the io thread once every file has moved. */
    private fun movePhotos(ids: List<String>, targetRelativePath: String, callback: Callback, after: () -> Unit) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            return callback.invoke(fail("Moving photos between albums needs Android 10 or newer"))
        }
        val uris = urisFor(ids)
        withWriteAccess(uris, callback) {
            val values = ContentValues().apply { put(MediaStore.Images.Media.RELATIVE_PATH, targetRelativePath) }
            for (u in uris) resolver.update(u, values, null, null)
            after()
            null
        }
    }

    @LynxMethod
    fun addToAlbum(ids: ReadableArray, albumId: String, callback: Callback) {
        io.execute {
            // Resolve the album's folder from any member, or from a freshly created (empty) folder.
            val member = query("${MediaStore.Images.Media.BUCKET_ID} = ?", arrayOf(albumId)).firstOrNull()
            val target = member?.relativePath ?: findEmptyAlbumDir(albumId)
            if (target == null) {
                ChipHost.activity?.runOnUiThread { callback.invoke(fail("Album not found")) }
            } else {
                ChipHost.activity?.runOnUiThread { movePhotos(ids, target, callback) }
            }
        }
    }

    private fun findEmptyAlbumDir(albumId: String): String? {
        val root = Environment.getExternalStorageDirectory()
        val pictures = java.io.File(root, Environment.DIRECTORY_PICTURES)
        return pictures.listFiles()?.firstOrNull { it.isDirectory && bucketIdFor(it.absolutePath) == albumId }
            ?.let { "${Environment.DIRECTORY_PICTURES}/${it.name}/" }
    }

    @LynxMethod
    fun removeFromAlbum(ids: ReadableArray, @Suppress("UNUSED_PARAMETER") albumId: String, callback: Callback) {
        ChipHost.activity?.runOnUiThread { movePhotos(ids, "${Environment.DIRECTORY_DCIM}/Camera/", callback) }
            ?: callback.invoke(fail("No foreground activity"))
    }

    /**
     * An album is its folder, so deleting it moves every member back to DCIM/Camera (one consent
     * dialog for the whole batch), then removes the folder if nothing else is left in it.
     */
    @LynxMethod
    fun deleteAlbum(albumId: String, callback: Callback) {
        io.execute {
            val members = query("${MediaStore.Images.Media.BUCKET_ID} = ?", arrayOf(albumId))
            val dir = members.firstOrNull()?.relativePath ?: findEmptyAlbumDir(albumId)
            val removeDir = {
                if (dir != null) {
                    val folder = java.io.File(Environment.getExternalStorageDirectory(), dir)
                    if (folder.list()?.isEmpty() == true) runCatching { folder.delete() }
                }
            }
            if (members.isEmpty()) {
                removeDir()
                ChipHost.activity?.runOnUiThread { callback.invoke(ok(null)) } ?: callback.invoke(ok(null))
            } else {
                val ids = members.map { it.id.toString() }
                ChipHost.activity?.runOnUiThread {
                    movePhotos(ids, "${Environment.DIRECTORY_DCIM}/Camera/", callback, removeDir)
                } ?: callback.invoke(fail("No foreground activity"))
            }
        }
    }
}
