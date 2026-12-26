# STEM Echelon — Admin Studio Setup (Vercel + Firebase Auth & Firestore)

This site is hosted **exclusively on Vercel** as a static bundle (`npm run build` → `dist/`). **Do not enable or deploy Firebase Hosting.** Firebase is used only for **Firebase Authentication (Google Sign-In)** and **Cloud Firestore** on the free **Spark** plan.

---

## 1. Create a Firebase Project (Spark Free Plan)
1. Go to [Firebase Console](https://console.firebase.google.com/) and create a new project (Spark plan).
2. In **Project Overview → Add app → Web (`</>`)**, register your web app (leave **Firebase Hosting** unchecked).
3. Copy the public `firebaseConfig` object and paste it into `config.js`:

```js
window.ECHELON_CONFIG = {
  firebase: {
    apiKey: 'YOUR_PUBLIC_WEB_API_KEY',
    authDomain: 'YOUR_PROJECT_ID.firebaseapp.com',
    projectId: 'YOUR_PROJECT_ID',
    storageBucket: 'YOUR_PROJECT_ID.firebasestorage.app',
    messagingSenderId: 'YOUR_SENDER_ID',
    appId: 'YOUR_APP_ID',
  },
  entries: [],
  suggestionFormUrl: null,
}
```

> **Note:** Only public Firebase web app config belongs in `config.js`. Never commit service account JSON files or private keys. Leave `firebase: null` if you want standalone local preview mode.

---

## 2. Enable Google Sign-In & Authorized Domains
1. In Firebase Console, open **Build → Authentication → Sign-in method**.
2. Enable **Google** (set a project support email and save).
   - *(Optional)* If you ever enable **Email/Password**, note that `firestore.rules` strictly requires `request.auth.token.email_verified == true`.
3. Open **Authentication → Settings → Authorized domains** and make sure these domains are listed:
   - `localhost`
   - `127.0.0.1`
   - Your Vercel production domain (e.g. `stem-echelon.vercel.app` and any custom domain).

---

## 3. Bootstrap the First `main_admin` in Firestore
Because `firestore.rules` blocks self-escalation and requires an existing `main_admin` to manage roles, you must create the very first `main_admin` document manually in Firebase Console:

1. Open **Build → Firestore Database → Create database** (choose **Production mode** and your nearest region).
2. Start a collection named **`accessControl`**.
3. Set the **Document ID** to your **exact lowercased Google email** (e.g. `you@gmail.com`).
4. Add the following fields:
   - `email` (`string`): `you@gmail.com` *(must match the Document ID and be lowercase)*
   - `displayName` (`string`): `Your Name`
   - `role` (`string`): `main_admin`
   - `preset` (`string`): `Owner`
   - `active` (`boolean`): `true`
   - `permissions` (`map`): `{}` *(empty map is fine — `main_admin` is granted full permissions in `firestore.rules`)*

Once saved, visit `/#/admin` on your site and sign in with that Google account.

---

## 4. Deploy `firestore.rules`
Choose **either** method below (do **not** run `firebase deploy` for hosting):

### Option A: Firebase Console (Zero CLI setup)
1. Open **Firestore Database → Rules** in Firebase Console.
2. Copy the full contents of `firestore.rules` from this repo, paste it into the editor, and click **Publish**.

### Option B: Firebase CLI (Rules only)
```bash
npx -y firebase-tools@latest deploy --only firestore:rules --project YOUR_PROJECT_ID
```

---

## 5. Firestore Index Note for Public `entries` Queries
Public visitors query `entries` with:
```js
where('status', '==', 'published'), where('hidden', '==', false)
```
Firestore handles two equality (`==`) filters using automatic single-field indexes in most cases. However, if you add an `orderBy(...)` later or if Firestore logs a link to create a composite index in the browser console:
1. Click the index-creation URL in the browser console (or open **Firestore Database → Indexes → Composite → Add index**).
2. Create an index on collection `entries` with fields:
   - `status` (`Ascending`)
   - `hidden` (`Ascending`)

---

## 6. Deploying to Vercel
Push to your `origin` GitHub repository (`main` branch) and import the repo in [Vercel](https://vercel.com/). `vercel.json` is already configured with:
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
