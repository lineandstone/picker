// One sample screen built only from the generated Theme.swift (Theme.swift is copied in by CI per case).
import SwiftUI

struct StatusTag: View {
  let text: String; let color: Color
  var body: some View {
    SwiftUI.Text(text).font(Theme.Text.small).foregroundStyle(color)
      .padding(.horizontal, Theme.Space.s2).padding(.vertical, Theme.Space.s1)
      .background(color.opacity(0.12), in: RoundedRectangle(cornerRadius: min(Theme.Radius.tag, 12)))
  }
}

public struct SampleScreen: View {
  public init() {}
  let rows: [(String, String, String, Color)] = [
    ("Northfield Co.", "INV-2040 · $860", "Due in 3 days", Theme.Colors.warning),
    ("Bright & Bold", "INV-2039 · $1,120", "Sent", Theme.Colors.info),
    ("Harbor Labs", "INV-2038 · $3,900", "Overdue", Theme.Colors.danger),
  ]
  public var body: some View {
    VStack(alignment: .leading, spacing: Theme.Space.s4) {
      HStack {
        SwiftUI.Text("Edit").font(Theme.Text.body).foregroundStyle(Theme.Colors.brand)
        Spacer()
        SwiftUI.Text("Pro").font(Theme.Text.small).foregroundStyle(Theme.Colors.onBrand2)
          .padding(.horizontal, Theme.Space.s2).padding(.vertical, Theme.Space.s1)
          .background(Theme.Colors.brand2, in: RoundedRectangle(cornerRadius: min(Theme.Radius.tag, 12)))
      }
      SwiftUI.Text("Overview").font(Theme.Text.title).foregroundStyle(Theme.Colors.text)
      HStack(spacing: Theme.Space.s2) {
        Image(systemName: "magnifyingglass").font(.system(size: Theme.iconSize))
        SwiftUI.Text("Search").font(Theme.Text.body)
        Spacer()
      }
      .foregroundStyle(Theme.Colors.textMuted)
      .padding(.horizontal, Theme.Space.s3).frame(height: Theme.controlHeight)
      .background(Theme.Colors.surfaceShade, in: RoundedRectangle(cornerRadius: min(Theme.Radius.input, Theme.controlHeight / 2)))
      .overlay(RoundedRectangle(cornerRadius: min(Theme.Radius.input, Theme.controlHeight / 2)).stroke(Theme.Colors.border))
      VStack(alignment: .leading, spacing: Theme.Space.s1) {
        SwiftUI.Text("Revenue · March").font(Theme.Text.lead).foregroundStyle(Theme.Colors.text)
        HStack {
          SwiftUI.Text("$84.2k").font(Theme.Text.heading).foregroundStyle(Theme.Colors.text)
          Spacer()
          StatusTag(text: "+12%", color: Theme.Colors.success)
        }
      }
      .padding(Theme.Space.s4).frame(maxWidth: .infinity, alignment: .leading)
      .background(Theme.Colors.surfaceShade, in: RoundedRectangle(cornerRadius: Theme.Radius.card))
      .shadow(color: Theme.Shadow.sm.color, radius: Theme.Shadow.sm.radius, y: Theme.Shadow.sm.y)
      VStack(spacing: 0) {
        ForEach(rows.indices, id: \.self) { i in
          HStack(spacing: Theme.Space.s3) {
            Image(systemName: "doc.text").font(.system(size: Theme.iconSize)).foregroundStyle(Theme.Colors.brand)
            VStack(alignment: .leading, spacing: 2) {
              SwiftUI.Text(rows[i].0).font(Theme.Text.body).fontWeight(.semibold).foregroundStyle(Theme.Colors.text)
              SwiftUI.Text(rows[i].1).font(Theme.Text.small).foregroundStyle(Theme.Colors.textMuted)
            }
            Spacer()
            StatusTag(text: rows[i].2, color: rows[i].3)
          }
          .padding(.vertical, Theme.Space.s3)
          if i < rows.count - 1 { Rectangle().fill(Theme.Colors.border).frame(height: 1) }
        }
      }
      .padding(.horizontal, Theme.Space.s4)
      .background(Theme.Colors.surfaceShade, in: RoundedRectangle(cornerRadius: Theme.Radius.card))
      .shadow(color: Theme.Shadow.sm.color, radius: Theme.Shadow.sm.radius, y: Theme.Shadow.sm.y)
      Spacer()
      SwiftUI.Text("New invoice").font(Theme.Text.lead).foregroundStyle(Theme.Colors.onBrand)
        .frame(maxWidth: .infinity, minHeight: Theme.controlHeight)
        .background(Theme.Colors.brand, in: RoundedRectangle(cornerRadius: min(Theme.Radius.button, Theme.controlHeight / 2)))
    }
    .padding(Theme.Space.s5)
    .padding(.top, 40)
    .frame(width: 390, height: 844, alignment: .top)
    .background(Theme.Colors.surface)
  }
}
