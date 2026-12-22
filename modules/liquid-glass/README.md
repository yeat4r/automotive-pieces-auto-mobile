# liquid-glass

Liquid glass for Android 13 and later, drawn by the phone's graphics chip:
what is behind the glass is blurred, bent at its edge and lit along its rim.

The glass is [Kyant0/AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass)
("Backdrop"): its shaders (`Shaders.kt`), and the order and values of its
effects as in its `LiquidBottomTabs` (`GlassRenderer.kt`). Copyright 2025
Kyant, Apache License 2.0 — see `LICENSE-Backdrop`. Changed here: Backdrop is
for Jetpack Compose and can only bend what Compose draws; this app is drawn by
React Native. So the effects run on plain Android views and `RenderNode`s, and
the app carries no Compose for them.

Two views, used through `src/components/liquid.tsx`:

- `LiquidBackdropView` draws its children as usual and keeps the recording,
  under a name.
- `LiquidGlassView` draws the named recordings under itself, through the
  glass. It must not be inside a backdrop it names (it is skipped if so).

Native code: a change here needs a new build of the app.
