import Foundation

/// Host-app chores. iOS has no hardware back button, so `exit` is a no-op here;
/// the method exists to keep the `ChipApp` contract in `src/typing.d.ts` whole.
@objcMembers
public final class ChipAppModule: NSObject, LynxModule {
    public static var name: String { "ChipApp" }

    public static var methodLookup: [String: String] {
        ["exit": NSStringFromSelector(#selector(exit))]
    }

    public override init() { super.init() }
    public required init(param: Any) { super.init() }
    public required init(lynxContext: LynxContext) { super.init() }

    func exit() {}
}
