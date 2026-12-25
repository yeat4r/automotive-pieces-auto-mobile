# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v58.0.0/ before writing any code.

---

# This app

Read `BRIEF.md` before writing code. It holds the owner's rules — the binding
one being **only render data that exists**: no invented stock, delivery dates,
compatibility, tracking numbers or contact details. When a field is empty the
screen says less; it never fills the gap with something plausible.

The brand's colours are in `src/constants/palette.ts`, copied from the
website's `globals.css`, each with its value by day and by night. Change them
there, in one place, or the two front doors drift apart. A screen never writes
a colour of its own: it takes `C` from `useTheme()` and makes its styles with
`themed()` (ARCHITECTURE.md §41). Look at what you change in both.
