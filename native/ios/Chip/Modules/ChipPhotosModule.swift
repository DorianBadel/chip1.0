import AVFoundation
import Foundation
import ImageIO
import Photos
import UIKit

/// Photo library bridge for Chip, backed by PhotoKit.
///
/// Notes on iOS semantics:
///  - setDate changes `PHAsset.creationDate`, which is what Photos, widgets and
///    every PhotoKit-based gallery sort by. The original file's EXIF is left
///    untouched (PhotoKit does not allow rewriting it); exports from Photos use
///    the adjusted creation date in their metadata.
///  - trash calls `PHAssetChangeRequest.deleteAssets`, which moves photos to
///    "Recently Deleted" after the system confirmation dialog.
///  - Albums are user `PHAssetCollection`s; a photo may be in several.
///  - Videos are listed with the photos (`mediaType` = "video"); their image
///    URIs load a poster frame, and `getVideoUri` resolves a playable file URL.
@objcMembers
public final class ChipPhotosModule: NSObject, LynxModule {
    public static var name: String { "ChipPhotos" }

    public static var methodLookup: [String: String] {
        [
            "requestPermission": NSStringFromSelector(#selector(requestPermission(_:))),
            "getMonths": NSStringFromSelector(#selector(getMonths(_:))),
            "getPhotos": NSStringFromSelector(#selector(getPhotos(_:callback:))),
            "getAlbums": NSStringFromSelector(#selector(getAlbums(_:))),
            "getPhotoInfo": NSStringFromSelector(#selector(getPhotoInfo(_:callback:))),
            "getVideoUri": NSStringFromSelector(#selector(getVideoUri(_:callback:))),
            "createAlbum": NSStringFromSelector(#selector(createAlbum(_:callback:))),
            "addToAlbum": NSStringFromSelector(#selector(addToAlbum(_:albumId:callback:))),
            "removeFromAlbum": NSStringFromSelector(#selector(removeFromAlbum(_:albumId:callback:))),
            "deleteAlbum": NSStringFromSelector(#selector(deleteAlbum(_:callback:))),
            "setFavorite": NSStringFromSelector(#selector(setFavorite(_:value:callback:))),
            "setDate": NSStringFromSelector(#selector(setDate(_:takenAt:callback:))),
            "trash": NSStringFromSelector(#selector(trash(_:callback:))),
            "share": NSStringFromSelector(#selector(share(_:callback:))),
        ]
    }

    public override init() { super.init() }
    public required init(param: Any) { super.init() }
    public required init(lynxContext: LynxContext) { super.init() }

    private let queue = DispatchQueue(label: "app.chip.photos", qos: .userInitiated)

    // MARK: - Result helpers

    private func ok(_ data: Any?) -> [String: Any] {
        var r: [String: Any] = ["ok": true]
        if let data { r["data"] = data }
        return r
    }

    private func fail(_ message: String) -> [String: Any] {
        ["ok": false, "error": message]
    }

    private func respond(_ callback: @escaping LynxCallbackBlock, _ result: [String: Any]) {
        DispatchQueue.main.async { callback(result) }
    }

    private func asyncResult(_ callback: @escaping LynxCallbackBlock, _ block: @escaping () throws -> Any?) {
        queue.async {
            do {
                let data = try block()
                self.respond(callback, self.ok(data))
            } catch {
                self.respond(callback, self.fail(error.localizedDescription))
            }
        }
    }

    private func performChanges(_ callback: @escaping LynxCallbackBlock, _ changes: @escaping () -> Void) {
        PHPhotoLibrary.shared().performChanges(changes) { success, error in
            self.respond(callback, success ? self.ok(nil) : self.fail(error?.localizedDescription ?? "Change was not applied"))
        }
    }

    private func fetchAssets(_ ids: [String]) -> [PHAsset] {
        let result = PHAsset.fetchAssets(withLocalIdentifiers: ids, options: nil)
        var out: [PHAsset] = []
        result.enumerateObjects { a, _, _ in out.append(a) }
        return out
    }

    private func fetchAsset(_ id: String) throws -> PHAsset {
        guard let a = fetchAssets([id]).first else { throw NSError(domain: "Chip", code: 404, userInfo: [NSLocalizedDescriptionKey: "Photo not found"]) }
        return a
    }

    // MARK: - Permission

    func requestPermission(_ callback: @escaping LynxCallbackBlock) {
        func map(_ s: PHAuthorizationStatus) -> String {
            switch s {
            case .authorized: return "granted"
            case .limited: return "limited"
            default: return "denied"
            }
        }
        let current = PHPhotoLibrary.authorizationStatus(for: .readWrite)
        if current == .authorized || current == .limited { return callback(map(current)) }
        PHPhotoLibrary.requestAuthorization(for: .readWrite) { status in
            DispatchQueue.main.async { callback(map(status)) }
        }
    }

    // MARK: - Serialization

    private func albumIds(for asset: PHAsset) -> [String] {
        let cols = PHAssetCollection.fetchAssetCollectionsContaining(asset, with: .album, options: nil)
        var ids: [String] = []
        cols.enumerateObjects { c, _, _ in ids.append(c.localIdentifier) }
        return ids
    }

    private func serialize(_ a: PHAsset, withAlbums: Bool) -> [String: Any] {
        let resource = PHAssetResource.assetResources(for: a).first
        let size = (resource?.value(forKey: "fileSize") as? Int64) ?? 0
        let taken = a.creationDate ?? a.modificationDate ?? Date()
        return [
            "id": a.localIdentifier,
            "uri": ChipPhotoLoader.uri(for: a, size: "full"),
            "thumbUri": ChipPhotoLoader.uri(for: a, size: "thumb"),
            "width": a.pixelWidth,
            "height": a.pixelHeight,
            "takenAt": taken.timeIntervalSince1970 * 1000,
            "modifiedAt": (a.modificationDate ?? taken).timeIntervalSince1970 * 1000,
            "isFavorite": a.isFavorite,
            "mime": mime(for: resource?.uniformTypeIdentifier),
            "sizeBytes": size,
            "fileName": resource?.originalFilename ?? "",
            "albumIds": withAlbums ? albumIds(for: a) : [],
            "mediaType": a.mediaType == .video ? "video" : "image",
            "durationMs": a.mediaType == .video ? a.duration * 1000 : 0,
        ]
    }

    private func mime(for uti: String?) -> String {
        switch uti {
        case "public.heic", "public.heif": return "image/heic"
        case "public.png": return "image/png"
        case "com.compuserve.gif": return "image/gif"
        case "public.jpeg", nil: return "image/jpeg"
        case "com.apple.quicktime-movie": return "video/quicktime"
        case "public.mpeg-4": return "video/mp4"
        default: return "image/*"
        }
    }

    private func baseOptions() -> PHFetchOptions {
        let o = PHFetchOptions()
        o.sortDescriptors = [NSSortDescriptor(key: "creationDate", ascending: false)]
        o.includeHiddenAssets = false
        return o
    }

    /// Photos and videos; Chip lists both.
    private func mediaPredicate() -> NSPredicate {
        NSPredicate(format: "mediaType == %d OR mediaType == %d", PHAssetMediaType.image.rawValue, PHAssetMediaType.video.rawValue)
    }

    // MARK: - Queries

    func getMonths(_ callback: @escaping LynxCallbackBlock) {
        asyncResult(callback) {
            let opts = self.baseOptions()
            opts.predicate = self.mediaPredicate()
            let all = PHAsset.fetchAssets(with: opts)
            let cal = Calendar.current
            struct Acc { var count = 0; var newest = Date.distantPast; var cover: PHAsset?; var year = 0; var month = 0 }
            var months: [String: Acc] = [:]
            all.enumerateObjects { a, _, _ in
                let d = a.creationDate ?? Date()
                let y = cal.component(.year, from: d)
                let m = cal.component(.month, from: d)
                let key = String(format: "%04d-%02d", y, m)
                var acc = months[key] ?? Acc(year: y, month: m)
                acc.count += 1
                if d > acc.newest { acc.newest = d; acc.cover = a }
                months[key] = acc
            }
            return months.keys.sorted(by: >).map { key -> [String: Any] in
                let a = months[key]!
                var m: [String: Any] = ["key": key, "year": a.year, "month": a.month, "count": a.count]
                if let c = a.cover { m["coverUri"] = ChipPhotoLoader.uri(for: c, size: "thumb") }
                return m
            }
        }
    }

    func getPhotos(_ query: [String: Any], callback: @escaping LynxCallbackBlock) {
        asyncResult(callback) {
            let opts = self.baseOptions()
            var preds: [NSPredicate] = [self.mediaPredicate()]
            if let from = query["from"] as? Double {
                preds.append(NSPredicate(format: "creationDate >= %@", Date(timeIntervalSince1970: from / 1000) as NSDate))
            }
            if let to = query["to"] as? Double {
                preds.append(NSPredicate(format: "creationDate < %@", Date(timeIntervalSince1970: to / 1000) as NSDate))
            }
            if let fav = query["favoritesOnly"] as? Bool, fav {
                preds.append(NSPredicate(format: "favorite == YES"))
            }
            opts.predicate = NSCompoundPredicate(andPredicateWithSubpredicates: preds)
            let limit = (query["limit"] as? Int) ?? 0
            let offset = (query["offset"] as? Int) ?? 0
            if limit > 0 && offset == 0 { opts.fetchLimit = limit }

            let result: PHFetchResult<PHAsset>
            if let albumId = query["albumId"] as? String {
                guard let album = PHAssetCollection.fetchAssetCollections(withLocalIdentifiers: [albumId], options: nil).firstObject else {
                    throw NSError(domain: "Chip", code: 404, userInfo: [NSLocalizedDescriptionKey: "Album not found"])
                }
                result = PHAsset.fetchAssets(in: album, options: opts)
            } else {
                result = PHAsset.fetchAssets(with: opts)
            }
            var out: [[String: Any]] = []
            var i = 0
            result.enumerateObjects { a, _, stop in
                defer { i += 1 }
                if i < offset { return }
                if limit > 0 && out.count >= limit { stop.pointee = true; return }
                out.append(self.serialize(a, withAlbums: true))
            }
            return out
        }
    }

    func getAlbums(_ callback: @escaping LynxCallbackBlock) {
        asyncResult(callback) {
            let cols = PHAssetCollection.fetchAssetCollections(with: .album, subtype: .albumRegular, options: nil)
            var out: [[String: Any]] = []
            cols.enumerateObjects { c, _, _ in
                let o = self.baseOptions()
                o.predicate = self.mediaPredicate()
                let assets = PHAsset.fetchAssets(in: c, options: o)
                var m: [String: Any] = [
                    "id": c.localIdentifier,
                    "title": c.localizedTitle ?? "Album",
                    "count": assets.count,
                    "kind": "user",
                ]
                if let first = assets.firstObject { m["coverUri"] = ChipPhotoLoader.uri(for: first, size: "thumb") }
                out.append(m)
            }
            return out.sorted { ($0["title"] as! String).lowercased() < ($1["title"] as! String).lowercased() }
        }
    }

    func getPhotoInfo(_ id: String, callback: @escaping LynxCallbackBlock) {
        asyncResult(callback) {
            let asset = try self.fetchAsset(id)
            let resource = PHAssetResource.assetResources(for: asset).first
            var info: [String: Any] = ["id": id, "fileName": resource?.originalFilename ?? ""]
            if let loc = asset.location {
                info["latitude"] = loc.coordinate.latitude
                info["longitude"] = loc.coordinate.longitude
            }
            if asset.mediaType == .video { return info }
            // EXIF via the original image data (synchronous, cached by Photos).
            let sem = DispatchSemaphore(value: 0)
            let o = PHImageRequestOptions()
            o.isNetworkAccessAllowed = true
            o.isSynchronous = false
            PHImageManager.default().requestImageDataAndOrientation(for: asset, options: o) { data, _, _, _ in
                defer { sem.signal() }
                guard let data, let src = CGImageSourceCreateWithData(data as CFData, nil),
                      let props = CGImageSourceCopyPropertiesAtIndex(src, 0, nil) as? [CFString: Any] else { return }
                let exif = props[kCGImagePropertyExifDictionary] as? [CFString: Any] ?? [:]
                let tiff = props[kCGImagePropertyTIFFDictionary] as? [CFString: Any] ?? [:]
                let make = tiff[kCGImagePropertyTIFFMake] as? String
                let model = tiff[kCGImagePropertyTIFFModel] as? String
                if make != nil || model != nil { info["camera"] = [make, model].compactMap { $0 }.joined(separator: " ") }
                if let lens = exif[kCGImagePropertyExifLensModel] as? String { info["lens"] = lens }
                if let iso = (exif[kCGImagePropertyExifISOSpeedRatings] as? [Int])?.first { info["iso"] = iso }
                if let t = exif[kCGImagePropertyExifExposureTime] as? Double {
                    info["exposure"] = t < 1 ? "1/\(Int((1 / t).rounded())) s" : "\(t) s"
                }
                if let f = exif[kCGImagePropertyExifFNumber] as? Double { info["aperture"] = "f/\(f)" }
                if let fl = exif[kCGImagePropertyExifFocalLength] as? Double { info["focalLength"] = "\(fl) mm" }
            }
            _ = sem.wait(timeout: .now() + 5)
            return info
        }
    }

    func getVideoUri(_ id: String, callback: @escaping LynxCallbackBlock) {
        asyncResult(callback) {
            let asset = try self.fetchAsset(id)
            let o = PHVideoRequestOptions()
            o.isNetworkAccessAllowed = true // iCloud originals
            o.version = .current
            var url: String?
            let sem = DispatchSemaphore(value: 0)
            PHImageManager.default().requestAVAsset(forVideo: asset, options: o) { av, _, _ in
                url = (av as? AVURLAsset)?.url.absoluteString
                sem.signal()
            }
            _ = sem.wait(timeout: .now() + 30)
            guard let url else { throw NSError(domain: "Chip", code: 404, userInfo: [NSLocalizedDescriptionKey: "Video is not available"]) }
            return url
        }
    }

    // MARK: - Writes

    func createAlbum(_ title: String, callback: @escaping LynxCallbackBlock) {
        var placeholder: PHObjectPlaceholder?
        PHPhotoLibrary.shared().performChanges({
            placeholder = PHAssetCollectionChangeRequest.creationRequestForAssetCollection(withTitle: title).placeholderForCreatedAssetCollection
        }) { success, error in
            guard success, let id = placeholder?.localIdentifier else {
                return self.respond(callback, self.fail(error?.localizedDescription ?? "Could not create album"))
            }
            self.respond(callback, self.ok(["id": id, "title": title, "count": 0, "kind": "user"]))
        }
    }

    func addToAlbum(_ ids: [String], albumId: String, callback: @escaping LynxCallbackBlock) {
        guard let album = PHAssetCollection.fetchAssetCollections(withLocalIdentifiers: [albumId], options: nil).firstObject else {
            return respond(callback, fail("Album not found"))
        }
        let assets = fetchAssets(ids)
        performChanges(callback) {
            // Albums behave as folders, as on Android: adding moves the photo out of its other user albums.
            for asset in assets {
                PHAssetCollection.fetchAssetCollectionsContaining(asset, with: .album, options: nil).enumerateObjects { c, _, _ in
                    guard c.localIdentifier != albumId, c.canPerform(.removeContent) else { return }
                    PHAssetCollectionChangeRequest(for: c)?.removeAssets([asset] as NSArray)
                }
            }
            PHAssetCollectionChangeRequest(for: album)?.addAssets(assets as NSArray)
        }
    }

    func removeFromAlbum(_ ids: [String], albumId: String, callback: @escaping LynxCallbackBlock) {
        guard let album = PHAssetCollection.fetchAssetCollections(withLocalIdentifiers: [albumId], options: nil).firstObject else {
            return respond(callback, fail("Album not found"))
        }
        let assets = fetchAssets(ids)
        performChanges(callback) {
            PHAssetCollectionChangeRequest(for: album)?.removeAssets(assets as NSArray)
        }
    }

    /// Deleting a collection never deletes its photos: they stay in the library. iOS asks to confirm.
    func deleteAlbum(_ albumId: String, callback: @escaping LynxCallbackBlock) {
        let albums = PHAssetCollection.fetchAssetCollections(withLocalIdentifiers: [albumId], options: nil)
        guard albums.count > 0 else { return respond(callback, fail("Album not found")) }
        performChanges(callback) {
            PHAssetCollectionChangeRequest.deleteAssetCollections(albums)
        }
    }

    func setFavorite(_ id: String, value: Bool, callback: @escaping LynxCallbackBlock) {
        let assets = fetchAssets([id])
        performChanges(callback) {
            assets.forEach { PHAssetChangeRequest(for: $0).isFavorite = value }
        }
    }

    func setDate(_ id: String, takenAt: Double, callback: @escaping LynxCallbackBlock) {
        let assets = fetchAssets([id])
        let date = Date(timeIntervalSince1970: takenAt / 1000)
        performChanges(callback) {
            assets.forEach { PHAssetChangeRequest(for: $0).creationDate = date }
        }
    }

    func trash(_ ids: [String], callback: @escaping LynxCallbackBlock) {
        let assets = fetchAssets(ids)
        guard !assets.isEmpty else { return respond(callback, ok(nil)) }
        performChanges(callback) {
            PHAssetChangeRequest.deleteAssets(assets as NSArray)
        }
    }

    // MARK: - Share

    /// Copies each asset's original resource to a temp file (iCloud allowed), then presents the share sheet.
    func share(_ ids: [String], callback: @escaping LynxCallbackBlock) {
        let assets = fetchAssets(ids)
        guard !assets.isEmpty else { return respond(callback, ok(nil)) }
        queue.async {
            let dir = FileManager.default.temporaryDirectory.appendingPathComponent("share", isDirectory: true)
            try? FileManager.default.removeItem(at: dir)
            try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            let o = PHAssetResourceRequestOptions()
            o.isNetworkAccessAllowed = true
            var urls: [URL] = []
            for asset in assets {
                let resources = PHAssetResource.assetResources(for: asset)
                guard let res = resources.first(where: { $0.type == .photo || $0.type == .video }) ?? resources.first else { continue }
                let url = dir.appendingPathComponent(res.originalFilename)
                let sem = DispatchSemaphore(value: 0)
                var failed = false
                PHAssetResourceManager.default().writeData(for: res, toFile: url, options: o) { error in
                    failed = error != nil
                    sem.signal()
                }
                _ = sem.wait(timeout: .now() + 60)
                if !failed { urls.append(url) }
            }
            DispatchQueue.main.async {
                guard !urls.isEmpty else { return callback(self.fail("Could not export for sharing")) }
                let root = UIApplication.shared.connectedScenes
                    .compactMap { ($0 as? UIWindowScene)?.keyWindow?.rootViewController }.first
                guard var top = root else { return callback(self.fail("No foreground view")) }
                while let next = top.presentedViewController { top = next }
                let sheet = UIActivityViewController(activityItems: urls, applicationActivities: nil)
                sheet.popoverPresentationController?.sourceView = top.view
                top.present(sheet, animated: true)
                callback(self.ok(nil))
            }
        }
    }
}
