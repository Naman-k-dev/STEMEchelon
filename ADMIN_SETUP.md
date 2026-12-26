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

> **Security note:** Only public Firebase web app config belongs in `config.js`. **Never commit service account JSON files, private keys, or admin SDK credentials.** Leave `firebase: null` if you want standalone Local Preview Mode.

---

## 2. Enable Google Sign-In & Authorized Domains
1. In Firebase Console, open **Build → Authentication → Sign-in method**.
2. Enable **Google** (set a project support email and save).
   - **Workspace fallback (`@pwioi.com`):** If your Google Workspace administrator restricts third-party OAuth popups for `@pwioi.com`, you can verify in Google Workspace / OAuth Consent Screen, or enable **Email/Password** in Firebase Authentication → Sign-in method. Note that `firestore.rules` strictly requires `request.auth.token.email_verified == true` for every signed-in user.
3. Open **Authentication → Settings → Authorized domains** and add all of these domains:
   - `localhost`
   - `127.0.0.1`
   - `stemechelon.vercel.app`
   - *(Plus any new Vercel domain generated when you deploy `krishnasahu456/StemEchelon`.)*

---

## 3. Bootstrap Your First `main_admin` Document in Firestore
Because `firestore.rules` blocks self-escalation and requires an existing `main_admin` to manage roles, create the initial owner document **once** in Firebase Console:

1. Open **Build → Firestore Database → Create database** (choose **Production mode** and your nearest region).
2. Start a collection named **`accessControl`**.
3. Set the **Document ID** to: `krishna.sahu.sot25@pwioi.com`
4. Add these exact fields:
   - `email` (`string`): `krishna.sahu.sot25@pwioi.com`
   - `displayName` (`string`): `Krishna Sahu`
   - `role` (`string`): `main_admin`
   - `preset` (`string`): `Owner`
   - `active` (`boolean`): `true`
   - `permissions` (`map`): `{}` *(empty map is valid — `main_admin` has full access enforced by `firestore.rules`)*

> **Once you sign in with `krishna.sahu.sot25@pwioi.com`**, open **`/#/admin` → Access & Members** to add, promote, suspend, revoke, or assign custom granular permissions for **all other admins and members** directly from the Admin Studio UI — you will never need to touch Firestore Console for user management again.

---

## 4. Deploy `firestore.rules`
Choose **either** option (do **not** deploy Firebase Hosting):

### Option A: Firebase Console (Quickest)
1. Open **Firestore Database → Rules** in Firebase Console.
2. Paste the full contents of `firestore.rules` from this repo and click **Publish**.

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
Firestore handles two equality (`==`) filters with automatic single-field indexes in most projects. If you ever see an index link in the browser console:
1. Click the link directly, **or** go to **Firestore Database → Indexes → Composite → Add index**.
2. Collection: `entries` | Fields: `status` (`Ascending`), `hidden` (`Ascending`).

---

## 6. Local Testing & Shared Cloud Backend
1. Run the local server:
   ```bash
   npm start
   ```
2. Open **`http://127.0.0.1:8000/#/admin`** in your browser.
3. While `config.js` has `firebase: null`, you are in **Local Preview Mode** (safe for inspecting all tabs/editors/exports).
4. Once `config.js` contains your public Firebase Web Config, **both** `http://127.0.0.1:8000/#/admin` and `https://stemechelon.vercel.app/#/admin` connect to the exact same Firestore database and Auth users.

---

## 7. Deploying to Vercel
Push to `origin` (`https://github.com/krishnasahu456/StemEchelon.git`, branch `main`) and import the repository in [Vercel](https://vercel.com/). `vercel.json` is already configured with:
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
