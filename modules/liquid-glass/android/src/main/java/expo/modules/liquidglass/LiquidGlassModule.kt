package expo.modules.liquidglass

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class LiquidGlassModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("LiquidGlass")

    View(LiquidBackdropView::class) {
      Name("LiquidBackdropView")

      Prop("backdropName") { view: LiquidBackdropView, name: String ->
        view.setBackdropName(name)
      }
    }

    View(LiquidGlassView::class) {
      Name("LiquidGlassView")

      // Names of the backdrops seen through the glass, the furthest first.
      Prop("behind") { view: LiquidGlassView, names: List<String> ->
        view.behind = names
      }

      // Lengths are in dp, colours in ARGB.
      Prop("radius") { view: LiquidGlassView, value: Float ->
        view.look.radius = view.dp(value)
      }

      Prop("blur") { view: LiquidGlassView, value: Float ->
        view.look.blur = view.dp(value)
      }

      Prop("saturation") { view: LiquidGlassView, value: Float ->
        view.look.saturation = value
      }

      Prop("refractionHeight") { view: LiquidGlassView, value: Float ->
        view.look.refractionHeight = view.dp(value)
      }

      Prop("refractionAmount") { view: LiquidGlassView, value: Float ->
        view.look.refractionAmount = view.dp(value)
      }

      Prop("dispersion") { view: LiquidGlassView, value: Boolean ->
        view.look.dispersion = value
      }

      Prop("innerShadow") { view: LiquidGlassView, value: Float ->
        view.look.innerShadow = view.dp(value)
      }

      Prop("tint") { view: LiquidGlassView, value: Int ->
        view.look.tint = value
      }

      Prop("base") { view: LiquidGlassView, value: Int ->
        view.look.base = value
      }

      Prop("swell") { view: LiquidGlassView, value: Float ->
        view.swell = value
      }

      OnViewDidUpdateProps { view: LiquidGlassView ->
        view.refresh()
      }
    }
  }
}
