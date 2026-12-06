# Header clean-up, Profile and Settings for every role  (REQ H2–H5, PR1, ST1, NV1, BD1) · status: built

Owner 2026-12-06: "on header remove speaker icon, make notification a little bit small, sync move … proper name in
settings page profile, proper navigation, properly define the profile and settings pages for all users".
Decisions (owner): spoken help removed (button + super-admin switch hidden); language only in Settings; sync hidden
unless work is waiting; volunteer tab "Profile"; volunteer badges deleted (not a needed feature).
Builds on spec candidate-first (volunteer header = team candidate) and profile-photo (own photo, header tap H1).

## Requirements

### H2 No spoken-help button
- The 🔊 button is gone from the header; the super-admin "voice" switch is no longer listed.

### H3 Smaller bell
- Bell button 40 × 40 (was 48), icon 20 (was 24); unread badge unchanged.

### H4 Language in Settings
- No language pill in the phone header. Language row in Settings (admin and volunteer). Sign-in screens keep their own choice;
  the website's left menu keeps its language switch (desktop navigation).

### H5 Sync only when needed
- Header shows nothing when everything is sent (no cloud icon). Amber "N to send" / "Offline" or red "needs attention"
  pill only when work is waiting; tapping opens the sync sheet. Full sync details in Settings.

### PR1 Profile = who I am (admin `/admin/profile`, volunteer tab "Profile" `/me`)
- Large round own photo (P1/P2 of profile-photo), own name biggest, "Role · party", "AC no · name".
- Details: mobile, email, role, team (party), assembly, my booths (volunteer).
- "Settings ›" row; Sign out (asks first); Delete account.
- Never the party / candidate as the big text.

### ST1 Settings = how the app works for me
- Top: small row with own photo + own name → Profile.
- Admin: Team set-up (Zones, Overview when several assemblies, Home banner, Team QR), Language, Notifications prompt, Sync, Switch role.
- Volunteer (`/settings`): Language, Notifications prompt, Sync (mode, status, send now, problems), Polling day, Switch role.
- Footer: version. No sign out / delete account here (they are on Profile).

### NV1 Navigation
- Header person → Profile (both roles). Side-menu head (photo + name) → Profile for both roles.
- Side menu "Account" section at the end: Profile, Settings (admin and volunteer); volunteer "Language" item removed (in Settings).
- Back returns to where the person came from.
- Super-admin home: groups named "Account" (sign out) and "Settings" (language), unchanged otherwise.

### BD1 Badges deleted
- The volunteer badges block and its code are removed from the app. (The server's progress numbers stay; unused.)

## Data / API changes
None beyond spec profile-photo.

## Non-functional
- a11y: header person button label "<name>, <party>, open my profile"; all rows ≥ 44 pt. 130% text: names wrap on Profile, ellipsis in header.
- i18n: new strings en / hi / pa. Offline: Profile / Settings read the cached session; sync pill visible offline.

## Out of scope
Voter / task history (separate proposal T1–T3).
