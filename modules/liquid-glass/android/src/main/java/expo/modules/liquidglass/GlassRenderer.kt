/*
 * The effects, their order and their values follow Backdrop's
 * DrawBackdropModifier, Lens, Blur, ColorFilter, HighlightModifier and
 * InnerShadowModifier (https://github.com/Kyant0/AndroidLiquidGlass).
 * Copyright 2025 Kyant, Apache License 2.0; see LICENSE-Backdrop.
 * Changed: written for android.graphics instead of Jetpack Compose.
 */
package expo.modules.liquidglass

import android.annotation.TargetApi
import android.graphics.BlendMode
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.os.Build
import kotlin.math.PI
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

private const val RIM_DP = 0.5f
private const val RIM_ALPHA = 0.5f
private const val RIM_ANGLE = (45 * PI / 180).toFloat()
private const val INNER_SHADOW = 0x26000000

@TargetApi(Build.VERSION_CODES.TIRAMISU)
internal class GlassRenderer(private val density: Float) {
  private val backdrop = RenderNode("LiquidGlass")
  private val shade = RenderNode("LiquidGlassShade").apply { setUseCompositingLayer(true, null) }

  private val plain by lazy { RuntimeShader(REFRACTION) }
  private val split by lazy { RuntimeShader(REFRACTION_WITH_DISPERSION) }
  private val rim by lazy { RuntimeShader(RIM) }

  private val outline = Path()
  private val radii = FloatArray(4)

  private val rimPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    blendMode = BlendMode.PLUS
  }
  private val shadePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = INNER_SHADOW }
  private val holePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { blendMode = BlendMode.CLEAR }

  /** [bend] from 0, no glass at all, to 1. */
  fun draw(canvas: Canvas, width: Int, height: Int, look: GlassLook, bend: Float, behind: List<Behind>) {
    if (width == 0 || height == 0 || bend <= 0f) return
    val w = width.toFloat()
    val h = height.toFloat()
    val radius = min(look.radius, min(w, h) / 2f)
    radii.fill(radius)
    outline.rewind()
    outline.addRoundRect(0f, 0f, w, h, radius, radius, Path.Direction.CW)

    canvas.save()
    canvas.clipPath(outline)
    // Drawn into a picture (a screenshot taken in software) there is no
    // effect to be had: the tint alone, over the base.
    if (canvas.isHardwareAccelerated) {
      record(width, height, look, bend, behind)
      canvas.drawRenderNode(backdrop)
    } else {
      canvas.drawColor(look.base)
    }
    canvas.drawColor(faded(look.tint, bend))
    if (canvas.isHardwareAccelerated) {
      drawShade(canvas, width, height, radius, look.innerShadow * bend, bend)
      drawRim(canvas, w, h, radius, bend)
    }
    canvas.restore()
  }

  fun discard() {
    backdrop.discardDisplayList()
    shade.discardDisplayList()
  }

  /** What is behind, blurred and bent. Wider than the glass by [pad], so that the blur has something to draw from at the edge. */
  private fun record(width: Int, height: Int, look: GlassLook, bend: Float, behind: List<Behind>) {
    val refractionHeight = look.refractionHeight * bend
    val refractionAmount = look.refractionAmount * bend
    val pad = ceil(max(0f, look.blur - refractionHeight)).toInt()

    backdrop.setPosition(-pad, -pad, width + pad, height + pad)
    val canvas = backdrop.beginRecording()
    try {
      canvas.drawColor(look.base)
      canvas.translate(pad.toFloat(), pad.toFloat())
      for (one in behind) {
        canvas.save()
        canvas.concat(one.matrix)
        one.view.replay(canvas)
        canvas.restore()
      }
    } finally {
      backdrop.endRecording()
    }

    var effect: RenderEffect? = null
    if (look.saturation != 1f) {
      effect = RenderEffect.createColorFilterEffect(ColorMatrixColorFilter(saturated(look.saturation)))
    }
    if (look.blur > 0f) {
      effect = if (effect == null) {
        RenderEffect.createBlurEffect(look.blur, look.blur, Shader.TileMode.CLAMP)
      } else {
        RenderEffect.createBlurEffect(look.blur, look.blur, effect, Shader.TileMode.CLAMP)
      }
    }
    if (refractionHeight > 0f && refractionAmount > 0f) {
      val shader = if (look.dispersion) split else plain
      shader.setFloatUniform("size", width.toFloat(), height.toFloat())
      shader.setFloatUniform("offset", -pad.toFloat(), -pad.toFloat())
      shader.setFloatUniform("cornerRadii", radii)
      shader.setFloatUniform("refractionHeight", refractionHeight)
      shader.setFloatUniform("refractionAmount", -refractionAmount)
      shader.setFloatUniform("depthEffect", 0f)
      if (look.dispersion) shader.setFloatUniform("chromaticAberration", 1f)
      val lens = RenderEffect.createRuntimeShaderEffect(shader, "content")
      effect = if (effect == null) lens else RenderEffect.createChainEffect(lens, effect)
    }
    backdrop.setRenderEffect(effect)
  }

  /** The shade a thick edge throws into the glass, from above. */
  private fun drawShade(canvas: Canvas, width: Int, height: Int, corner: Float, radius: Float, alpha: Float) {
    if (radius <= 0f) return
    val w = width.toFloat()
    val h = height.toFloat()
    shade.setPosition(0, 0, width, height)
    val into = shade.beginRecording()
    try {
      into.drawRoundRect(0f, 0f, w, h, corner, corner, shadePaint)
      into.translate(0f, radius)
      into.drawRoundRect(0f, 0f, w, h, corner, corner, holePaint)
    } finally {
      shade.endRecording()
    }
    shade.setRenderEffect(RenderEffect.createBlurEffect(radius, radius, Shader.TileMode.DECAL))
    shade.alpha = alpha
    canvas.drawRenderNode(shade)
  }

  /** Light caught along the rim, strongest at the two corners the light runs through. */
  private fun drawRim(canvas: Canvas, w: Float, h: Float, corner: Float, alpha: Float) {
    rim.setFloatUniform("size", w, h)
    rim.setFloatUniform("cornerRadii", radii)
    rim.setColorUniform("color", Color.WHITE)
    rim.setFloatUniform("angle", RIM_ANGLE)
    rim.setFloatUniform("falloff", 1f)
    rimPaint.shader = rim
    rimPaint.alpha = (255 * RIM_ALPHA * alpha).roundToInt()
    // Half of the stroke is outside the glass, and clipped.
    rimPaint.strokeWidth = ceil(RIM_DP * density) * 2f
    if (rimPaint.maskFilter == null) rimPaint.maskFilter = BlurMaskFilter(RIM_DP * density / 2f, BlurMaskFilter.Blur.NORMAL)
    canvas.drawRoundRect(0f, 0f, w, h, corner, corner, rimPaint)
  }

  private fun faded(color: Int, alpha: Float) =
    Color.argb((Color.alpha(color) * alpha).roundToInt(), Color.red(color), Color.green(color), Color.blue(color))

  private fun saturated(s: Float): ColorMatrix {
    val r = 0.213f * (1f - s)
    val g = 0.715f * (1f - s)
    val b = 0.072f * (1f - s)
    return ColorMatrix(
      floatArrayOf(
        r + s, g, b, 0f, 0f,
        r, g + s, b, 0f, 0f,
        r, g, b + s, 0f, 0f,
        0f, 0f, 0f, 1f, 0f
      )
    )
  }
}
