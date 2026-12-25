# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v58.0.0/ before writing any code.

---

# This app

Read `BRIEF.md` before writing code. It holds the owner's rules — the binding
one being **only render data that exists**: no invented stock, delivery dates,
compatibility, tracking numbers or contact details. When a field is empty the
screen says less; it never fills the gap with something plausible.

Every colour is in `src/constants/palette.ts`, with its value by day and by
night: the brand's ramp, copied from the website's `globals.css`, and the
app's own neutral greys (ARCHITECTURE.md §42). A screen never writes a colour
of its own: it takes `C` from `useTheme()` and makes its styles with
`themed()` (§41). A card has no line round it, and the night is `#000000`.
Look at what you change in both.

Everything that moves uses `src/lib/motion.ts`. Do not write a duration, a
curve or a spring in a screen.
