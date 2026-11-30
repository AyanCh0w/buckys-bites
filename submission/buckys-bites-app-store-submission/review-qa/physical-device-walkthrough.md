# Bucky’s Bites App Review walkthrough

App Store Connect version 1.0 had build 7 selected on November 29, 2026. The version is rejected. The updated reviewer notes are saved in App Store Connect, the private sign-in fields match a working demo login, and the contact fields are populated. A signed replacement build and the physical-device recording are still pending. [App Store version](https://appstoreconnect.apple.com/apps/6837031860/distribution/ios/version/inflight) · [Saved reviewer notes](../listing-text/notes-for-review.txt)

## QA evidence

| Check | Result |
| --- | --- |
| Native release, guest | Passed on iPhone 18 Pro Max and 13-inch iPad Pro (M5) simulators running 27.0. The test opened Menu, browsed Fresh Bytes, inspected a drink, opened another diner’s review options, blocked the author and unblocked them in Privacy. |
| Native release, reviewer account | Passed on the same two simulators. The test signed in with the private review credentials, opened the report form, canceled it, opened and canceled the deletion confirmation, then signed out. |
| Client, database and widgets | All 132 automated tests passed, including database permission, reporting, blocking, filtering and self-deletion checks in an isolated database. TypeScript, the catalog checks, iOS and web exports, and 228 widget render cases passed. |
| Store listing media | App Store Connect had five screenshots each in its iPhone and iPad sets. This folder also contains four unedited release-simulator captures per platform. [iPhone menu](iphone/01-campus-menu.png) · [iPad menu](ipad/01-campus-menu.png) |
| Physical hardware | No physical iPhone or iPad was available here. Apple registration, production report persistence, cross-session blocking, account removal and the device recording need verification on the signed replacement. |

## Release preparation

1. Provision the app and widget extension on the developer team with their shared App Group, `group.com.buckysbites.app`. Build and upload the replacement to TestFlight. Record the actual processed build number. The earlier signing attempt reserved number 8 and stopped before producing a binary.
2. Bring the production database up to the app’s migration level. The new public-review view needs the rank-ring migration. The review-safety migration supplies account blocking, moderation and immediate account deletion. Check the café closure and nutrition migrations against the deployment history as well. The automated database checks ran in isolation.
3. Install that exact TestFlight build on a physical iPhone and iPad updated to their latest publicly released operating systems. Record the models, OS versions, build number and test date. Use the functional checks below on both platforms. Verify menu navigation, private food logging, review moderation, Apple sign-in, deletion and the Home Screen widget.

## Physical recording

Start iOS Screen Recording from the Home Screen. Open Bucky’s Bites by tapping its icon with the recorder already running. Enable Focus and keep notifications, private email addresses, passwords and verification codes out of the recording. Use designated QA accounts for the two diners and a different private demo login for App Review.

| Scene | What to show and verify |
| --- | --- |
| Launch and browse | Show first launch and onboarding, tap **Let’s eat**, open **Menu**, and select a kitchen and a dish. Show its available ingredients or nutrition. Fresh Bytes also has a saved illustrated menu outside service hours. |
| Register and log in | Open **Me → Sign in → Sign in with Apple** using a fresh QA Apple identity and return to the app. Sign out, then sign back in to that same account. The private review username and password provide an alternative for the reviewer. |
| Log and review a meal | Choose a catalog dish that offers **Add to today’s food**, select a portion and meal, save it, then show the entry in **Nutrition**. Open that dish’s **Reviews → Write a review**, choose stars and publish a clearly labeled QA contribution. A new review needs a log from the last 72 hours and is limited to one per dish in seven days. |
| Report and block | Show a designated second QA diner’s review in **Ratings**. Open **Review options → Report review**, explain that it is a QA moderation check and submit. Verify the report appears in the private moderation queue. Choose **Block author** and verify the review disappears. Reopen the app and verify the block persists. In **Me → Privacy**, unblock the author and confirm their review reappears. |
| Delete the QA account | Open **Me → Privacy → Delete account**. Type **DELETE** and choose **Permanently delete account**. Capture the confirmation and signed-out state. Confirm the removed user’s public review disappears and their private records are gone. For an Apple account, show the instructions for removing the app’s authorization. Preserve the dedicated App Review login. |

There are no paid features to demonstrate. Save the original device recording. The marketing preview in this packet was captured on a simulator. Attach the physical recording to the private App Review Information section, or add a reviewer-accessible link. Open the attachment or link from a fresh session and play it through. Replace the draft first paragraph in the saved notes with the tested build number, device model, OS version and recording filename or link. Apple allows 4,000 bytes for the Notes field. [Apple’s review information fields](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/) · [Apple’s account-deletion guidance](https://developer.apple.com/support/offering-account-deletion-in-your-app/)

Use this opening once its details can be verified.

> We tested build [number] on [iPhone model, iOS version] and [iPad model, iPadOS version]. The physical-device recording, [attachment name or link], begins with launch and shows browsing, account registration and login, food logging, publishing a review, reporting, blocking and account deletion.

## Content and moderation

| Material or function | Evidence |
| --- | --- |
| Campus listings | The dining publisher supplies menu names, prices, hours, ingredients and nutrition. The app also displays saved menu text. The in-app About page credits and links to the publisher. The terms linked by the publisher describe a personal-use license. No separate redistribution permission for protected wording or branding was located. Attach written permission if the release reproduces protected material, or revise those elements before asserting rights. [SCU Dining](https://scudining.cafebonappetit.com/) · [Publisher’s posted terms](https://scudining.cafebonappetit.com/terms-of-use/) |
| Artwork and type | The project maintains its own illustration prompts and asset mappings. The bundled BDO Grotesk faces use the SIL Open Font License. The app displays the license in **Me → About**. [Included font license](BDO-OFL.txt) · [BDO Grotesk upstream](https://github.com/LCTipografi/BDO-Grotesk) · [Public credits](https://bucky.eat/copyright/) |
| Public reviews | Diners author their own posts. The app’s community rules and support link are in **Me → About**. Authorized moderators can inspect `bites_reports`, hide an individual review with `bites_reviews.is_hidden`, or suspend an abusive author with `bites_community_suspensions`. Verify these actions against designated QA content after deployment. [App support](https://bucky.eat/support/) · [Apple’s user-generated content guideline](https://developer.apple.com/app-store/review/guidelines/#user-generated-content) |

Once the recording is attached, the matching replacement is selected, and the remaining checks are complete, the account owner can submit the updated version from App Review. [Apple’s submission workflow](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-app-for-review/)
