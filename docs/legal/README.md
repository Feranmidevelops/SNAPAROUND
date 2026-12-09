# Privacy policy and terms

Drafts of the two documents both app stores ask for:
- [`privacy-policy.md`](privacy-policy.md): what SNAPAROUND collects and why. Apple and
  Google both require a public link to it in the store listing.
- [`terms-of-use.md`](terms-of-use.md): the rules for playing.

They describe the app as built: photos are checked by Google's Gemini and never stored,
location is used once on the phone to suggest a state, and accounts can be deleted in the
app. Keep them in step when that changes (a new provider, crash reporting, analytics, ads,
prizes, storing photos), and update the stores' privacy forms too.

## Before publishing
1. Fill in the placeholders in square brackets: `[DATE]`, `[YOUR NAME OR COMPANY]`,
   `[CONTACT EMAIL]`, `[EMAIL PROVIDER]`, `[MINIMUM AGE]`, `[COUNTRY]`,
   `[PRIVACY POLICY URL]`, and `[7]` (days until backups roll over: 7 on Supabase Pro).
2. Decide the minimum age. Nigeria's Data Protection Act treats everyone under 18 as a
   child, whose data needs a parent's or guardian's consent, so 18 is the simplest. A lower
   age needs a way to get that consent.
3. Have someone qualified read both, for Nigerian law and any other country you launch in.
   These drafts are a starting point, not legal advice.
4. Switch the Gemini key to a paid one before launch: the privacy policy says Google
   doesn't use players' photos, which is only true on the paid tier.

## Publishing
Each needs a public web address that stays put. Any of these works: a page on your own
website, a public Notion or Google Docs page, or GitHub Pages. Then:
- put both links in the App Store Connect and Google Play Console listings;
- link them from the app (sign-up and Profile), which needs the two addresses.
