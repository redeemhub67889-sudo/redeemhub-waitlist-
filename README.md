# REDEEMHUB VIP ACCESS

Exclusive VIP waitlist application for **REDEEMHUB** — featuring an interactive Neo-Brutalist landing page with Sparky mascot, instant atomic sequential VIP queue assignment, live launch countdown / download & early access reveal, and an Admin Console.

## Dual-Mode Architecture (Works on GitHub Pages & Node.js Hosts)

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Motion (`motion/react`), Lucide icons, Vite.
- **Static Hosting Mode (GitHub Pages / Vercel / Netlify)**: Automatically uses Firebase Cloud Firestore + Google Auth (`redeemhub67889@gmail.com` for Admin Console) when no Node backend is present.
- **Full-Stack Node Mode (Render / Railway / VPS / AI Studio)**: Express (`server.ts`) with SQLite (`node:sqlite` + WAL mode) and optional Cloud Firestore sync.

## Deploying via GitHub Sync (GitHub Pages)

1. Sync this project to your GitHub repository.
2. In your GitHub repository, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push to `main` (or trigger **Deploy REDEEMHUB to GitHub Pages** manually in the **Actions** tab).
4. **Important for Firebase Auth (Admin Sign-In at `/admin`)**: Add your GitHub Pages domain (`<your-username>.github.io`) to **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In works on your live GitHub Pages URL.

## Deploying Full-Stack Node.js (Optional)

```bash
npm install
npm run build
npm start
```

Configure `.env` from `.env.example` (`ADMIN_PASSCODE`, optional `SQLITE_DB_PATH`) when hosting the Node server.

## Testing

Run the automated backend integration and concurrency test suite:

```bash
npx tsx tests/verify-backend.ts
```

