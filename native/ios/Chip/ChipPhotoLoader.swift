import Photos
import SDWebImage
import UIKit

/// SDWebImage loader for `chip-photo://<localIdentifier>?size=thumb|full`.
/// LynxService's image pipeline is SDWebImage, so registering this loader makes
/// `<image src="chip-photo://…">` work with no further changes in the Lynx app.
final class ChipPhotoLoader: NSObject, SDImageLoader {
    static let shared = ChipPhotoLoader()
    static let scheme = "chip-photo"

    private let manager = PHCachingImageManager()

    static func uri(for asset: PHAsset, size: String) -> String {
        let id = asset.localIdentifier.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? asset.localIdentifier
        return "\(scheme)://\(id)?size=\(size)"
    }

    private final class Token: NSObject, SDWebImageOperation {
        var requestID: PHImageRequestID = PHInvalidImageRequestID
        weak var manager: PHImageManager?
        func cancel() {
            if requestID != PHInvalidImageRequestID { manager?.cancelImageRequest(requestID) }
        }
    }

    func canRequestImage(for url: URL?) -> Bool {
        url?.scheme == Self.scheme
    }

    func requestImage(
        with url: URL?,
        options: SDWebImageOptions = [],
        context: [SDWebImageContextOption: Any]?,
        progress progressBlock: SDImageLoaderProgressBlock?,
        completed completedBlock: SDImageLoaderCompletedBlock? = nil
    ) -> SDWebImageOperation? {
        guard let url, url.scheme == Self.scheme else {
            completedBlock?(nil, nil, NSError(domain: "Chip", code: 400), true)
            return nil
        }
        let id = (url.host ?? "").removingPercentEncoding ?? ""
        let size = URLComponents(url: url, resolvingAgainstBaseURL: false)?
            .queryItems?.first(where: { $0.name == "size" })?.value ?? "full"

        guard let asset = PHAsset.fetchAssets(withLocalIdentifiers: [id], options: nil).firstObject else {
            completedBlock?(nil, nil, NSError(domain: "Chip", code: 404), true)
            return nil
        }

        let scale = UIScreen.main.scale
        let target: CGSize
        let mode: PHImageContentMode
        let opts = PHImageRequestOptions()
        opts.isNetworkAccessAllowed = true // iCloud originals
        opts.resizeMode = .fast
        if size == "thumb" {
            target = CGSize(width: 300 * scale, height: 300 * scale)
            mode = .aspectFill
            opts.deliveryMode = .opportunistic
        } else {
            let screen = UIScreen.main.bounds.size
            target = CGSize(width: screen.width * scale, height: screen.height * scale)
            mode = .aspectFit
            opts.deliveryMode = .highQualityFormat
        }

        let token = Token()
        token.manager = manager
        token.requestID = manager.requestImage(for: asset, targetSize: target, contentMode: mode, options: opts) { image, info in
            let degraded = (info?[PHImageResultIsDegradedKey] as? Bool) ?? false
            if let error = info?[PHImageErrorKey] as? Error {
                completedBlock?(nil, nil, error, true)
            } else {
                // SDWebImage accepts progressive deliveries; `finished` is false for the degraded first pass.
                completedBlock?(image, nil, nil, !degraded)
            }
        }
        return token
    }

    func shouldBlockFailedURL(with url: URL, error: Error) -> Bool { false }
}
