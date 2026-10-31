import SDWebImage
import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        // 1. Lynx engine
        let env = LynxEnv.sharedInstance()
        let config = LynxConfig(provider: ChipTemplateProvider())
        // Names must match `src/typing.d.ts`.
        config.register(ChipPhotosModule.self)
        config.register(ChipStorageModule.self)
        config.register(ChipAppModule.self)
        env.config = config

        // 2. Let <image src="chip-photo://..."> resolve through PHImageManager.
        SDImageLoadersManager.shared.addLoader(ChipPhotoLoader.shared)
        SDWebImageManager.defaultImageLoader = SDImageLoadersManager.shared

        // 3. Window
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.backgroundColor = UIColor(red: 5 / 255, green: 6 / 255, blue: 5 / 255, alpha: 1)
        window.rootViewController = ViewController()
        window.makeKeyAndVisible()
        self.window = window
        return true
    }
}
