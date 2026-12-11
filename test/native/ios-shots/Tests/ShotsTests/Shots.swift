import XCTest
import SwiftUI
@testable import Themes

final class Shots: XCTestCase {
  @MainActor func testShot() throws {
    let env = ProcessInfo.processInfo.environment
    let dir = env["SHOT_DIR"] ?? NSTemporaryDirectory(), name = env["SHOT_NAME"] ?? "case"
    for (mode, scheme) in [("light", ColorScheme.light), ("dark", ColorScheme.dark)] {
      let r = ImageRenderer(content: SampleScreen().environment(\.colorScheme, scheme))
      r.scale = 2
      let data = try XCTUnwrap(r.uiImage?.pngData())
      try data.write(to: URL(fileURLWithPath: dir).appendingPathComponent("ios-\(name)-\(mode).png"))
    }
  }
}
