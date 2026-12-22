package expo.modules.liquidglass

import android.annotation.SuppressLint
import android.annotation.TargetApi
import android.content.Context
import android.graphics.Canvas
import android.graphics.RenderNode
import android.os.Build
import android.view.View
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import java.lang.ref.WeakReference

/** Refraction is a RuntimeShader, which Android has had since version 13. */
internal val GLASS_SUPPORTED = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU

/**
 * Content a glass can be laid over. It draws its children as any view does,
 * and keeps what it drew: the recording holds the children by reference, so
 * a list that scrolls inside it scrolls under the glass without being drawn
 * by the app a second time.
 */
@SuppressLint("ViewConstructor")
class LiquidBackdropView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  /** Moves on with every change under this view; a glass redraws when it does. */
  internal var version = 0
    private set

  private val recording: Recording? = if (GLASS_SUPPORTED) Recording() else null
  private var backdropName: String? = null

  init {
    // As React Native's own views: a child may draw past its edge.
    clipChildren = false
    clipToPadding = false
  }

  internal fun setBackdropName(name: String) {
    if (name == backdropName) return
    unregister()
    backdropName = name
    if (isAttachedToWindow) register()
  }

  /** Draws this view's last recording, in its own coordinates. */
  internal fun replay(canvas: Canvas) {
    recording?.replay(canvas)
  }

  override fun dispatchDraw(canvas: Canvas) {
    val recording = recording
    if (recording == null || !canvas.isHardwareAccelerated || width == 0 || height == 0) {
      super.dispatchDraw(canvas)
      return
    }
    recording.record(width, height) { super.dispatchDraw(it) }
    recording.replay(canvas)
    version++
  }

  // Called for any view below, however deep, that has something new to show:
  // a new picture, a scroll, a move.
  override fun onDescendantInvalidated(child: View, target: View) {
    version++
    super.onDescendantInvalidated(child, target)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    register()
  }

  override fun onDetachedFromWindow() {
    unregister()
    recording?.discard()
    super.onDetachedFromWindow()
  }

  private fun register() {
    val name = backdropName ?: return
    named[name] = WeakReference(this)
    version++
  }

  private fun unregister() {
    val name = backdropName ?: return
    if (named[name]?.get() === this) named.remove(name)
  }

  // React Native places the children itself, as in its own views.
  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    setMeasuredDimension(MeasureSpec.getSize(widthMeasureSpec), MeasureSpec.getSize(heightMeasureSpec))
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) = Unit

  @SuppressLint("MissingSuperCall")
  override fun requestLayout() = Unit

  @TargetApi(Build.VERSION_CODES.TIRAMISU)
  private class Recording {
    private val node = RenderNode("LiquidBackdrop").apply { clipToBounds = false }

    fun record(width: Int, height: Int, draw: (Canvas) -> Unit) {
      node.setPosition(0, 0, width, height)
      val canvas = node.beginRecording()
      try {
        draw(canvas)
      } finally {
        node.endRecording()
      }
    }

    fun replay(canvas: Canvas) {
      if (node.hasDisplayList()) canvas.drawRenderNode(node)
    }

    fun discard() = node.discardDisplayList()
  }

  internal companion object {
    /** The backdrops on screen. Read and written on the main thread only, where views live. */
    private val named = HashMap<String, WeakReference<LiquidBackdropView>>()

    fun find(name: String): LiquidBackdropView? = named[name]?.get()
  }
}
