package expo.modules.liquidglass

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Matrix
import android.view.View
import android.view.ViewParent
import android.view.ViewTreeObserver
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

/** What the glass is like. Lengths in pixels. */
internal class GlassLook {
  var radius = 0f
  var blur = 0f
  var saturation = 1f
  var refractionHeight = 0f
  var refractionAmount = 0f
  var dispersion = false
  var innerShadow = 0f
  var tint = 0

  /** Under the backdrops, where they are empty. */
  var base = 0
}

/** One backdrop and where it lies, in the glass's own coordinates. */
internal class Behind(val view: LiquidBackdropView) {
  val matrix = Matrix()
  var version = 0
}

/**
 * A pane of liquid glass over one or more [LiquidBackdropView]s.
 *
 * Android does not tell a view that something under it changed. So before
 * each frame the glass looks: if a backdrop has drawn something new, or if
 * either of them has moved, it draws itself again, in that same frame. When
 * nothing moves it asks for nothing.
 */
@SuppressLint("ViewConstructor")
class LiquidGlassView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  internal val look = GlassLook()
  internal var behind: List<String> = emptyList()

  /**
   * 0: always glass. Otherwise the glass is flat and invisible at its natural
   * size and bends as it is scaled up, fully at 1 + swell: a lens that comes
   * out of the bar and goes back into it, in step with the animation that
   * scales it.
   */
  internal var swell = 0f

  private val renderer: GlassRenderer? = if (GLASS_SUPPORTED) GlassRenderer(resources.displayMetrics.density) else null
  private var seen: List<Behind> = emptyList()
  private var bend = 0f
  private var observer: ViewTreeObserver? = null
  private val toScreen = Matrix()
  private val fromScreen = Matrix()
  private val placed = Matrix()
  private val values = FloatArray(9)

  private val beforeFrame = ViewTreeObserver.OnPreDrawListener {
    if (update()) invalidate()
    true
  }

  init {
    setWillNotDraw(false)
  }

  internal fun dp(value: Float) = value * resources.displayMetrics.density

  internal fun refresh() {
    update()
    invalidate()
  }

  /** Brings [seen] and [bend] up to date; true if the glass would now look different. */
  private fun update(): Boolean {
    if (renderer == null || !isAttachedToWindow || width == 0 || height == 0) return false
    toScreen.reset()
    transformMatrixToGlobal(toScreen)
    if (!toScreen.invert(fromScreen)) return false

    val was = bend
    bend = if (swell > 0f) {
      toScreen.getValues(values)
      ((values[Matrix.MSCALE_X] - 1f) / swell).coerceIn(0f, 1f)
    } else {
      1f
    }
    var changed = bend != was
    // Flat glass shows nothing: what happens under it is none of its business.
    if (bend == 0f) return changed

    val views = behind.mapNotNull { LiquidBackdropView.find(it) }.filterNot { it.contains(this) }
    if (views != seen.map { it.view }) {
      seen = views.map { Behind(it) }
      changed = true
    }
    for (one in seen) {
      placed.reset()
      one.view.transformMatrixToGlobal(placed)
      placed.postConcat(fromScreen)
      if (one.matrix != placed) {
        one.matrix.set(placed)
        changed = true
      }
      if (one.version != one.view.version) {
        one.version = one.view.version
        changed = true
      }
    }
    return changed
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    renderer?.draw(canvas, width, height, look, bend, seen)
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    refresh()
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (renderer == null) return
    observer = viewTreeObserver.also { it.addOnPreDrawListener(beforeFrame) }
  }

  override fun onDetachedFromWindow() {
    observer?.takeIf { it.isAlive }?.removeOnPreDrawListener(beforeFrame)
    viewTreeObserver.takeIf { it !== observer && it.isAlive }?.removeOnPreDrawListener(beforeFrame)
    observer = null
    seen = emptyList()
    renderer?.discard()
    super.onDetachedFromWindow()
  }

  /** A glass inside its own backdrop would be drawing itself, without end. */
  private fun View.contains(other: View): Boolean {
    var parent: ViewParent? = other.parent
    while (parent != null) {
      if (parent === this) return true
      parent = parent.parent
    }
    return false
  }
}
