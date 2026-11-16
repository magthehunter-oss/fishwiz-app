# FishWiz 🎣

AI-assisted fly-fishing companion for iOS. FishWiz combines live stream conditions, regional regulations, hatch charts and fly recommendations with an AI-generated fishing report, tuned to the angler's skill level.

## Features
- **Streams** — live USGS gauge data (flow, temperature) for nearby water
- **Flies** — hatch chart and fly selection by season and conditions
- **AI fishing report** — natural-language report generated from conditions, location and skill level
- **Regulations & seasons** — local rules surfaced in context
- **Accounts & subscriptions** — Sign in with Apple / email auth, RevenueCat paywall, in-app account deletion
- **Onboarding & skill levels** — recommendations adapt from beginner to expert

## Tech stack
| Layer | Choice |
|---|---|
| App | React Native, Expo (expo-router), TypeScript |
| Backend | Supabase (auth, Postgres, row-level security) |
| Payments | RevenueCat (`react-native-purchases`) |
| Data | USGS water services API |
| AI | Claude API for report generation |
| Build/Release | EAS Build, App Store Connect |

## Project layout
```
app/          screens (streams, flies, report, paywall, settings, onboarding)
lib/          auth, purchases, USGS client, hatch chart, regulations, AI client
supabase/     SQL fixes and RLS policies
```

## Running locally
```bash
npm install
cp .env.example .env     # add your own keys
npx expo start
```
Configure your own Supabase project and RevenueCat key in `app.json` → `expo.extra`, and your own Apple identifiers in `eas.json`.

## Notes
- Client-side keys in `app.json` are public-by-design values (Supabase anon key, RevenueCat public SDK key); data access is enforced by row-level security.
- Status: submitted to the App Store (iOS).
