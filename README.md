# Automotive Pièces Auto — mobile

The phone app for [automotive-pieces-auto.vercel.app](https://automotive-pieces-auto.vercel.app),
a car-parts shop in Tunisia. Expo / React Native, TypeScript, expo-router.

**Read [`BRIEF.md`](./BRIEF.md) first.** It carries the brand tokens, the
domain rules the screens have to respect, the API the website still has to
expose, and — importantly — what data the shop does *not* have yet, so the app
does not invent it.

Then [`ARCHITECTURE.md`](./ARCHITECTURE.md), which says how this repository is
put together, what was decided and why, and what is not built.

## Run it

```bash
npm install
npm start               # Expo Go: scan the QR code with the iPhone's camera
npm run start:dev       # the Android development build (expo-dev-client)
npx expo start --web    # or in a browser
```

Node 22.13, 24.3 or later. If the iPhone says *Project is incompatible with
this version of Expo Go*, the store has moved Expo Go to the next SDK and this
app must follow (ARCHITECTURE §39).

### On an Android phone, as a real app: without a computer

```bash
npx eas-cli build --platform android --profile apk
```

Open the link EAS gives on the phone and install. Everything is inside: the
code, the widgets, the liquid glass. It reads **the live shop**, so an order
placed in it is a real order; nothing needs to run at home.

### On an Android phone, for development (push included)

A shell: its code comes from Metro and its shop from the website on the same
computer. With neither running it opens on nothing, and its widgets stay
empty, because a widget is drawn by that same code.

```bash
npm install -g eas-cli && eas login
eas init                                   # once: writes the EAS project id
eas build --platform android --profile development
```

Open the link EAS gives on the phone to install the APK. Then, each time:
the website with `npm run dev:lan`, and `npx expo start` here; the app finds
both on the Wi-Fi. Start Metro with `npm run start:dev` for this build; `npm start` serves Expo
Go (the iPhone).

On Android 13 and later the tab bar is liquid glass (`modules/liquid-glass`).
It is native code: an APK made before it was added, and Expo Go, show the
frosted bar instead. Make a new one with the command above.

Push on Android needs Firebase: create a project, add an Android app with the
package `tn.automotivepiecesauto.app.dev`, put its `google-services.json` at
the root of this repository, and upload the service-account key with
`eas credentials` (Android → FCM V1). Rebuild after adding the file.

### On your own iPhone, with a free Apple ID (seven days at a time)

On a Mac with macOS 26.2 or later:

```bash
npm run iphone
```

It looks at what is needed — Xcode 26.4, CocoaPods, your Apple account in
Xcode, the phone — and explains the first thing that is missing, in French; run it again
after each. Then it builds and asks which phone. The iPhone is plugged in,
with *Developer Mode* on (Settings → Privacy & Security). The first time, iOS
wants the developer trusted before it opens the app (Settings → General → VPN
& Device Management).

No paid account: Apple then refuses push notifications, so this build leaves
them out; the widgets are in it. It reads the live shop. After a week it stops
opening: run the command again. The native folder it makes (`ios/`) is not
committed, and is made afresh each time.

### Widgets

Four of them, iPhone and Android: *Ma commande*, *Mon véhicule*,
*Raccourcis*, *Tableau de bord*. They are part of the installed app, so they need a new build
(`eas build`, or `npm run iphone`) and never appear in Expo Go; Compte →
Widgets shows them there all the same. The simulator has them too:
`npx expo run:ios`.

```bash
npm run widgets:check                 # the iPhone widgets, run in the engine iOS gives them
node scripts/make-widget-previews.mjs # the pictures in Android's widget gallery
```

**The app reads a website; it has no data of its own.** Start the website
first — see its `HANDOVER.md` for `db:migrate`, `db:seed` and `dev`. The app
finds it on its own in every normal case:

| Running on | Where it looks |
|---|---|
| Browser, iOS simulator | `http://localhost:3000` |
| Android emulator | `http://10.0.2.2:3000` |
| A real phone, Expo Go | `http://<the machine running Metro>:3000` |

The last row is the one that used to need configuring. Expo Go tells the app
which address it loaded the bundle from, which is by definition the
developer's machine, so the app derives the website's address from it. Start
the website with **`npm run dev:lan`** in the website repo so it accepts
connections from the LAN rather than loopback only, and that is the whole
setup.

To point a build somewhere else — a staging shop, a website on another port —
set `expo.extra.apiBaseUrl` in `app.json` to **a plain string holding a full
URL**:

```json
"extra": { "apiBaseUrl": "http://192.168.1.20:3000" }
```

When you do not want it, **leave the key out entirely**. `null` is not the
same as absent: Expo resolves it to an empty object and the app used to crash
on it. Anything unusable is now ignored with a console warning naming the key
and the value, and the app starts on the default.

**After editing `app.json`, clear Metro's cache** — `npx expo start --clear`
on its own has not been enough:

```bash
# macOS / Linux
rm -rf /tmp/metro-cache && npx expo start --clear
# Windows PowerShell
Remove-Item -Recurse -Force $env:TEMP\metro-cache; npx expo start --clear
```

## Where things are

```
src/app/          screens — expo-router, file-based, like the website's App Router
src/api/          the one place the app talks to the shop
src/components/   shared UI, and the picker every garage step is built from
src/constants/    palette.ts — the shop's colours, by day and by night;
                  theme.ts — its fonts, spacing, shadows and touch sizes
src/i18n/         fr / en / ar, and the RTL handling
src/illustrations/ the drawings: part families, the car, the logo
src/store/        the customer's cars, on this phone
e2e/              checks that drive the real app in a browser
tests/iphone/     the same app opened as an iPhone opens it, without an iPhone
```

`ARCHITECTURE.md` explains the shape and the reasoning behind each of these.

## Checking a change

```bash
npx tsc --noEmit              # types
npx expo start --web          # leave running in one terminal, with the website on :3000
npm run e2e                   # layout + journeys; or e2e:layout / e2e:journeys alone
npm run e2e:staff             # the shop's own screens (/gestion), signed in as the seed admin
npm run e2e:theme             # day and night: every word and icon readable, in every sheet
npm run e2e:shopping          # jobs, search, a part's page, comparing, photos, the basket
npm run e2e:text              # every shopper screen with the phone's text made larger
npm run e2e:measure           # what a customer waits for and sees: numbers, no verdict

npm ci --prefix tests/iphone  # once: its tools are a package of their own
npm run test:iphone           # every page on an iPhone, iOS 26 and iOS 18; needs nothing running
```

The browser never runs the lines that are iOS's alone; `test:iphone` does
(ARCHITECTURE §43). GitHub runs it on every push.

Any suite runs at night with `THEME=dark` in front of it.

`npm run e2e` opens the app in Chromium and measures it: layout at nine
widths on the home screen and at three on every buying screen, Arabic
mirroring — then walks the eight shopper journeys from
the redesign brief, including placing and tracking a real order, and attacks
the order API from outside. `e2e/README.md` says why each check is there.

**`e2e:journeys` places real orders.** It refuses to run unless the shop is on
localhost; `E2E_ALLOW_ORDERS=1` overrides that, deliberately.

**`e2e:staff` signs in as staff and changes things** — moves a test order it
placed itself, counts stock, adds and removes a photo, swaps a family picture,
edits a setting — and puts each back. It only ever runs against localhost.
`STAFF_EMAIL` / `STAFF_PASSWORD` default to the website seed's admin.

## The staff area

"Espace boutique", the last row of Mon compte, opens `/gestion`: the shop's
orders, stock, photos, family pictures and details, for the website's admin
accounts only. How it signs in and why it does not use the website's cookie:
ARCHITECTURE.md §13.

## The other repo

The website, the database and the admin live in
`Youssef4doll/automotive-pieces-auto`. The app reads the same catalogue and
the same stock through a JSON API that repo exposes; it never gets its own
copy of the data.

The app's endpoints are listed in `ARCHITECTURE.md` §4: vehicles (and the
make from a VIN), the catalogue, search, a product, the public settings, a
basket quote, orders with a device token, and order recovery. What is left —
sign-in and the account endpoints — is in §12, in the order it should land.
