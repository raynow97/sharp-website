# Store listings

Copy each block as it is. The images are in the project's `sharp-store` folder. Rules were checked on 2026-12-25.

## Before you submit

1. **Sharp Pro (one year, no auto-renewal) is sold on the website only** (Ray, 2026-12-30; rules checked the same day).
   - **Apple, India and every country except the United States:** the app must not have a button, link or words that send people to the website to pay (3.1.1(a), 3.1.3).
   - **Apple, opening a web purchase in the app:** 3.1.3(b) allows it only if the app also sells it with in-app purchase. The other way is 3.1.3(a), a "reader" app: books as the primary function and no in-app purchase. With Apple's External Link Account Entitlement, a reader app may show one plain link, "Go to getsharpapp.com to create or manage your account", with no price. Apple decides if Sharp qualifies. Get that answer before Pro goes on sale to single users. A yearly plan fits: 3.1.3(a) covers "previously purchased content or content subscriptions".
   - **Google:** the app may say "Go to getsharpapp.com to upgrade" as plain text, with no link. The Android app shows this when `RAZORPAY_KEY_ID` is set at build time.
   - Students with an institute code fall under 3.1.3(c), which needs a sale from us to the institute. If an institute sells seats on to students, Apple can call that a consumer sale. Reader status covers this too.
2. **Google closed test.** If the Play account is a personal account made after 13 November 2023, Google needs 12 testers for 14 days in a row before you can publish. Sharp goes in a personal account that needed this test for another app, so plan for it. An organisation account does not need it.
3. **Review login.** The account `review@getsharpapp.com` exists in production: Pro, no end date, signs in with a password. Ray has the password. This file is public, so never write the password here.
4. **Keep the database awake.** A free Supabase project sleeps after 7 days with no use. If it sleeps during review, sign-in fails and the app is rejected. `api/keepalive.mjs` runs four times a day to prevent this.

## Text for both stores

- Name (30 max): `Sharp: Speed Reading for Exams`
- Category: Education
- Price: Free
- Website and support: https://www.getsharpapp.com
- Email: getsharpapp@gmail.com
- Privacy policy: https://www.getsharpapp.com/privacy/
- Account deletion page (Google): https://www.getsharpapp.com/privacy/#delete

Do not write a price, "buy on our website" or "Pro" in either listing. Apple does not allow it in a listing.

### Description

```
Sharp shows your notes one word at a time, at the speed you choose. Your eyes stay in one place, and your place in the chapter is always saved.

READ
- Chapter notes that follow the Class 11 and 12 syllabus for Physics, Chemistry, Biology and Maths.
- Read word by word, or switch to the full page with one tap.
- Add your own PDFs, EPUB books and notes. Files stay on your device.

REMEMBER
- Sharp turns a chapter into fill-in-the-blank flashcards.
- Make a card from any line while you read.
- Cards you know come back later. Cards you miss come back sooner.

KEEP GOING
- A daily goal and a streak.
- Your progress is the same on your phone, tablet and computer.
- Light and dark themes.

WHAT IS FREE
A free account opens the full Physics Class 11 book, one file of your own and 30 flashcards. If your institute uses Sharp, sign in with the same email to open every book.

There is no password. We email you a one-time code.

Sharp writes its own notes. It is not connected with NCERT, NTA, or any exam body or government office.
```

## App Store only

- Subtitle (30 max): `Read notes one word at a time`
- Keywords (100 max): `jee,neet,revision,flashcards,notes,physics,chemistry,biology,maths,class 11,class 12,rsvp,study,pdf`
- Promotional text (170 max): `Read a chapter one word at a time, then test yourself with flashcards made from it.`
- Copyright: `2026 Final Leap`
- Screenshots: `ios-1` to `ios-6` in the large iPhone slot (6.9"), `ios-medium-1` to `ios-medium-6` in the medium slot (6.3"), `ipad-1` to `ipad-6` in the 13" slot
- Age rating (saved 2 January 2027, result 13+): answer Infrequent for "Alcohol, tobacco, or drug use or references", "Medical or treatment information" and "Mature or suggestive themes", because the Biology notes cover drugs, disease and reproductive health. Answer No or None to all other questions. The app has no web browser, chat or ads.
- Content rights: Yes, with the rights. Further reading comes from OpenStax (CC BY 4.0).
- Encryption: already answered in the app (standard HTTPS only)
- Sign-in required: Yes. Give the review login.

### Review notes

```
Sign in with the demo account. When you enter its email, the app asks for a password instead of an emailed code. All other users sign in with a one-time code.

The app sells nothing and has no link to a purchase. A free account opens Physics Class 11, one uploaded file and 30 flashcards. The demo account shows what a student sees when their coaching institute has bought seats for its students from us (guideline 3.1.3(c)).

To try the main features: Library > Physics Class 11 > any chapter > Play. Then press "Make flashcards" on the book page. To delete an account: Profile > Account > Delete account.
```

### App Privacy

Collected, linked to the user, used for app functionality only, never for tracking: Email Address, Name, Other User Contact Info (the optional social link), User ID, Other User Content, Product Interaction. Add Purchase History when payments open. Keep this the same as `ios/App/App/PrivacyInfo.xcprivacy`.

## Google Play only

- Short description (80 max): `Read your exam notes one word at a time. Flashcards, streaks and your own PDFs.`
- App icon: `google-icon.png`. Feature graphic: `google-banner.png`. Phone screenshots: `android-1` to `android-6`. Tablet screenshots (7-inch and 10-inch): `tablet-1` to `tablet-6`. Google refuses an image that is more than twice as long as it is wide.
- App access: "All or some functionality is restricted". Give the review login and the first paragraph of the review notes.
- Ads: No
- Content rating (saved 2 January 2027, result 3+ in India, PEGI 3, ESRB Everyone 10+): type "All Other App Types". Answer Yes to: rated content in the app package; sexuality (only "References to sexual activity without descriptive detail", because Biology Class 12 covers reproductive health); controlled substances (illegal drugs, medical drugs, alcohol and tobacco: "Reference" only, "Rarely"); online content (OpenStax further reading); educational product. Answer No to all other questions.
- Store listing step 2 asks for an AI asset declaration. Ray makes that declaration.
- Target age: 13 to 15, 16 to 17, 18 and over. Do not tick under 13: that brings in the Families rules.
- News app, health app, financial features, government app: No

### Data safety

- Collects data: Yes. Shares data: No. Encrypted in transit: Yes. Users can ask for deletion: Yes.
- Collected for app functionality: Name (optional), Email address, User IDs, Other info (the optional social link), App interactions, Other user-generated content.
- Add Purchase history when payments open.
