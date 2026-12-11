// Uses every name the generated Theme.kt promises in DESIGN.md, so a rename or a wrong type fails the build.
package design

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle

@Composable
fun PickerThemeCheck() {
    MaterialTheme(colorScheme = lightColorScheme(primary = LightColors.brand, onPrimary = LightColors.onBrand, secondary = LightColors.brand2, onSecondary = LightColors.onBrand2, background = LightColors.surface, onBackground = LightColors.text, error = LightColors.danger)) {
        Column(Modifier.background(LightColors.surface).padding(Space.s4)) {
            Text("Title", style = TextStyle(fontSize = TextSize.heading, fontWeight = HeadingWeight, color = LightColors.text))
            Text("Body", fontSize = TextSize.body, color = LightColors.textMuted)
            Button(onClick = {}, modifier = Modifier.heightIn(min = ControlHeight), shape = RoundedCornerShape(Radius.button)) { Text("Go", fontSize = TextSize.lead) }
            Text("Tag", fontSize = TextSize.small, modifier = Modifier.background(LightColors.brand2, RoundedCornerShape(Radius.tag)).padding(Space.s1))
            Box(Modifier.shadow(Shadow.mdBlur, RoundedCornerShape(Radius.card), ambientColor = Color.Black.copy(alpha = Shadow.mdAlpha)).padding(top = Shadow.mdY + Shadow.smY + Shadow.smBlur).background(LightColors.surfaceShade).border(IconStroke, LightColors.border, RoundedCornerShape(Radius.input)).size(IconSize))
            Box(Modifier.size(Radius.small + Radius.medium + Radius.large + Radius.dialog + Radius.avatar).background(LightColors.surfaceRaised))
            Text("s", fontSize = TextSize.title, color = LightColors.success)
            Text("w", fontSize = TextSize.display, color = LightColors.warning)
            Text("i", color = LightColors.info)
        }
    }
}
