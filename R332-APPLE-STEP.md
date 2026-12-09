# Apple Push Setup Guide (for the Owner)

This guide covers the exact one-time clicks in your existing Apple Developer account so your iPhone can receive messages and reminders from her server even when the app is closed.

Because this app uses **no cloud build, signing, or push relay service** (`AGENTS.md` — no EAS, no Expo Push Service), your app on **Expo `~58.1.0` / React Native `0.88.1`** asks iOS directly for an **Apple Push Notification service (APNs) device token** and sends it only to your server address typed in Settings. Her server sends notifications straight to Apple.

## Before You Start: What You Will Turn On, Create & Keep Private

- **Capability to turn on:** **Push Notifications** on your real App ID (the `bundleId` saved in your local `.local/device.json`, **not** the public stand-in `com.example.appspike` in `app.json`).
- **Profile to refresh:** Your existing `.mobileprovision` profile for this app (Apple marks it **Invalid** as soon as you add Push Notifications, so you edit and re-download it to include push permission).
- **Key to create (choose Key, not Certificate):** One **Apple Push Notifications service (APNs) Auth Key (`.p8` file)**. Apple recommends a token-based `.p8` key over legacy `.p12` push certificates because a `.p8` key **does not expire every year** (`https://developer.apple.com/documentation/usernotifications/establishing-a-token-based-connection-to-apns`).
- **Where to store secrets (never in this repository):** Keep the `.p8` file and your refreshed `.mobileprovision` profile in your **private keys folder outside every git repository** (the same outside folder that already holds your app signing files for `app-device.mjs`), and keep an encrypted backup in your password manager. **Never** copy `.p8`, `.mobileprovision`, `.key`, `.p12`, your Team ID, your Key ID, or your real Bundle ID into this folder or any commit.

---

## Step-by-Step Click Guide

### Step 1: Sign in and note your Team ID
1. Open `https://developer.apple.com/account` in your browser and sign in with your Apple Developer account.
2. In the left sidebar (or under **Account**), click **Membership details**.
3. Copy your 10-character **Team ID** (letters and numbers) into a private note outside this repository.

- **What you should see:** Your active **Apple Developer Program** membership details and a 10-character **Team ID**.
- **If it fails:**
  - If you signed in and do not see **Membership details** or **Certificates, Identifiers & Profiles**, sign out (top right) and sign back in with the Apple Account email that holds your Apple Developer Program membership.
  - If Apple asks you to review an updated Developer Program License Agreement banner at the top of the page, click **Review Agreement**, accept it, and refresh the page.

### Step 2: Turn on Push Notifications on your App ID
1. On `https://developer.apple.com/account`, click **Certificates, Identifiers & Profiles**.
2. In the left sidebar, click **Identifiers**.
3. Click the App ID row that matches the real `bundleId` saved in your local `.local/device.json`.
4. Under **Capabilities**, scroll down and check the box next to **Push Notifications**. (Skip the **Configure** button here — you do **not** need an SSL certificate because you will create a `.p8` key in Step 4.)
5. Click **Save** at the top right, then click **Confirm** in the popup saying existing provisioning profiles will become invalid.

- **What you should see:** Back on your App ID screen, the checkbox next to **Push Notifications** stays checked.
- **If it fails:**
  - If **Push Notifications** is greyed out or missing, your App ID is a **Wildcard** ID (ends in `.*`). Go back to **Identifiers** -> click the blue **+** button -> **App IDs** -> **App** -> choose **Explicit**, enter your exact real Bundle ID, check **Push Notifications**, and click **Continue** -> **Register**.
  - If **Save** shows a permission or session error, refresh the page, verify you are signed in as Account Holder or Admin, and try again.

### Step 3: Refresh and download your provisioning profile (`.mobileprovision`)
Adding Push Notifications in Step 2 automatically marked your old provisioning profile **Invalid**, so you now re-generate it with the `aps-environment` push permission included.

1. In **Certificates, Identifiers & Profiles**, click **Profiles** in the left sidebar.
2. Click your existing profile for this app (its status now says **Invalid**).
3. Write down its **Type** in your private note:
   - **iOS App Development** -> your iPhone uses Apple's **Sandbox** push server (`aps-environment: development`).
   - **Ad Hoc** -> your iPhone uses Apple's **Production** push server (`aps-environment: production`).
4. Click **Edit**.
5. Confirm your real App ID, your signing certificate, and your iPhone under **Devices** are still checked, then click **Save** (or **Generate**).
6. Click **Download** to save the refreshed `.mobileprovision` file.
7. Move the downloaded `.mobileprovision` file into your **private keys folder outside this repository**, replacing the old profile file referenced by `.local/device.json` (or update `"profile"` in `.local/device.json` to point to the new file).

- **What you should see:** The profile status changes from **Invalid** to **Active**, and the new `.mobileprovision` file sits in your outside private folder. When `app-device.mjs send` signs the app later, it automatically copies `aps-environment` from this profile into the app signature.
- **If it fails:**
  - If **Save** / **Generate** is disabled, check that your signing certificate has not expired and that your iPhone is checked under **Devices**.
  - If `app-device.mjs send` later says `the profile is not for the bundle id` or `the profile ended`, confirm you refreshed the profile matching the exact `bundleId` in `.local/device.json` and replaced the old file on disk.

### Step 4: Create and download your APNs Auth Key (`.p8`)
1. In **Certificates, Identifiers & Profiles**, click **Keys** in the left sidebar.
2. Click the blue **+** button near the top left.
3. Under **Key Name**, type a clear label (for example: `Companion APNs Key`).
4. Check the box next to **Apple Push Notifications service (APNs)**.
5. Click **Configure** next to **Apple Push Notifications service (APNs)**:
   - Under **Environment**, pick the option matching your profile from Step 3: **Sandbox** (for an *iOS App Development* profile) or **Production** (for an *Ad Hoc* profile). *(If Apple shows **Sandbox & Production**, you may choose that so one key works for both.)*
   - Under **Key Restriction**, pick **Topic Specific** and select your app's Bundle ID (limits the key to this one app), or **Team Scoped** if you want one key for all apps in your team.
   - Click **Save**.
6. Click **Continue**, check the summary, and click **Register**.
7. On the confirmation screen, copy the 10-character **Key ID** into your private note.
8. Click **Download** **right away**. Apple downloads a file named `AuthKey_<KEYID>.p8`.

- **What you should see:** A downloaded file named `AuthKey_<KEYID>.p8` and a 10-character **Key ID** on screen. After downloading, the **Download** button becomes greyed out — that is normal because Apple lets you download a `.p8` file **only once**.
- **If it fails:**
  - If you left the page before downloading or misplaced the `.p8` file, Apple cannot re-download it. Open the key in **Keys**, click **Revoke**, and repeat Step 4 to make a new key.
  - If Apple says you hit the APNs key limit (2 Team-Scoped keys per environment), choose **Topic Specific** instead (up to 200 per environment) or revoke an unused old key.

### Step 5: Store the `.p8` key safely outside this repository
1. Move `AuthKey_<KEYID>.p8` out of your browser's Downloads folder into your **private keys folder outside every git repository** (next to your signing files and `.mobileprovision`).
2. Save a backup of the `.p8` file — along with your **Key ID**, **Team ID**, real **Bundle ID**, and **Environment** (`sandbox` or `production`) — in your password manager or encrypted vault.
3. Delete any leftover copy from your Downloads folder.

- **What you should see:** The `.p8` file exists only in your outside private keys folder and your encrypted backup. Running `git status` inside this app folder shows **no** `.p8`, `.mobileprovision`, or key files.
- **If it fails:** If you accidentally dropped a `.p8` or `.mobileprovision` file into this repository folder, move it out immediately. `.gitignore` and `app-push.mjs` block committing them, so never run `git add -f` on any key or profile file.

### Step 6: Place the four push values in her server's private secret store
When her server's push endpoint (`POST /companion/push`) is ready, place these four items into **her server's private secret store** (never in this public app repo):
1. The `AuthKey_<KEYID>.p8` private key file
2. Your 10-character **Key ID** (JWT header `kid`)
3. Your 10-character **Team ID** (JWT payload `iss`)
4. Your real **Bundle ID** (APNs header `apns-topic`) and **Environment**:
   - `https://api.sandbox.push.apple.com` if Step 3 used an *iOS App Development* profile
   - `https://api.push.apple.com` if Step 3 used an *Ad Hoc* profile

- **What you should see:** Her server is configured to accept `POST /companion/push` from your iPhone and deliver notifications directly to Apple APNs.
- **If it fails:** If Apple returns `BadDeviceToken` or `DeviceTokenNotForTopic` from APNs, confirm the server's APNs host (`api.sandbox.push.apple.com` vs `api.push.apple.com`) matches your profile type from Step 3 and that `apns-topic` equals your exact real Bundle ID.

### Step 7: Re-sign, install on your iPhone, and turn Push ON
1. Re-sign and install the latest build using your refreshed profile (`node app-device.mjs send`), scan the QR code on your iPhone, and install.
2. Open the app, tap **Settings**, switch **Push notifications** to **ON**, and tap **Save**.
3. When iOS asks *"Allow ... to send you notifications?"*, tap **Allow**.

- **What you should see:** The status under **Push notifications** moves from `waiting-token` / `registering` to `on` (your iPhone received an APNs device token and registered it with your server).
- **If it fails:**
  - **"Notifications are off for this app":** Open the iPhone **Settings** app -> **Notifications** -> this app -> turn **Allow Notifications** on, then reopen the app.
  - **"no valid aps-environment entitlement":** The installed build was still signed with the old `.mobileprovision`. Repeat Step 3 and Step 7.1.
  - **"Her server does not accept push tokens yet":** The Apple and iPhone setup succeeded; only her server's `/companion/push` endpoint still needs to be deployed.

---

## Documentation Checked (Expo `~58.1.0` / React Native `0.88.1`)

- Apple — *Register an App ID* & *Edit, download, or delete provisioning profiles*: `https://developer.apple.com/help/account/identifiers/register-an-app-id/` and `https://developer.apple.com/help/account/provisioning-profiles/edit-or-delete-a-provisioning-profile/`
- Apple — *Create a private key to access a service* (APNs `.p8`, Environment, Team Scoped / Topic Specific, download once): `https://developer.apple.com/help/account/keys/create-a-private-key/`
- Apple — *Establishing a token-based connection to APNs* & *Registering your app with APNs*: `https://developer.apple.com/documentation/usernotifications/establishing-a-token-based-connection-to-apns` and `https://developer.apple.com/documentation/usernotifications/registering-your-app-with-apns`
- Expo — *Send notifications with FCM and APNs* (direct native APNs token without Expo Push Service) & *iOS AppDelegate subscribers* (verified against installed `expo@58.1.0` / `expo-modules-core@58.2.0` `ExpoAppDelegateSubscriberManager.swift`): `https://docs.expo.dev/push-notifications/sending-notifications-custom/` and `https://docs.expo.dev/modules/appdelegate-subscribers/`
