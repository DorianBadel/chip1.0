import Foundation

/// UserDefaults-backed key/value store for app state (staged trash, settings).
@objcMembers
public final class ChipStorageModule: NSObject, LynxModule {
    public static var name: String { "ChipStorage" }

    public static var methodLookup: [String: String] {
        [
            "getItem": NSStringFromSelector(#selector(getItem(_:callback:))),
            "setItem": NSStringFromSelector(#selector(setItem(_:value:))),
            "removeItem": NSStringFromSelector(#selector(removeItem(_:))),
        ]
    }

    private let defaults = UserDefaults.standard
    private func key(_ k: String) -> String { "chip." + k }

    public override init() { super.init() }
    public required init(param: Any) { super.init() }
    public required init(lynxContext: LynxContext) { super.init() }

    func getItem(_ k: String, callback: @escaping LynxCallbackBlock) {
        callback(defaults.string(forKey: key(k)))
    }

    func setItem(_ k: String, value: String) {
        defaults.set(value, forKey: key(k))
    }

    func removeItem(_ k: String) {
        defaults.removeObject(forKey: key(k))
    }
}
