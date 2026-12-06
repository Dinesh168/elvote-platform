# Candidate first: header and Settings / Me card  (REQ A1, A2, V1, V2, O3) · status: built

Owner 2026-12-06: "it should be more candidate highlight than party name and assembly … now it's like party is highlighted not him — fix it and on header too; same applies for volunteer — the party of the admin needs to be highlighted for his volunteer." Then: "for admin his name should be highlighted than party name, app name" and "no [candidate card] on volunteer banner, this overlaps — make it proper".

## Goal
The person who matters is the biggest text: the admin sees their own name, the volunteer sees their team's candidate.
Party, app name and assembly are small, shown once each. No duplicate cards on Home.

## Users & entry points
- Admin: header (top bar on Dashboard, Reports, Poll day, Settings, Tasks, Team, Map, Calendar, Issues), Settings card.
- Volunteer: header (Home, Voters, Poll, Me), Me card, Home.

## Requirements

### A1 Admin Settings card
- Behaviour: big round photo (candidate photo only when the admin **is** the candidate, i.e. the admin's name equals the candidate name ignoring case / spaces; otherwise initials in the team colour), the admin's own name in large bold text, then small lines "Admin · <party>" (+ phone when there is one) and "AC <no> · <name>". No separate person row (it would repeat the name). App name is not the big title.
- Acceptance: Given an admin "Brinder Singh Dhillon" in a team whose candidate is "Brinder Singh Dhillon" with a photo, When Settings opens, Then the name is the largest text, the photo is the candidate photo, "Indian National Congress" appears exactly once.
- Edge: other admin (name differs) → initials, never the candidate's photo. No name yet → party name as title.

### A2 Admin header
- Behaviour: avatar (same rule as A1, else team logo, else first letter) + the admin's name (bold, one line, "…" when long) + party name (small, one line).
- Acceptance: name and party both visible; bell / language / sync never pushed off or overlapped (name area shrinks, buttons keep their size).

### V1 Volunteer header and Me card
- Behaviour: the team's candidate (photo or initials) + candidate name bold, party small. Me card: candidate big, then party (· ballot number when set) and assembly small, then the volunteer's own row (name, phone, Volunteer) as before. Side menu line "Volunteer · <party>" uses the team's party name.
- Acceptance: Given a volunteer in AC 50, Then header and Me show "Brinder Singh Dhillon" large and "Indian National Congress" small, once.

### O3 No candidate set
- Behaviour (volunteer): title = app name, else party name; second line = party only when it differs from the title. Never the same text twice.

### V2 Volunteer Home: no candidate card
- Behaviour: Home shows the team banner only; the coloured candidate card under it is removed (the candidate is in the header). The card stays in the super-admin preview.

## Data / API changes
None. `membership.look` already has candidateName, candidatePhotoUrl, ballotNo, logoUrl, colour; `me.user.name` has the admin's name.

## Non-functional
- a11y: header and card are one accessible element each with label "<title>, <subtitle>"; 130% font: one-line ellipsis in header, wrapping allowed on the card.
- i18n: only existing strings (web.roleAdmin, web.roleVolunteer, admin.acTitle, slip.ballot); names are data, shown as entered.
- Privacy: candidate photo is team branding (public), no voter data. Offline: uses the cached membership.
- Performance: no new requests.

## Out of scope
Changing the candidate (super-admin Customer page does it); dashboard layout; banner image.
