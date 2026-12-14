import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore/lite';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  AdminRegistrationRow,
  AdminSettings,
  PublicSettings,
  VipMemberData,
} from './types/waitlist';

const app = initializeApp(firebaseConfig);
export const db: Firestore = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const PRIMARY_ADMIN_EMAIL = 'redeemhub67889@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDoc(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('the client is offline') ||
        error.message.includes('not found') ||
        error.message.includes('API key not valid'))
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function formatVipQueueNumber(queueNumber: number): string {
  if (!Number.isFinite(queueNumber) || queueNumber <= 0) return 'CONFIRMED';
  return `#${String(Math.floor(queueNumber)).padStart(4, '0')}`;
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const encoded = new TextEncoder().encode(input);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // Fallback pure-JS SHA-256 when WebCrypto subtle is unavailable in non-HTTPS contexts
  const bytes = new TextEncoder().encode(input);
  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const h = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const bitLen = bytes.length * 8;
  const padLen = ((bytes.length + 8) >> 6) * 64 + 64;
  const padded = new Uint8Array(padLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padLen - 4, bitLen >>> 0, false);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
  const w = new Uint32Array(64);
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));

  for (let i = 0; i < padLen; i += 64) {
    for (let j = 0; j < 16; j++) w[j] = view.getUint32(i + j * 4, false);
    for (let j = 16; j < 64; j++) {
      const s0 = rotr(7, w[j - 15]) ^ rotr(18, w[j - 15]) ^ (w[j - 15] >>> 3);
      const s1 = rotr(17, w[j - 2]) ^ rotr(19, w[j - 2]) ^ (w[j - 2] >>> 10);
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let j = 0; j < 64; j++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (hh + S1 + ch + k[j] + w[j]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }
  return h.map((val) => val.toString(16).padStart(8, '0')).join('');
}

export async function signInWithGooglePopup(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function isAdminGoogleUser(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email?.trim().toLowerCase() === PRIMARY_ADMIN_EMAIL) return true;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export async function fetchWaitlistCountFromFirestore(): Promise<number> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'waitlist_meta'));
    if (!snap.exists()) return 0;
    const total = Number(snap.data().totalCount || 0);
    return Number.isFinite(total) && total > 0 ? total : 0;
  } catch {
    return 0;
  }
}

export async function fetchLaunchSettingsFromFirestore(): Promise<Partial<PublicSettings> | null> {
  const path = 'settings/launch';
  try {
    const snap = await getDoc(doc(db, 'settings', 'launch'));
    if (!snap.exists()) return null;
    const data = snap.data();
    const launchDate = typeof data.launchDate === 'string' && data.launchDate ? data.launchDate : null;
    const launchStatus = typeof data.launchStatus === 'string' ? data.launchStatus : 'COMING SOON';
    const earlyAccessEnabled = typeof data.earlyAccessEnabled === 'boolean' ? data.earlyAccessEnabled : false;
    const statusNorm = launchStatus.trim().toUpperCase();
    const dateArrived = launchDate ? !Number.isNaN(new Date(launchDate).getTime()) && new Date(launchDate).getTime() <= Date.now() : false;
    const isLaunched = earlyAccessEnabled || statusNorm === 'LAUNCH LIVE' || statusNorm === 'LIVE' || statusNorm === 'LAUNCHED' || dateArrived;

    return {
      websiteTitle: typeof data.websiteTitle === 'string' ? data.websiteTitle : 'REDEEMHUB VIP ACCESS',
      announcementText: typeof data.announcementText === 'string' ? data.announcementText : '',
      tickerText:
        typeof data.tickerText === 'string' && data.tickerText.trim()
          ? data.tickerText
          : 'We provide the download link and early access code once the app launches. Thank you.',
      launchDate,
      launchStatus,
      isLaunched,
      earlyAccessCode: isLaunched && typeof data.earlyAccessCode === 'string' ? data.earlyAccessCode : '',
      downloadUrl: isLaunched && typeof data.downloadUrl === 'string' ? data.downloadUrl : '',
      waitlistEnabled: typeof data.waitlistEnabled === 'boolean' ? data.waitlistEnabled : true,
      contactEmail: typeof data.contactEmail === 'string' ? data.contactEmail : PRIMARY_ADMIN_EMAIL,
      socialLinks: {
        x: typeof data.socialX === 'string' ? data.socialX : '',
        discord: typeof data.socialDiscord === 'string' ? data.socialDiscord : '',
        instagram: typeof data.socialInstagram === 'string' ? data.socialInstagram : '',
        telegram: typeof data.socialTelegram === 'string' ? data.socialTelegram : '',
      },
    };
  } catch (error) {
    // Only escalate permission errors; ignore unavailable when offline
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.GET, path);
    }
    return null;
  }
}

export async function fetchAdminLaunchSettingsFromFirestore(): Promise<AdminSettings | null> {
  const path = 'settings/launch';
  try {
    const snap = await getDoc(doc(db, 'settings', 'launch'));
    if (!snap.exists()) return null;
    const data = snap.data();
    const launchDate = typeof data.launchDate === 'string' && data.launchDate ? data.launchDate : null;
    const launchStatus = typeof data.launchStatus === 'string' ? data.launchStatus : 'COMING SOON';
    const earlyAccessEnabled = typeof data.earlyAccessEnabled === 'boolean' ? data.earlyAccessEnabled : false;
    const statusNorm = launchStatus.trim().toUpperCase();
    const dateArrived = launchDate ? !Number.isNaN(new Date(launchDate).getTime()) && new Date(launchDate).getTime() <= Date.now() : false;
    const isLaunched = earlyAccessEnabled || statusNorm === 'LAUNCH LIVE' || statusNorm === 'LIVE' || statusNorm === 'LAUNCHED' || dateArrived;
    const updatedAtRaw = data.updatedAt as { toDate?: () => Date } | undefined;

    return {
      launchDate,
      launchStatus,
      websiteTitle: typeof data.websiteTitle === 'string' ? data.websiteTitle : 'REDEEMHUB VIP ACCESS',
      announcementText: typeof data.announcementText === 'string' ? data.announcementText : '',
      tickerText:
        typeof data.tickerText === 'string' && data.tickerText.trim()
          ? data.tickerText
          : 'We provide the download link and early access code once the app launches. Thank you.',
      earlyAccessCode: typeof data.earlyAccessCode === 'string' ? data.earlyAccessCode : '',
      downloadUrl: typeof data.downloadUrl === 'string' ? data.downloadUrl : '',
      earlyAccessEnabled,
      isLaunched,
      waitlistEnabled: typeof data.waitlistEnabled === 'boolean' ? data.waitlistEnabled : true,
      contactEmail: typeof data.contactEmail === 'string' ? data.contactEmail : PRIMARY_ADMIN_EMAIL,
      socialLinks: {
        x: typeof data.socialX === 'string' ? data.socialX : '',
        discord: typeof data.socialDiscord === 'string' ? data.socialDiscord : '',
        instagram: typeof data.socialInstagram === 'string' ? data.socialInstagram : '',
        telegram: typeof data.socialTelegram === 'string' ? data.socialTelegram : '',
      },
      updatedAt: updatedAtRaw?.toDate?.()?.toISOString?.() || new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveLaunchSettingsToFirestore(settings: {
  websiteTitle: string;
  announcementText: string;
  tickerText: string;
  earlyAccessCode: string;
  downloadUrl: string;
  earlyAccessEnabled: boolean;
  isLaunched: boolean;
  launchDate: string | null;
  launchStatus: string;
  waitlistEnabled: boolean;
  contactEmail: string;
  socialLinks: {
    x: string;
    discord: string;
    instagram: string;
    telegram: string;
  };
}): Promise<void> {
  const path = 'settings/launch';
  const hasScheduleOrLaunch = settings.isLaunched || Boolean(settings.launchDate);
  try {
    await setDoc(doc(db, 'settings', 'launch'), {
      websiteTitle: settings.websiteTitle.trim().slice(0, 100) || 'REDEEMHUB VIP ACCESS',
      announcementText: settings.announcementText.trim().slice(0, 320),
      tickerText:
        settings.tickerText.trim().slice(0, 320) ||
        'We provide the download link and early access code once the app launches. Thank you.',
      earlyAccessCode: hasScheduleOrLaunch ? settings.earlyAccessCode.trim().slice(0, 80) : '',
      downloadUrl: hasScheduleOrLaunch ? settings.downloadUrl.trim().slice(0, 320) : '',
      earlyAccessEnabled: Boolean(settings.earlyAccessEnabled),
      launchDate: (settings.launchDate ?? '').slice(0, 64),
      launchStatus: settings.launchStatus.trim().slice(0, 40) || 'COMING SOON',
      waitlistEnabled: Boolean(settings.waitlistEnabled),
      contactEmail: settings.contactEmail.trim().slice(0, 120) || PRIMARY_ADMIN_EMAIL,
      socialX: (settings.socialLinks.x || '').trim().slice(0, 200),
      socialDiscord: (settings.socialLinks.discord || '').trim().slice(0, 200),
      socialInstagram: (settings.socialLinks.instagram || '').trim().slice(0, 200),
      socialTelegram: (settings.socialLinks.telegram || '').trim().slice(0, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function joinWaitlistViaFirestore(
  rawEmail: string
): Promise<{ alreadyRegistered: boolean; vip: VipMemberData }> {
  const email = rawEmail.trim().toLowerCase().slice(0, 254);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Please enter a valid email address.');
  }

  const launchSnap = await getDoc(doc(db, 'settings', 'launch')).catch(() => null);
  if (launchSnap?.exists() && launchSnap.data().waitlistEnabled === false) {
    throw new Error('New VIP waitlist registrations are currently paused by the administrator.');
  }

  const entryId = await sha256Hex(email);
  const nowIso = new Date().toISOString();

  for (let attempt = 0; attempt < 3; attempt++) {
    const metaRef = doc(db, 'settings', 'waitlist_meta');
    const metaSnap = await getDoc(metaRef);
    const currentCount = metaSnap.exists() ? Math.max(0, Number(metaSnap.data().totalCount || 0)) : 0;
    const nextQueue = currentCount + 1;
    const formatted = formatVipQueueNumber(nextQueue);

    const batch = writeBatch(db);
    batch.set(metaRef, {
      totalCount: nextQueue,
      lastEntryId: entryId,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'waitlist_entries', entryId), {
      email,
      queueNumber: nextQueue,
      formattedQueueNumber: formatted,
      status: 'active',
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      return {
        alreadyRegistered: false,
        vip: {
          email,
          queueNumber: nextQueue,
          formattedQueueNumber: formatted,
          verificationStatus: 'verified',
          status: 'active',
          createdAt: nowIso,
          verifiedAt: nowIso,
        },
      };
    } catch (error) {
      const latestMeta = await getDoc(metaRef).catch(() => null);
      const latestCount = latestMeta?.exists() ? Number(latestMeta.data().totalCount || 0) : 0;
      if (latestCount !== currentCount && attempt < 2) {
        continue;
      }

      const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
      if (msg.includes('permission') || msg.includes('already-exists') || msg.includes('already exists')) {
        return {
          alreadyRegistered: true,
          vip: {
            email,
            queueNumber: 0,
            formattedQueueNumber: 'CONFIRMED',
            verificationStatus: 'verified',
            status: 'active',
            createdAt: nowIso,
            verifiedAt: nowIso,
          },
        };
      }

      handleFirestoreError(error, OperationType.WRITE, `waitlist_entries/${entryId}`);
    }
  }

  throw new Error('Waitlist traffic is high right now. Please try submitting again.');
}

export async function listWaitlistEntriesFromFirestore(): Promise<AdminRegistrationRow[]> {
  const path = 'waitlist_entries';
  try {
    const q = query(
      collection(db, path),
      where('queueNumber', '>=', 1),
      orderBy('queueNumber', 'desc'),
      limit(500)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => {
      const data = d.data();
      const createdRaw = data.createdAt as { toDate?: () => Date } | undefined;
      const queueNum = Number(data.queueNumber || 0);
      return {
        email: String(data.email || ''),
        queue_number: queueNum,
        formatted_queue_number: String(data.formattedQueueNumber || formatVipQueueNumber(queueNum)),
        status: String(data.status || 'active'),
        created_at: createdRaw?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveVipPassToFirestore(
  user: User,
  vip: VipMemberData
): Promise<void> {
  const path = `vip_passes/${user.uid}`;
  try {
    const ref = doc(db, 'vip_passes', user.uid);
    const existing = await getDoc(ref);
    await setDoc(
      ref,
      {
        ownerId: user.uid,
        email: vip.email.trim().toLowerCase().slice(0, 254),
        queueNumber: Math.max(1, Math.floor(vip.queueNumber || 1)),
        formattedQueueNumber:
          vip.formattedQueueNumber.startsWith('#') ? vip.formattedQueueNumber.slice(0, 16) : '#0001',
        status: vip.status === 'invited' || vip.status === 'waitlisted' ? vip.status : 'active',
        verifiedAt: (vip.verifiedAt || new Date().toISOString()).slice(0, 64),
        createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchMyVipPassFromFirestore(uid: string): Promise<VipMemberData | null> {
  const path = `vip_passes/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'vip_passes', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      email: String(data.email || ''),
      queueNumber: Number(data.queueNumber || 0),
      formattedQueueNumber: String(data.formattedQueueNumber || '#0000'),
      verificationStatus: 'verified',
      status: String(data.status || 'active'),
      createdAt: String(data.verifiedAt || new Date().toISOString()),
      verifiedAt: String(data.verifiedAt || new Date().toISOString()),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function listVipPassesFromFirestore(): Promise<VipMemberData[]> {
  const path = 'vip_passes';
  try {
    const q = query(collection(db, path), limit(100));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => {
      const data = d.data();
      return {
        email: String(data.email || ''),
        queueNumber: Number(data.queueNumber || 0),
        formattedQueueNumber: String(data.formattedQueueNumber || '#0000'),
        verificationStatus: 'verified',
        status: String(data.status || 'active'),
        createdAt: String(data.verifiedAt || ''),
        verifiedAt: String(data.verifiedAt || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
