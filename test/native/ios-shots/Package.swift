// swift-tools-version:5.9
import PackageDescription
let package = Package(
  name: "PickerThemeShots",
  platforms: [.iOS(.v17)],
  products: [.library(name: "Themes", targets: ["Themes"])],
  targets: [
    .target(name: "Themes", path: "Sources/Themes"),
    .testTarget(name: "ShotsTests", dependencies: ["Themes"], path: "Tests/ShotsTests"),
  ]
)
