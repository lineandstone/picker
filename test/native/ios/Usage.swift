// Uses every name the generated Theme.swift promises in DESIGN.md, so a rename or a wrong API fails the build.
import SwiftUI

struct PickerThemeCheck: View {
  var body: some View {
    VStack(spacing: Theme.Space.s3) {
      SwiftUI.Text("Title").font(Theme.Text.heading).foregroundStyle(Theme.Colors.text)
      SwiftUI.Text("Body").font(Theme.Text.body).foregroundStyle(Theme.Colors.textMuted)
      Button("Go") {}
        .frame(minHeight: Theme.controlHeight)
        .padding(.horizontal, Theme.Space.s4)
        .background(Theme.Colors.brand, in: RoundedRectangle(cornerRadius: Theme.Radius.button))
        .foregroundStyle(Theme.Colors.onBrand)
      SwiftUI.Text("Tag").font(Theme.Text.small)
        .padding(Theme.Space.s1)
        .background(Theme.Colors.brand2, in: RoundedRectangle(cornerRadius: Theme.Radius.tag))
        .foregroundStyle(Theme.Colors.onBrand2)
      RoundedRectangle(cornerRadius: Theme.Radius.card)
        .fill(Theme.Colors.surfaceShade)
        .shadow(color: Theme.Shadow.md.color, radius: Theme.Shadow.md.radius, y: Theme.Shadow.md.y)
        .overlay(RoundedRectangle(cornerRadius: Theme.Radius.card).stroke(Theme.Colors.border, lineWidth: 1))
      Image(systemName: "star").font(.system(size: Theme.iconSize, weight: .regular))
        .foregroundStyle(Theme.Colors.danger, Theme.Colors.success)
      Capsule().stroke(Theme.Colors.info, lineWidth: Theme.iconStroke).frame(height: Theme.Radius.small + Theme.Radius.medium + Theme.Radius.large + Theme.Radius.input + Theme.Radius.dialog + Theme.Radius.avatar)
    }
    .padding(Theme.Space.s5)
    .background(Theme.Colors.surface)
    .shadow(color: Theme.Shadow.sm.color, radius: Theme.Shadow.sm.radius, y: Theme.Shadow.sm.y)
    .tint(Theme.Colors.warning)
    .background(Theme.Colors.surfaceRaised)
  }
}
