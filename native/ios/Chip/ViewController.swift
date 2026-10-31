import UIKit

final class ViewController: UIViewController {
    private var lynxView: LynxView?

    // Follows the system theme; `.default` picks dark or light icons to match.
    override var preferredStatusBarStyle: UIStatusBarStyle { .default }

    private var isDark: Bool { traitCollection.userInterfaceStyle == .dark }

    /// Tells JS the system theme (`lynx.__globalProps.theme`); `--bg` from src/theme/tokens.css.
    private func applySystemTheme() {
        view.backgroundColor = isDark ? .black : UIColor(red: 0xF4 / 255, green: 0xF3 / 255, blue: 0xEE / 255, alpha: 1)
        lynxView?.updateGlobalProps(with: ["theme": isDark ? "dark" : "light"])
    }

    override func traitCollectionDidChange(_ previous: UITraitCollection?) {
        super.traitCollectionDidChange(previous)
        if previous?.userInterfaceStyle != traitCollection.userInterfaceStyle { applySystemTheme() }
    }

    override func viewDidLoad() {
        super.viewDidLoad()

        let lynxView = LynxView { builder in
            builder.config = LynxEnv.sharedInstance().config
            builder.screenSize = UIScreen.main.bounds.size
            builder.fontScale = 1.0
        }
        lynxView.preferredLayoutWidth = view.bounds.width
        lynxView.preferredLayoutHeight = view.bounds.height
        lynxView.layoutWidthMode = .exact
        lynxView.layoutHeightMode = .exact
        lynxView.frame = view.bounds
        lynxView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(lynxView)
        self.lynxView = lynxView
        applySystemTheme()

        #if DEBUG
        // `bun run dev` prints this URL; the simulator can reach the Mac's localhost directly.
        lynxView.loadTemplate(fromURL: "http://localhost:3000/main.lynx.bundle?fullscreen=true", initData: nil)
        #else
        lynxView.loadTemplate(fromURL: "main.lynx.bundle", initData: nil)
        #endif
    }
}

/// Loads the bundle from the app resources, or from the rspeedy dev server for http(s) URLs.
final class ChipTemplateProvider: NSObject, LynxTemplateProvider {
    func loadTemplate(withUrl url: String, onComplete callback: @escaping LynxTemplateLoadBlock) {
        if url.hasPrefix("http://") || url.hasPrefix("https://"), let remote = URL(string: url) {
            URLSession.shared.dataTask(with: remote) { data, _, error in
                callback(data, error)
            }.resume()
            return
        }
        let name = (url as NSString).deletingPathExtension
        let ext = (url as NSString).pathExtension
        guard let path = Bundle.main.path(forResource: name, ofType: ext.isEmpty ? "bundle" : ext),
              let data = FileManager.default.contents(atPath: path)
        else {
            callback(nil, NSError(domain: "Chip", code: 404, userInfo: [NSLocalizedDescriptionKey: "bundle \(url) not found"]))
            return
        }
        callback(data, nil)
    }
}
