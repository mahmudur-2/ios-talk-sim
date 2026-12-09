# Apple Push Setup Guide (for the Owner)

This guide covers the exact one-time clicks on Apple's website so your iPhone can receive messages and reminders from her server even when the app is closed.

Because this app uses **no cloud build, signing, or push relay service** (`AGENTS.md` — no EAS, no Expo Push Service), your app on **Expo `~58.1.0` / React Native `0.88.1`** asks iOS directly for an **Apple Push Notification service (APNs) device token** and sends it only to your server address typed in Settings. Her server sends notifications straight to Apple.

## Before You Start: Account Level, Cost, Capability, Key & Storage

- **Free Apple Account:** **Cannot** do Push Notifications. Apple's *Supported capabilities (iOS)* table does not include Push Notifications for free personal accounts (`https://developer.apple.com/help/account/reference/supported-capabilities-ios`).
- **Paid Account Required:** **Apple Developer Program (Individual)** — **$99 USD per membership year** (or local currency equivalent), per Apple's *Apple Developer Program* and *Enrollment* pages (`https://developer.apple.com/programs/` and `https://developer.apple.com/programs/enroll/`). If you already pay for this membership to sign the app with `app-device.mjs`, you do **not** pay again.
- **Capability to turn on:** **Push Notifications** on your real App ID (the `bundleId` saved in your local `.local/device.json`, **not** the public stand-in `com.example.appspike` in `app.json`).
- **Key to create (choose Key, not Certificate):** One **Apple Push Notifications service (APNs) Auth Key (`.p8` file)**. Apple recommends a token-based `.p8` key over legacy `.p12` push certificates because a `.p8` key **does not expire every year** (`https://developer.apple.com/documentation/usernotifications/establishing-a-token-based-connection-to-apns`).
- **Where to store secrets (never in this repository):** Keep the `.p8` file and your regenerated `.mobileprovision` profile in your **private keys folder outside every git repository** (the same outside folder that already holds your app signing key for `app-device.mjs`), and keep an encrypted backup in your password manager. **Never** copy `.p8`, `.mobileprovision`, `.key`, `.p12`, your Team ID, your Key ID, or your real Bundle ID into this folder or any commit.

---

## Step-by-Step Click Guide

### Step 1: Confirm your paid Apple Developer Program membership
1. Open `https://developer.apple.com/account` in your browser and sign in with your Apple Account.
2. Click **Membership details** (in the sidebar or under **Account**).
3. Copy down your 10-character **Team ID** (letters and numbers) into a private note outside this repo.

- **What you should see:** **Program Type: Apple Developer Program** (active status) and a 10-character **Team ID**.
- **If it fails:** If you do not see **Certificates, Identifiers & Profiles** or **Membership details** shows a free account only, open `https://developer.apple.com/programs/enroll/` (or the Apple Developer app on your iPhone) to enroll in the $99 USD/year Individual program. Wait for Apple's approval email (usually a few minutes to 48 hours), then repeat Step 1.

### Step 2: Turn on the Push Notifications capability on your App ID
1. On `https://developer.apple.com/account`, click **Certificates, Identifiers & Profiles**.
2. In the left sidebar, click **Identifiers**.
3. Click the App ID row that matches the real `bundleId` in your local `.local/device.json`.
4. Under **Capabilities**, scroll down and check the box next to **Push Notifications**. (You do **not** need to click Configure or create an SSL certificate here — you will create a `.p8` key in Step 4 instead.)
5. Click **Save** at the top right, then click **Confirm** in the popup that warns existing provisioning profiles will become invalid.

- **What you should see:** Back on the Identifiers list (or reopening your App ID), **Push Notifications** stays checked.
- **If it fails:**
  - If **Push Notifications** is greyed out or missing, your App ID is a **Wildcard** ID (ends in `.*`). Go back to **Identifiers** -> click **+** -> **App IDs** -> **App** -> choose **Explicit**, enter your exact real Bundle ID, check **Push Notifications**, and register it.
  - If **Save** shows an error, refresh the page, confirm you are signed in as Account Holder or Admin, and try again.

### Step 3: Regenerate and download your provisioning profile (`.mobileprovision`)
Because you added Push Notifications in Step 2, Apple automatically marked your old provisioning profile **Invalid** so you will regenerate one that includes the `aps-environment` push permission.

1. In **Certificates, Identifiers & Profiles**, click **Profiles** in the left sidebar.
2. Click your existing profile for this app (its status will now say **Invalid**).
3. Note its **Type** before editing:
   - **iOS App Development** means your iPhone will use Apple's **Sandbox** push server (`aps-environment: development`).
   - **Ad Hoc** means your iPhone will use Apple's **Production** push server (`aps-environment: production`).
4. Click **Edit**.
5. Make sure your real App ID, your signing certificate, and your iPhone device are still checked, then click **Save** (or **Generate**).
6. Click **Download** to save the new `.mobileprovision` file.
7. Move the downloaded `.mobileprovision` file into your **private keys folder outside this repository**, replacing the old profile file referenced by `.local/device.json` (or update `"profile"` in `.local/device.json` to point to the new file).

- **What you should see:** The profile status changes from **Invalid** to **Active**, and the newly downloaded `.mobileprovision` file is saved in your outside private folder. When `app-device.mjs send` signs the app later, it automatically copies `aps-environment` from this profile into the app signature.
- **If it fails:**
  - If the **Save** / **Generate** button is disabled, verify that your signing certificate is not expired and your iPhone is checked under **Devices**.
  - If `app-device.mjs send` later says `the profile is not for the bundle id` or `the profile ended`, confirm you edited the profile matching the exact `bundleId` in `.local/device.json` and replaced the file on disk.

### Step 4: Create and download your APNs Auth Key (`.p8`)
1. In **Certificates, Identifiers & Profiles**, click **Keys** in the left sidebar.
2. Click the blue **+** button near the top left.
3. Under **Key Name**, type a clear label (for example: `Companion APNs Key`).
4. Check the box next to **Apple Push Notifications service (APNs)**.
5. Click **Configure** next to **Apple Push Notifications service (APNs)**:
   - Under **Environment**, choose the option that matches your profile from Step 3: **Sandbox** (if you use an *iOS App Development* profile) or **Production** (if you use an *Ad Hoc* profile). *(If Apple's form shows **Sandbox & Production**, you may select that so one key works for both.)*
   - Under **Key Restriction**, choose **Topic Specific** and select your app's Bundle ID (safest — limits the key to this one app), or **Team Scoped** if you prefer one key for all your apps.
   - Click **Save**.
6. Click **Continue**, review the summary, and click **Register**.
7. On the confirmation screen, write down the 10-character **Key ID** in your private note.
8. Click **Download** **right away**. Apple saves a file named `AuthKey_<KEYID>.p8`.

- **What you should see:** A downloaded file named `AuthKey_<KEYID>.p8`, plus the 10-character **Key ID** shown on screen. After clicking **Download**, the Download button becomes greyed out — that is normal because Apple allows downloading a `.p8` file **only once**.
- **If it fails:**
  - If you closed the tab before downloading or lost the `.p8` file, Apple cannot re-download it. Click the key in **Keys** -> **Revoke**, then repeat Step 4 to make a fresh key.
  - If Apple says you reached the maximum number of APNs keys (limit of 2 Team-Scoped keys per environment), choose **Topic Specific** instead (up to 200 per environment) or revoke an unused key.

### Step 5: Store the `.p8` key safely outside this repository
1. Move `AuthKey_<KEYID>.p8` out of your browser's Downloads folder into your **private keys folder outside every git repository** (alongside your signing key and `.mobileprovision`).
2. Save a backup copy of the `.p8` file — along with your **Key ID**, **Team ID**, real **Bundle ID**, and **Environment** (`sandbox` or `production`) — inside your password manager or encrypted vault.
3. Delete any leftover copy from your Downloads folder.

- **What you should see:** Your `.p8` key exists only in your private outside keys folder and your encrypted backup. Running `git status` inside this app folder shows **no** `.p8`, `.mobileprovision`, or key files.
- **If it fails:** If you accidentally dropped a `.p8` or `.mobileprovision` file inside this repository folder, move it out immediately. `.gitignore` and `app-push.mjs` also block committing them, so never force-add (`git add -f`) any key or profile file.

### Step 6: Give the four push values to her server (outside this repo)
When her server's push endpoint (`POST /companion/push`) is ready, place these items into **her server's private secret store** (never in this public app repo):
1. The `AuthKey_<KEYID>.p8` private key file
2. Your 10-character **Key ID** (JWT header `kid`)
3. Your 10-character **Team ID** (JWT payload `iss`)
4. Your real **Bundle ID** (APNs header `apns-topic`) and **Environment**:
   - `https://api.sandbox.push.apple.com` if Step 3 used an *iOS App Development* profile
   - `https://api.push.apple.com` if Step 3 used an *Ad Hoc* profile

- **What you should see:** Her server is ready to accept `POST /companion/push` from your iPhone and send alerts straight to Apple APNs.
- **If it fails:** If Apple returns `BadDeviceToken` or `DeviceTokenNotForTopic` from APNs, double-check that the server's APNs host (`api.sandbox.push.apple.com` vs `api.push.apple.com`) matches your profile type from Step 3 and that `apns-topic` equals your exact real Bundle ID.

### Step 7: Install the re-signed app and turn Push ON
1. Re-sign and install the latest build using your regenerated profile (`node app-device.mjs send`), scan the QR code on your iPhone, and install.
2. Open the app, tap **Settings**, flip **Push notifications** to **ON**, and tap **Save**.
3. When iOS asks *"Allow ... to send you notifications?"*, tap **Allow**.

- **What you should see:** The status under **Push notifications** changes from `waiting-token` / `registering` to `on` (meaning your iPhone got an APNs device token and registered it with your server).
- **If it fails:**
  - **"Notifications are off for this app":** Open the iPhone **Settings** app -> **Notifications** -> this app -> turn **Allow Notifications** on, then reopen the app.
  - **"no valid aps-environment entitlement":** Your installed build was still signed with the old `.mobileprovision`. Repeat Step 3 and Step 7.1.
  - **"Her server does not accept push tokens yet":** The iPhone step succeeded, and only her server's `/companion/push` endpoint still needs to be deployed.

---

## Documentation Checked (Expo `~58.1.0` / React Native `0.88.1`)

- Apple — *Apple Developer Program* ($99 USD/year): `https://developer.apple.com/programs/` and `https://developer.apple.com/programs/enroll/`
- Apple — *Supported capabilities (iOS)* (Push Notifications requires paid membership): `https://developer.apple.com/help/account/reference/supported-capabilities-ios`
- Apple — *Register an App ID* & *Edit, download, or delete provisioning profiles*: `https://developer.apple.com/help/account/identifiers/register-an-app-id/` and `https://developer.apple.com/help/account/provisioning-profiles/edit-or-delete-a-provisioning-profile/`
- Apple — *Create a private key to access a service* (APNs `.p8`, Environment, Team Scoped / Topic Specific, download once): `https://developer.apple.com/help/account/keys/create-a-private-key/`
- Apple — *Establishing a token-based connection to APNs* & *Registering your app with APNs*: `https://developer.apple.com/documentation/usernotifications/establishing-a-token-based-connection-to-apns` and `https://developer.apple.com/documentation/usernotifications/registering-your-app-with-apns`
- Expo — *Send notifications with FCM and APNs* (direct native APNs token without Expo Push Service) & *iOS AppDelegate subscribers* (verified against installed `expo@58.1.0` / `expo-modules-core@58.2.0` `ExpoAppDelegateSubscriberManager.swift`): `https://docs.expo.dev/push-notifications/sending-notifications-custom/` and `https://docs.expo.dev/modules/appdelegate-subscribers/`
