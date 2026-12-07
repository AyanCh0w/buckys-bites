# Bucky’s Bites App Review walkthrough

Use **Bucky’s Bites 1.0.0 (13)** for the physical-device recording. Apple lists this build as valid for the internal TestFlight group **Me**. It includes the December 7 menus and schedules for all seven SCU Dining venues. [TestFlight build 13](https://appstoreconnect.apple.com/apps/6837031860/testflight/ios/57b41f9e-cbce-44ea-b96b-996ae1ac37fc)

## QA evidence

| Check | Result |
| --- | --- |
| December 7 release | Production synced all seven venues and stored 918 menu entries. The published web menu showed the same Fresh Bytes and Cellar Market hours as SCU Dining. The four-hour refresh is active. All 135 automated tests and the TypeScript check passed. |
| Earlier sample-day checks | On the iPhone 18 Pro Max and 13-inch iPad Pro (M5) simulators running 27.0, the native Menu picker switched from Today to the archived lunch. The corrected native accessibility labels identified the selected day on both devices and the review author on iPhone. The bundled sample and the production database each contained 349 listed placements across six cafés. |
| Guest and reviewer flows | Earlier native release checks on the same simulator models covered dish details, guest blocking and unblocking, the private review login, the report form, the deletion confirmation and sign-out. Destructive confirmation was canceled during those runs. |
| Production account checks | Both private password accounts signed in. Using the separate walkthrough account, QA created and undid a private food log, checked its isolation from the other account, verified that a block persisted after a fresh sign-in, and removed the block. |
| Earlier automated coverage | All 133 tests passed, including permission checks, report storage, blocking, moderation and cascading account deletion in isolated databases. TypeScript, catalog rules and 228 widget renders passed. |
| Store listing media | The iPhone and iPad sets each contained five screenshots. This folder includes four additional native simulator captures for each platform. [iPhone menu](iphone/01-campus-menu.png) · [iPad menu](ipad/01-campus-menu.png) |
| Simulator rehearsal | The private 37-second video starts with launch and shows guest browsing, the sample-day picker, a dish and its calories, a café drink with its price and ingredients, and the sign-in options for logging food. It is saved in the local outputs folder as `Buckys-Bites-simulator-walkthrough.mp4`. |
| Physical hardware | The owner deferred iPhone and iPad testing. Apple registration and return sign-in, the complete moderation and account-deletion flow, widget behavior and the required recording still need on-device verification. |

## Release preparation

The Apple Developer app ID and widget extension both have `group.com.buckysbites.app` in their distribution profiles and in the signed executables. The main executable also has Sign in with Apple. The production migration ledger includes burger defaults, the campus café schema and saved menus, café closures, karma rank rings, nutrition scaling, and review safety and account deletion. The private reviewer login and the separate walkthrough login serve different purposes. Preserve the reviewer login for Apple.

Install build 13 from the existing internal TestFlight group on a physical iPhone and iPad running their latest publicly released operating systems. Record the device models, OS versions and testing date, and check the Home Screen widget on both. [Apple’s TestFlight guidance](https://developer.apple.com/testflight/)

## Set up the two diners before recording

Use the existing **walkthrough password account** for the second diner. Its credentials are saved locally in the private outputs folder. Use a **separate disposable Apple identity** on the iPhone for the account you create and delete on camera. Keep the Apple reviewer login available throughout.

1. Open **Menu**, select **Today → Sample day · Dec 7, 2026**, then choose **Fresh Bytes → Tapas → Spiced shrimp**. The December 7 listing shows 550 kcal and names succotash as the side. The same food version is available in the production catalog for logging. [Fresh Bytes menu](https://scudining.cafebonappetit.com/cafe/fresh-bytes/2026-12-07/)
2. The second diner had no public review on December 2. Shortly before filming, use the walkthrough account to log the spiced shrimp and publish a written review such as “QA walkthrough for the report and block controls.” Adding text makes it easy to identify. Find it in **Ratings → New**, then sign out of the walkthrough account before recording. This review will be visible to diners.
3. When filming with the disposable Apple account, log the same spiced shrimp and write a different comment, such as “QA walkthrough for account deletion.” Report and block the **second diner’s** contribution. After deleting the disposable account, verify its own comment disappeared. After filming, an authorized moderator can hide the second diner’s QA review using the moderation control documented below.

## Physical recording

Start iOS Screen Recording from the Home Screen. Open Bucky’s Bites by tapping its icon with the recorder already running. Enable Focus and keep notifications, private email addresses, passwords and verification codes out of the recording. Use designated QA accounts for the two diners and a different private demo login for App Review.

| Scene | What to show and verify |
| --- | --- |
| Launch and browse | Show first launch and onboarding, tap **Let’s eat**, open **Menu → Today → Sample day · Dec 7, 2026**, and select a kitchen and a dish. Show its available ingredients or nutrition. The Fresh Bytes sample includes the published lunch service hours and eight tapas. |
| Register and log in | Open **Me → Sign in → Sign in with Apple** using a fresh QA Apple identity and return to the app. Sign out, then sign back in to that same account. The private review username and password provide an alternative for the reviewer. |
| Log and review a meal | Choose a catalog dish that offers **Add to today’s food**, select a portion and meal, save it, then show the entry in **Nutrition**. Open that dish’s **Reviews → Write a review**, choose stars and publish a clearly labeled QA contribution. A new review needs a log from the last 72 hours and is limited to one per dish in seven days. |
| Report and block | Show a designated second QA diner’s review in **Ratings**. Open **Review options → Report review**, explain that it is a QA moderation check and submit. Verify the report appears in the private moderation queue. Choose **Block author** and verify the review disappears. Reopen the app and verify the block persists. In **Me → Privacy**, unblock the author and confirm their review reappears. |
| Delete the QA account | Open **Me → Privacy → Delete account**. Type **DELETE** and choose **Permanently delete account**. Capture the confirmation and signed-out state. Confirm the removed user’s public review disappears and their private records are gone. For an Apple account, show the instructions for removing the app’s authorization. Preserve the dedicated App Review login. |

There are no paid features to demonstrate. Save the original device recording. The marketing preview in this packet was captured on a simulator. Attach the physical recording to the private App Review Information section, or add a reviewer-accessible link. Open the attachment or link from a fresh session and play it through. Replace the draft first paragraph in the saved notes with the tested build number, device model, OS version and recording filename or link. Apple allows 4,000 bytes for the Notes field. [Apple’s review information fields](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/) · [Apple’s account-deletion guidance](https://developer.apple.com/support/offering-account-deletion-in-your-app/)

Use this opening once its details can be verified.

> We tested build [number] on [iPhone model, iOS version] and [iPad model, iPadOS version]. The physical-device recording, [attachment name or link], begins with launch and shows browsing, account registration and login, food logging, publishing a review, reporting, blocking and account deletion.

## Content and moderation

The font and icon notices are included. Written clearance for the dining publisher’s material and the university mascot branding is outstanding. The rights assessment identifies the owners, the applicable licenses and the uses to cover. [Content rights assessment](content-rights.md)

Authorized moderators can inspect `bites_reports`, hide an individual review with `bites_reviews.is_hidden`, or suspend posting with `bites_community_suspensions`. Use a designated QA contribution to demonstrate this workflow on the physical test device. [Apple’s user-generated content guideline](https://developer.apple.com/app-store/review/guidelines/#user-generated-content)

After the physical QA, attach the device recording, update the draft notes with the tested model and OS, complete the content-rights documentation, and resubmit the selected build. [Apple’s submission workflow](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/manage-a-submission-with-unresolved-issues)
