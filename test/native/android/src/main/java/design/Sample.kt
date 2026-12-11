// One sample screen built only from the generated Theme.kt (copied in by CI per case), the same layout as the iOS one.
package design

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

data class P(val brand: Color, val onBrand: Color, val brand2: Color, val onBrand2: Color, val text: Color, val textMuted: Color, val surface: Color, val surfaceShade: Color, val border: Color, val success: Color, val warning: Color, val danger: Color, val info: Color)

private fun cap(r: Dp, h: Dp) = if (r > h / 2) h / 2 else r

@Composable
fun StatusTag(text: String, color: Color) {
    Text(text, fontSize = TextSize.small, color = color, modifier = Modifier.background(color.copy(alpha = 0.12f), RoundedCornerShape(cap(Radius.tag, 12.dp))).padding(horizontal = Space.s2, vertical = Space.s1))
}

@Composable
fun SampleScreen(dark: Boolean) {
    val c = palette(dark)
    val rows = listOf(Triple("Northfield Co.", "INV-2040 · \$860", "Due in 3 days" to c.warning), Triple("Bright & Bold", "INV-2039 · \$1,120", "Sent" to c.info), Triple("Harbor Labs", "INV-2038 · \$3,900", "Overdue" to c.danger))
    Column(Modifier.fillMaxSize().background(c.surface).systemBarsPadding().padding(Space.s5), verticalArrangement = Arrangement.spacedBy(Space.s4)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text("Edit", fontSize = TextSize.body, color = c.brand)
            Spacer(Modifier.weight(1f))
            Text("Pro", fontSize = TextSize.small, color = c.onBrand2, modifier = Modifier.background(c.brand2, RoundedCornerShape(cap(Radius.tag, 12.dp))).padding(horizontal = Space.s2, vertical = Space.s1))
        }
        Text("Overview", fontSize = TextSize.title, fontWeight = HeadingWeight, color = c.text)
        Row(Modifier.fillMaxWidth().height(ControlHeight).background(c.surfaceShade, RoundedCornerShape(cap(Radius.input, ControlHeight))).border(1.dp, c.border, RoundedCornerShape(cap(Radius.input, ControlHeight))).padding(horizontal = Space.s3), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Filled.Search, null, tint = c.textMuted, modifier = Modifier.size(IconSize))
            Spacer(Modifier.width(Space.s2))
            Text("Search", fontSize = TextSize.body, color = c.textMuted)
        }
        Column(Modifier.fillMaxWidth().shadow(Shadow.smBlur, RoundedCornerShape(Radius.card)).background(c.surfaceShade, RoundedCornerShape(Radius.card)).padding(Space.s4)) {
            Text("Revenue · March", fontSize = TextSize.lead, color = c.text)
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text("\$84.2k", fontSize = TextSize.heading, fontWeight = HeadingWeight, color = c.text)
                Spacer(Modifier.weight(1f))
                StatusTag("+12%", c.success)
            }
        }
        Column(Modifier.fillMaxWidth().shadow(Shadow.smBlur, RoundedCornerShape(Radius.card)).background(c.surfaceShade, RoundedCornerShape(Radius.card)).padding(horizontal = Space.s4)) {
            rows.forEachIndexed { i, (name, meta, tag) ->
                Row(Modifier.fillMaxWidth().padding(vertical = Space.s3), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.Info, null, tint = c.brand, modifier = Modifier.size(IconSize))
                    Spacer(Modifier.width(Space.s3))
                    Column(Modifier.weight(1f)) {
                        Text(name, fontSize = TextSize.body, fontWeight = FontWeight.SemiBold, color = c.text)
                        Text(meta, fontSize = TextSize.small, color = c.textMuted)
                    }
                    StatusTag(tag.first, tag.second)
                }
                if (i < rows.size - 1) Box(Modifier.fillMaxWidth().height(1.dp).background(c.border))
            }
        }
        Spacer(Modifier.weight(1f))
        Box(Modifier.fillMaxWidth().heightIn(min = ControlHeight).background(c.brand, RoundedCornerShape(cap(Radius.button, ControlHeight))), contentAlignment = Alignment.Center) {
            Text("New invoice", fontSize = TextSize.lead, color = c.onBrand)
        }
    }
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { SampleScreen(isSystemInDarkTheme()) }
    }
}
