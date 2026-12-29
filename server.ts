import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import multer from 'multer';
import { GoogleGenAI } from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { SAMPLE_DUEL_PACKS } from './src/data/sampleDuelQuestions';

// Load Firebase project ID from config
const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
const FIREBASE_PROJECT_ID: string = firebaseConfig.projectId;
const FIREBASE_DATABASE_ID: string = firebaseConfig.firestoreDatabaseId || '(default)';
const ADMIN_EMAIL = 'mrsafarovv008@gmail.com';
const GAME_SECRET = process.env.GAME_SECRET || crypto.randomBytes(32).toString('hex');

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'runtime-store.json');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });

// ---------- Types ----------
type Difficulty = 'easy' | 'medium' | 'hard' | 'very_hard';
type GameType = 'quick_calc' | 'equation' | 'logic';
type UserRole = 'student' | 'teacher' | 'admin';
type MathTopic = 'Algebra' | 'Geometriya' | 'Mantiq' | 'Trigonometriya' | 'Ehtimollik';

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture?: string;
}

interface InternalQuestion {
  prompt: string;
  latex?: string;
  options: number[];
  answer: number;
  explanation?: string;
}

interface StoredDuelQuestion {
  id: string;
  prompt: string;
  latex?: string;
  expression?: string;
  options: number[];
  answer: number;
  explanation?: string;
  source: 'teacher' | 'ai';
  verificationStatus: 'verified' | 'suspicious';
  verificationNote?: string;
  approved: boolean;
}

interface TeacherDuelRoomRecord {
  joinCode: string;
  setId: string;
  title: string;
  groupName: string;
  topic: MathTopic;
  difficulty: Difficulty;
  questionTimeSec: number;
  teacherId: string;
  teacherName: string;
  source: 'teacher' | 'ai' | 'mixed';
  questions: InternalQuestion[];
  status: 'open' | 'closed';
  isSample?: boolean;
  createdAt: string;
}

interface GameSession {
  sessionId: string;
  uid: string;
  displayName: string;
  grade: number;
  gameType: GameType;
  difficulty: Difficulty;
  questions: InternalQuestion[];
  currentIndex: number;
  score: number;
  correctCount: number;
  combo: number;
  startedAt: number;
  lastAnswerAt: number;
  durationSec: number;
  finished: boolean;
}

interface DailyChallengeRecord {
  lastDate: string;
  streak: number;
  bestScore: number;
  lastScore?: number;
  completedDates: string[];
}

interface DailySession {
  sessionId: string;
  uid: string;
  displayName: string;
  grade: number;
  date: string;
  questions: InternalQuestion[];
  currentIndex: number;
  correctCount: number;
  score: number;
  startedAt: number;
  lastAnswerAt: number;
  durationSec: number;
  practiceOnly: boolean;
  finished: boolean;
}

interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  recipientId: string;
  text: string;
  createdAt: string;
}

interface LeaderboardRecord {
  uid: string;
  displayName: string;
  grade: number;
  role: UserRole;
  photoURL?: string;
  points: number;
  weeklyPoints: number;
  streak: number;
  tier: 'Bronza' | 'Kumush' | 'Oltin' | 'Olmos';
  gameScores: {
    quick_calc: number;
    equation: number;
    logic: number;
    duel: number;
  };
}

// ---------- Stage 7: Admin, Premium & Billing Types ----------
type FeatureKey =
  | 'ai_tutor'
  | 'lesson_practice'
  | 'video_lessons'
  | 'assignments_upload'
  | 'duel_1v1'
  | 'teacher_duel_ai'
  | 'qa_images';

type FeatureAccessMode = 'free' | 'premium';

const ALL_FEATURE_KEYS: FeatureKey[] = [
  'ai_tutor',
  'lesson_practice',
  'video_lessons',
  'assignments_upload',
  'duel_1v1',
  'teacher_duel_ai',
  'qa_images',
];

interface PlatformConfig {
  freePeriodEnabled: boolean;
  freePeriodLabel: string;
  featureAccess: Record<FeatureKey, FeatureAccessMode>;
  updatedAt?: string;
}

interface SubscriptionPlan {
  id: string;
  name: string;
  priceUzs: number;
  durationDays: number;
  discountPercent: number;
  description?: string;
  active: boolean;
  createdAt?: string;
}

interface PromoCode {
  id: string;
  code: string;
  discountPercent: number;
  maxUses: number;
  usedCount: number;
  expiresAt?: string;
  active: boolean;
  createdAt?: string;
}

interface UserSubscription {
  uid: string;
  displayName?: string;
  planId: string;
  planName: string;
  status: 'active' | 'expired' | 'revoked';
  startedAt: string;
  expiresAt: string;
  grantedBy: 'payment' | 'admin';
  lastPaymentId?: string;
  expiryReminderSentAt?: string;
}

interface PaymentRecord {
  id: string;
  orderId: string;
  uid: string;
  userName: string;
  planId: string;
  planName: string;
  provider: 'payme' | 'click' | 'manual';
  mode: 'test' | 'live';
  baseAmountUzs: number;
  discountPercent: number;
  promoCode?: string;
  finalAmountUzs: number;
  status: 'pending' | 'paid' | 'failed' | 'cancelled';
  externalTxId?: string;
  createdAt: string;
  paidAt?: string;
}

interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: 'admin' | 'system' | 'user';
  action: string;
  targetType:
    | 'config'
    | 'plan'
    | 'promo'
    | 'subscription'
    | 'payment'
    | 'admin'
    | 'user'
    | 'teacher'
    | 'report'
    | 'lesson'
    | 'comment';
  targetId?: string;
  details: string;
  createdAt: string;
}

const DEFAULT_FEATURE_ACCESS: Record<FeatureKey, FeatureAccessMode> = {
  ai_tutor: 'premium',
  lesson_practice: 'premium',
  video_lessons: 'free',
  assignments_upload: 'free',
  duel_1v1: 'free',
  teacher_duel_ai: 'premium',
  qa_images: 'free',
};

const DEFAULT_PLANS: SubscriptionPlan[] = [
  {
    id: 'plan_monthly',
    name: 'Oylik',
    priceUzs: 49000,
    durationDays: 30,
    discountPercent: 0,
    description: "Barcha premium imkoniyatlar 30 kun davomida",
    active: true,
    createdAt: '2026-12-27T00:00:00.000Z',
  },
  {
    id: 'plan_quarterly',
    name: 'Choraklik',
    priceUzs: 129000,
    durationDays: 90,
    discountPercent: 12,
    description: "90 kun — maktab choragi uchun eng qulay tarif",
    active: true,
    createdAt: '2026-12-27T00:00:00.000Z',
  },
  {
    id: 'plan_yearly',
    name: 'Yillik',
    priceUzs: 399000,
    durationDays: 365,
    discountPercent: 32,
    description: "365 kun — eng katta chegirma bilan yillik obuna",
    active: true,
    createdAt: '2026-12-27T00:00:00.000Z',
  },
];

const DEFAULT_PROMO_CODES: PromoCode[] = [
  {
    id: 'promo_hisob10',
    code: 'HISOB10',
    discountPercent: 10,
    maxUses: 500,
    usedCount: 0,
    active: true,
    createdAt: '2026-12-27T00:00:00.000Z',
  },
];

interface UploadMeta {
  ownerUid: string;
  kind: 'submission' | 'qa';
  mime: string;
  createdAt: string;
}

interface RuntimeStore {
  chatMessages: ChatMessage[];
  leaderboard: Record<string, LeaderboardRecord>;
  duelRooms: Record<string, TeacherDuelRoomRecord>;
  aiTutorUsage: Record<string, { date: string; count: number }>;
  adminUids: string[];
  platformConfig: PlatformConfig;
  plans: SubscriptionPlan[];
  promoCodes: PromoCode[];
  subscriptions: Record<string, UserSubscription>;
  payments: PaymentRecord[];
  auditLogs: AuditLogRecord[];
  demoDataRemoved: boolean;
  completedLessons: Record<string, string[]>;
  uploadsMeta: Record<string, UploadMeta>;
  dailyChallenges: Record<string, DailyChallengeRecord>;
}

const DEFAULT_STORE: RuntimeStore = {
  chatMessages: [
    {
      id: 'welcome_msg_1',
      roomId: 'demo_room',
      senderId: 'teacher_jamshid',
      senderName: 'Jamshid Karimov',
      senderRole: 'teacher',
      recipientId: 'student_aziza',
      text: 'Assalomu alaykum! Kvadrat tenglamalar bo\'yicha savolingiz bo\'lsa, shu yerda yozishingiz mumkin.',
      createdAt: '2026-12-27T10:00:00.000Z',
    },
  ],
  leaderboard: {
    teacher_jamshid: {
      uid: 'teacher_jamshid',
      displayName: 'Jamshid Karimov',
      grade: 9,
      role: 'teacher',
      photoURL: '/src/assets/images/teacher_portrait_uz_1798554547304.jpg',
      points: 4120,
      weeklyPoints: 580,
      streak: 24,
      tier: 'Olmos',
      gameScores: { quick_calc: 840, equation: 960, logic: 720, duel: 540 },
    },
    teacher_nilufar: {
      uid: 'teacher_nilufar',
      displayName: 'Nilufar Rahimova',
      grade: 8,
      role: 'teacher',
      points: 3680,
      weeklyPoints: 410,
      streak: 18,
      tier: 'Olmos',
      gameScores: { quick_calc: 710, equation: 820, logic: 890, duel: 420 },
    },
    student_aziza: {
      uid: 'student_aziza',
      displayName: 'Aziza Toshmatova',
      grade: 9,
      role: 'student',
      points: 2840,
      weeklyPoints: 460,
      streak: 14,
      tier: 'Oltin',
      gameScores: { quick_calc: 680, equation: 740, logic: 610, duel: 390 },
    },
    student_bekzod: {
      uid: 'student_bekzod',
      displayName: 'Bekzod Alimov',
      grade: 8,
      role: 'student',
      points: 1920,
      weeklyPoints: 340,
      streak: 9,
      tier: 'Oltin',
      gameScores: { quick_calc: 520, equation: 580, logic: 430, duel: 260 },
    },
    student_malika: {
      uid: 'student_malika',
      displayName: 'Malika Qodirova',
      grade: 7,
      role: 'student',
      points: 1180,
      weeklyPoints: 295,
      streak: 6,
      tier: 'Kumush',
      gameScores: { quick_calc: 410, equation: 350, logic: 380, duel: 180 },
    },
    student_sardor: {
      uid: 'student_sardor',
      displayName: 'Sardor Nurmatov',
      grade: 10,
      role: 'student',
      points: 860,
      weeklyPoints: 210,
      streak: 4,
      tier: 'Kumush',
      gameScores: { quick_calc: 320, equation: 290, logic: 240, duel: 110 },
    },
  },
  duelRooms: {},
  aiTutorUsage: {},
  adminUids: [],
  platformConfig: {
    freePeriodEnabled: true,
    freePeriodLabel: "Tekin davr faol — barcha funksiyalar hozircha hamma uchun ochiq!",
    featureAccess: { ...DEFAULT_FEATURE_ACCESS },
  },
  plans: DEFAULT_PLANS,
  promoCodes: DEFAULT_PROMO_CODES,
  subscriptions: {},
  payments: [],
  auditLogs: [],
  demoDataRemoved: false,
  completedLessons: {},
  uploadsMeta: {},
  dailyChallenges: {},
};

function loadStore(): RuntimeStore {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8'));
      const loadedFeatures = parsed.platformConfig?.featureAccess && typeof parsed.platformConfig.featureAccess === 'object'
        ? parsed.platformConfig.featureAccess
        : {};
      const mergedFeatures: Record<FeatureKey, FeatureAccessMode> = { ...DEFAULT_FEATURE_ACCESS };
      for (const k of ALL_FEATURE_KEYS) {
        if (loadedFeatures[k] === 'free' || loadedFeatures[k] === 'premium') {
          mergedFeatures[k] = loadedFeatures[k];
        }
      }
      return {
        chatMessages: Array.isArray(parsed.chatMessages) ? parsed.chatMessages : DEFAULT_STORE.chatMessages,
        leaderboard: parsed.leaderboard && typeof parsed.leaderboard === 'object' ? parsed.leaderboard : DEFAULT_STORE.leaderboard,
        duelRooms: parsed.duelRooms && typeof parsed.duelRooms === 'object' ? parsed.duelRooms : {},
        aiTutorUsage: parsed.aiTutorUsage && typeof parsed.aiTutorUsage === 'object' ? parsed.aiTutorUsage : {},
        adminUids: Array.isArray(parsed.adminUids)
          ? parsed.adminUids.filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0)
          : [],
        platformConfig: {
          freePeriodEnabled:
            typeof parsed.platformConfig?.freePeriodEnabled === 'boolean'
              ? parsed.platformConfig.freePeriodEnabled
              : true,
          freePeriodLabel:
            typeof parsed.platformConfig?.freePeriodLabel === 'string' && parsed.platformConfig.freePeriodLabel.trim()
              ? parsed.platformConfig.freePeriodLabel.trim().slice(0, 160)
              : DEFAULT_STORE.platformConfig.freePeriodLabel,
          featureAccess: mergedFeatures,
          updatedAt: typeof parsed.platformConfig?.updatedAt === 'string' ? parsed.platformConfig.updatedAt : undefined,
        },
        plans: Array.isArray(parsed.plans) && parsed.plans.length > 0 ? parsed.plans : structuredClone(DEFAULT_PLANS),
        promoCodes: Array.isArray(parsed.promoCodes) ? parsed.promoCodes : structuredClone(DEFAULT_PROMO_CODES),
        subscriptions: parsed.subscriptions && typeof parsed.subscriptions === 'object' ? parsed.subscriptions : {},
        payments: Array.isArray(parsed.payments) ? parsed.payments : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        demoDataRemoved: Boolean(parsed.demoDataRemoved),
        completedLessons:
          parsed.completedLessons && typeof parsed.completedLessons === 'object' ? parsed.completedLessons : {},
        uploadsMeta: parsed.uploadsMeta && typeof parsed.uploadsMeta === 'object' ? parsed.uploadsMeta : {},
        dailyChallenges:
          parsed.dailyChallenges && typeof parsed.dailyChallenges === 'object' ? parsed.dailyChallenges : {},
      };
    }
  } catch (err) {
    console.error('Failed to read runtime store:', err);
  }
  return structuredClone(DEFAULT_STORE);
}

let store: RuntimeStore = loadStore();

function saveStore() {
  try {
    const tmp = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf-8');
    fs.renameSync(tmp, STORE_FILE);
  } catch (err) {
    console.error('Failed to save runtime store:', err);
  }
}

function ensureSampleDuelRooms(): number {
  if (store.demoDataRemoved) return 0;
  let added = 0;
  const now = new Date().toISOString();
  for (const pack of SAMPLE_DUEL_PACKS) {
    if (!store.duelRooms[pack.joinCode]) {
      store.duelRooms[pack.joinCode] = {
        joinCode: pack.joinCode,
        setId: pack.setId,
        title: pack.title,
        groupName: pack.groupName,
        topic: pack.topic,
        difficulty: pack.difficulty,
        questionTimeSec: pack.questionTimeSec,
        teacherId: pack.teacherId,
        teacherName: pack.teacherName,
        source: 'teacher',
        questions: pack.questions.map((q) => ({
          prompt: q.prompt,
          latex: q.latex,
          options: [...q.options],
          answer: q.answer,
          explanation: q.explanation,
        })),
        status: 'open',
        isSample: true,
        createdAt: now,
      };
      added += 1;
    }
  }
  return added;
}

if (ensureSampleDuelRooms() > 0) {
  saveStore();
}

function getTier(points: number): 'Bronza' | 'Kumush' | 'Oltin' | 'Olmos' {
  if (points >= 3500) return 'Olmos';
  if (points >= 1500) return 'Oltin';
  if (points >= 500) return 'Kumush';
  return 'Bronza';
}

function addVerifiedPoints(
  uid: string,
  displayName: string,
  gameType: keyof LeaderboardRecord['gameScores'],
  points: number,
  grade = 8,
  role: UserRole = 'student',
  photoURL?: string,
) {
  const existing = store.leaderboard[uid];
  if (!existing) {
    store.leaderboard[uid] = {
      uid,
      displayName: displayName.slice(0, 80),
      grade,
      role,
      photoURL,
      points,
      weeklyPoints: points,
      streak: 1,
      tier: getTier(points),
      gameScores: {
        quick_calc: gameType === 'quick_calc' ? points : 0,
        equation: gameType === 'equation' ? points : 0,
        logic: gameType === 'logic' ? points : 0,
        duel: gameType === 'duel' ? points : 0,
      },
    };
  } else {
    existing.displayName = displayName.slice(0, 80) || existing.displayName;
    if (photoURL) existing.photoURL = photoURL;
    existing.points += points;
    existing.weeklyPoints += points;
    existing.gameScores[gameType] = (existing.gameScores[gameType] || 0) + points;
    existing.tier = getTier(existing.points);
  }
  saveStore();
}

// ---------- Firebase ID Token Verification (No IAM required) ----------
let cachedCerts: Record<string, string> = {};
let certsExpiry = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < certsExpiry && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!resp.ok) throw new Error('Failed to fetch Firebase public certificates');
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpiry = Date.now() + maxAgeSec * 1000;
  return cachedCerts;
}

function base64UrlDecode(str: string): Buffer {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded, 'base64');
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedUser | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const header = JSON.parse(base64UrlDecode(parts[0]).toString('utf-8'));
    const payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf-8'));
    if (header.alg !== 'RS256' || !header.kid) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (typeof payload.sub !== 'string' || !payload.sub) return null;

    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const sig = base64UrlDecode(parts[2]);
    const valid = verifier.verify(cert, sig);
    if (!valid) return null;

    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : '',
      emailVerified: Boolean(payload.email_verified),
      name: typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : 'Foydalanuvchi',
      picture: typeof payload.picture === 'string' ? payload.picture : undefined,
    };
  } catch {
    return null;
  }
}

async function requireAuth(
  req: express.Request & { user?: VerifiedUser },
  res: express.Response,
  next: express.NextFunction,
) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Avval tizimga kiring.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const user = await verifyFirebaseIdToken(token);
  if (!user) {
    res.status(401).json({ error: 'Kirish tokeni yaroqsiz yoki muddati tugagan.' });
    return;
  }
  req.user = user;
  next();
}

interface CallerFirestoreProfile {
  role: UserRole;
  teacherApproved: boolean;
  blocked: boolean;
  displayName: string;
}

async function fetchCallerFirestoreProfile(uid: string, idToken: string): Promise<CallerFirestoreProfile | null> {
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/users/${encodeURIComponent(uid)}`;
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!resp.ok) return null;
    const docData = (await resp.json()) as { fields?: Record<string, { stringValue?: string; booleanValue?: boolean }> };
    const fields = docData.fields || {};
    const rawRole = fields.role?.stringValue;
    const role: UserRole = rawRole === 'admin' || rawRole === 'teacher' ? rawRole : 'student';
    return {
      role,
      teacherApproved: Boolean(fields.teacherApproved?.booleanValue),
      blocked: Boolean(fields.blocked?.booleanValue),
      displayName: fields.displayName?.stringValue || 'Foydalanuvchi',
    };
  } catch {
    return null;
  }
}

// ---------- Server-Only Admin Rights & Billing Helpers ----------
const PAYMENT_MODE: 'test' | 'live' =
  (process.env.PAYMENT_MODE || 'test').toLowerCase() === 'live' ? 'live' : 'test';
const PAYME_MERCHANT_ID = process.env.PAYME_MERCHANT_ID || '';
const PAYME_SECRET_KEY = process.env.PAYME_SECRET_KEY || '';
const CLICK_MERCHANT_ID = process.env.CLICK_MERCHANT_ID || '';
const CLICK_SERVICE_ID = process.env.CLICK_SERVICE_ID || '';
const CLICK_SECRET_KEY = process.env.CLICK_SECRET_KEY || '';
const BILLING_SECRET = process.env.PAYMENT_TOKEN_SECRET || crypto.randomBytes(32).toString('hex');

function isRootServerAdmin(user: VerifiedUser): boolean {
  return Boolean(user.emailVerified && user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase());
}

function isServerAdmin(user: VerifiedUser): boolean {
  if (isRootServerAdmin(user)) return true;
  return store.adminUids.includes(user.uid);
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function appendAuditLog(entry: Omit<AuditLogRecord, 'id' | 'createdAt'>) {
  const rec: AuditLogRecord = {
    id: `log_${crypto.randomUUID().slice(0, 12)}`,
    ...entry,
    details: String(entry.details || '').slice(0, 400),
    createdAt: new Date().toISOString(),
  };
  store.auditLogs.unshift(rec);
  if (store.auditLogs.length > 500) {
    store.auditLogs = store.auditLogs.slice(0, 500);
  }
  saveStore();
}

function signTestOrderToken(orderId: string, uid: string): string {
  return crypto
    .createHmac('sha256', BILLING_SECRET)
    .update(`${orderId}:${uid}`)
    .digest('hex');
}

function verifyTestOrderToken(orderId: string, uid: string, token: string): boolean {
  if (!token) return false;
  const expected = signTestOrderToken(orderId, uid);
  return safeEqualText(expected, token);
}

function getEffectiveSubscription(uid: string): UserSubscription | null {
  const sub = store.subscriptions[uid];
  if (!sub) return null;
  if (sub.status === 'active' && Date.now() >= Date.parse(sub.expiresAt)) {
    sub.status = 'expired';
    appendAuditLog({
      actorUid: 'system',
      actorName: 'Tizim',
      actorRole: 'system',
      action: "Obuna muddati tugadi (Bepul tarifga o'tkazildi)",
      targetType: 'subscription',
      targetId: uid,
      details: `${sub.displayName || uid} — ${sub.planName}`,
    });
    sendToUser(uid, {
      type: 'notif:live',
      title: 'Premium muddati tugadi',
      body: "Hisobingiz bepul tarifga o'tkazildi. Premiumni qayta faollashtirishingiz mumkin.",
    });
    saveStore();
  }
  return sub;
}

function hasActivePremium(uid: string): boolean {
  const sub = getEffectiveSubscription(uid);
  return Boolean(sub && sub.status === 'active' && Date.now() < Date.parse(sub.expiresAt));
}

function hasFeatureAccess(uid: string, admin: boolean, key: FeatureKey): boolean {
  if (admin) return true;
  if (store.platformConfig.freePeriodEnabled) return true;
  if (store.platformConfig.featureAccess[key] === 'free') return true;
  return hasActivePremium(uid);
}

function computeUserAccessState(user: VerifiedUser) {
  const isRootAdmin = isRootServerAdmin(user);
  const isAdmin = isServerAdmin(user);
  const sub = getEffectiveSubscription(user.uid);
  const active = Boolean(sub && sub.status === 'active' && Date.now() < Date.parse(sub.expiresAt));
  let expiringSoonDays: number | null = null;
  if (active && sub) {
    const msLeft = Date.parse(sub.expiresAt) - Date.now();
    const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24));
    if (daysLeft >= 0 && daysLeft <= 3) {
      expiringSoonDays = daysLeft;
      if (!sub.expiryReminderSentAt) {
        sub.expiryReminderSentAt = new Date().toISOString();
        saveStore();
        sendToUser(user.uid, {
          type: 'notif:live',
          title: 'Premium tugashiga oz qoldi',
          body:
            daysLeft <= 0
              ? 'Obunangiz bugun tugaydi.'
              : `Obunangiz tugashiga ${daysLeft} kun qoldi.`,
        });
      }
    }
  }
  const accessMap = {} as Record<FeatureKey, boolean>;
  for (const k of ALL_FEATURE_KEYS) {
    accessMap[k] = hasFeatureAccess(user.uid, isAdmin, k);
  }
  return {
    uid: user.uid,
    isAdmin,
    isRootAdmin,
    freePeriodEnabled: store.platformConfig.freePeriodEnabled,
    freePeriodLabel: store.platformConfig.freePeriodLabel,
    featureAccess: { ...store.platformConfig.featureAccess },
    subscription: sub,
    hasActivePremium: active,
    accessMap,
    expiringSoonDays,
    paymentMode: PAYMENT_MODE,
  };
}

function sweepExpiredSubscriptions() {
  let changed = false;
  const now = Date.now();
  for (const [uid, sub] of Object.entries(store.subscriptions)) {
    if (sub.status !== 'active') continue;
    const expMs = Date.parse(sub.expiresAt);
    if (Number.isNaN(expMs)) continue;
    if (now >= expMs) {
      sub.status = 'expired';
      changed = true;
      store.auditLogs.unshift({
        id: `log_${crypto.randomUUID().slice(0, 12)}`,
        actorUid: 'system',
        actorName: 'Tizim',
        actorRole: 'system',
        action: "Obuna muddati tugadi (Bepul tarifga o'tkazildi)",
        targetType: 'subscription',
        targetId: uid,
        details: `${sub.displayName || uid} — ${sub.planName}`,
        createdAt: new Date().toISOString(),
      });
      sendToUser(uid, {
        type: 'notif:live',
        title: 'Premium muddati tugadi',
        body: "Hisobingiz bepul tarifga o'tkazildi.",
      });
    } else {
      const daysLeft = Math.ceil((expMs - now) / (1000 * 60 * 60 * 24));
      if (daysLeft <= 3 && !sub.expiryReminderSentAt) {
        sub.expiryReminderSentAt = new Date().toISOString();
        changed = true;
        sendToUser(uid, {
          type: 'notif:live',
          title: 'Premium tugashiga oz qoldi',
          body:
            daysLeft <= 0
              ? 'Obunangiz bugun tugaydi.'
              : `Obunangiz tugashiga ${daysLeft} kun qoldi.`,
        });
      }
    }
  }
  if (changed) {
    if (store.auditLogs.length > 500) store.auditLogs = store.auditLogs.slice(0, 500);
    saveStore();
  }
}

function activateSubscriptionForPayment(payment: PaymentRecord, durationDays: number) {
  const existing = getEffectiveSubscription(payment.uid);
  const now = Date.now();
  const baseMs =
    existing && existing.status === 'active' && Date.parse(existing.expiresAt) > now
      ? Date.parse(existing.expiresAt)
      : now;
  const expiresAt = new Date(baseMs + durationDays * 24 * 60 * 60 * 1000).toISOString();
  store.subscriptions[payment.uid] = {
    uid: payment.uid,
    displayName: payment.userName,
    planId: payment.planId,
    planName: payment.planName,
    status: 'active',
    startedAt: new Date(now).toISOString(),
    expiresAt,
    grantedBy: 'payment',
    lastPaymentId: payment.id,
  };
  saveStore();
  sendToUser(payment.uid, {
    type: 'notif:live',
    title: 'Premium faollashtirildi!',
    body: `${payment.planName} tarifi ${new Date(expiresAt).toLocaleDateString('uz-UZ')} gacha amal qiladi.`,
  });
}

function computePlanFinalPrice(plan: SubscriptionPlan, promo?: PromoCode | null): {
  baseAmountUzs: number;
  discountPercent: number;
  finalAmountUzs: number;
} {
  const baseAmountUzs = Math.max(0, Math.round(Number(plan.priceUzs) || 0));
  const planDisc = Math.min(90, Math.max(0, Number(plan.discountPercent) || 0));
  const promoDisc = promo ? Math.min(90, Math.max(0, Number(promo.discountPercent) || 0)) : 0;
  // Combine multiplicatively capped at 90% discount so price never goes negative or trivial accidentally
  const combinedKeep = (1 - planDisc / 100) * (1 - promoDisc / 100);
  const effectiveDiscount = Math.min(90, Math.round((1 - combinedKeep) * 100));
  const finalAmountUzs = Math.max(0, Math.round(baseAmountUzs * (1 - effectiveDiscount / 100)));
  return {
    baseAmountUzs,
    discountPercent: effectiveDiscount,
    finalAmountUzs,
  };
}

function findValidPromo(codeRaw: string): { promo: PromoCode | null; error?: string } {
  const code = String(codeRaw || '').trim().toUpperCase();
  if (!code) return { promo: null };
  const found = store.promoCodes.find((p) => p.code.toUpperCase() === code);
  if (!found || !found.active) {
    return { promo: null, error: 'Promokod topilmadi yoki faol emas.' };
  }
  if (found.expiresAt && Date.now() >= Date.parse(found.expiresAt)) {
    return { promo: null, error: 'Promokodning amal qilish muddati tugagan.' };
  }
  if (found.maxUses > 0 && found.usedCount >= found.maxUses) {
    return { promo: null, error: 'Promokod ishlatish limiti tugagan.' };
  }
  return { promo: found };
}

async function requireServerAdmin(
  req: express.Request & { user?: VerifiedUser },
  res: express.Response,
  next: express.NextFunction,
) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Avval tizimga kiring.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const user = await verifyFirebaseIdToken(token);
  if (!user) {
    res.status(401).json({ error: 'Kirish tokeni yaroqsiz yoki muddati tugagan.' });
    return;
  }
  if (!isServerAdmin(user)) {
    res.status(403).json({ error: "Bu bo'lim faqat server tasdiqlagan administratorlar uchun ochiq." });
    return;
  }
  req.user = user;
  next();
}

async function requireTeacherOrAdmin(
  req: express.Request & { user?: VerifiedUser; callerProfile?: CallerFirestoreProfile },
  res: express.Response,
  next: express.NextFunction,
) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Avval tizimga kiring.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const user = await verifyFirebaseIdToken(token);
  if (!user) {
    res.status(401).json({ error: 'Kirish tokeni yaroqsiz yoki muddati tugagan.' });
    return;
  }
  const adminOk = isServerAdmin(user);
  const profile = await fetchCallerFirestoreProfile(user.uid, token);
  if (adminOk) {
    req.user = user;
    req.callerProfile = profile || {
      role: 'admin',
      teacherApproved: true,
      blocked: false,
      displayName: user.name,
    };
    next();
    return;
  }
  if (!profile) {
    res.status(403).json({ error: "Foydalanuvchi profili tasdiqlanmadi. Qayta urinib ko'ring." });
    return;
  }
  if (profile.blocked) {
    res.status(403).json({ error: 'Hisobingiz bloklangan.' });
    return;
  }
  const allowed = profile.role === 'teacher' && profile.teacherApproved;
  if (!allowed) {
    res.status(403).json({ error: "Bu amal faqat tasdiqlangan o'qituvchilar va admin uchun ochiq." });
    return;
  }
  req.user = user;
  req.callerProfile = profile;
  next();
}

// ---------- Gemini AI Client & Rate Limiter ----------
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const AI_SHORT_WINDOW_MS = 10 * 60 * 1000;
const AI_SHORT_MAX = 5;
const AI_DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;
const AI_DAILY_MAX = 20;
const aiRateLog = new Map<string, number[]>();

function checkAndConsumeAiRateLimit(uid: string): {
  allowed: boolean;
  retryAfterSec: number;
  remainingShort: number;
  remainingDaily: number;
  reason?: string;
} {
  const now = Date.now();
  const prev = (aiRateLog.get(uid) || []).filter((ts) => now - ts < AI_DAILY_WINDOW_MS);
  const recentShort = prev.filter((ts) => now - ts < AI_SHORT_WINDOW_MS);

  if (prev.length >= AI_DAILY_MAX) {
    const oldest = prev[0];
    const retryAfterSec = Math.max(1, Math.ceil((AI_DAILY_WINDOW_MS - (now - oldest)) / 1000));
    aiRateLog.set(uid, prev);
    return {
      allowed: false,
      retryAfterSec,
      remainingShort: Math.max(0, AI_SHORT_MAX - recentShort.length),
      remainingDaily: 0,
      reason: `Kunlik AI so'rovlar limiti (${AI_DAILY_MAX} ta) tugadi. Keyinroq urinib ko'ring.`,
    };
  }
  if (recentShort.length >= AI_SHORT_MAX) {
    const oldestShort = recentShort[0];
    const retryAfterSec = Math.max(1, Math.ceil((AI_SHORT_WINDOW_MS - (now - oldestShort)) / 1000));
    aiRateLog.set(uid, prev);
    return {
      allowed: false,
      retryAfterSec,
      remainingShort: 0,
      remainingDaily: Math.max(0, AI_DAILY_MAX - prev.length),
      reason: `10 daqiqalik AI limiti (${AI_SHORT_MAX} ta) tugadi. ${Math.ceil(retryAfterSec / 60)} daqiqadan keyin qayta urining.`,
    };
  }

  prev.push(now);
  aiRateLog.set(uid, prev);
  return {
    allowed: true,
    retryAfterSec: 0,
    remainingShort: Math.max(0, AI_SHORT_MAX - (recentShort.length + 1)),
    remainingDaily: Math.max(0, AI_DAILY_MAX - prev.length),
  };
}

// ---------- Safe Math Expression Evaluator (NO eval / NO new Function) ----------
function normalizeMathExpr(raw: string): string {
  return raw
    .replace(/×|·|⋅/g, '*')
    .replace(/÷|:/g, '/')
    .replace(/−|–|—/g, '-')
    .replace(/\*\*/g, '^')
    .replace(/,/g, '.')
    .replace(/\s+/g, '');
}

function safeEvaluateExpression(rawExpr: string, xValue?: number): number | null {
  const expr = normalizeMathExpr(rawExpr);
  if (!expr || expr.length > 160) return null;
  // Allowlist check: digits, operators, parens, dot, x, sqrt, abs, floor, ceil, round
  const strippedFuncs = expr.replace(/sqrt|abs|floor|ceil|round/gi, '');
  if (/[^0-9xX+\-*/^().]/.test(strippedFuncs)) return null;

  let pos = 0;
  let steps = 0;

  function peek(): string {
    return expr[pos] || '';
  }

  function parseExpression(): number | null {
    let left = parseTerm();
    if (left === null) return null;
    while (peek() === '+' || peek() === '-') {
      if (++steps > 400) return null;
      const op = expr[pos++];
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number | null {
    let left = parsePower();
    if (left === null) return null;
    while (peek() === '*' || peek() === '/') {
      if (++steps > 400) return null;
      const op = expr[pos++];
      const right = parsePower();
      if (right === null) return null;
      if (op === '/') {
        if (Math.abs(right) < 1e-12) return null;
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parsePower(): number | null {
    const base = parseUnary();
    if (base === null) return null;
    if (peek() === '^') {
      if (++steps > 400) return null;
      pos++;
      const exp = parsePower();
      if (exp === null || Math.abs(exp) > 100) return null;
      const res = Math.pow(base, exp);
      return Number.isFinite(res) ? res : null;
    }
    return base;
  }

  function parseUnary(): number | null {
    if (++steps > 400) return null;
    if (peek() === '+') {
      pos++;
      return parseUnary();
    }
    if (peek() === '-') {
      pos++;
      const val = parseUnary();
      return val === null ? null : -val;
    }
    return parsePrimary();
  }

  function parsePrimary(): number | null {
    if (++steps > 400) return null;
    if (peek() === '(') {
      pos++;
      const inner = parseExpression();
      if (inner === null || peek() !== ')') return null;
      pos++;
      return inner;
    }
    if (peek() === 'x' || peek() === 'X') {
      if (xValue === undefined || !Number.isFinite(xValue)) return null;
      pos++;
      return xValue;
    }
    // Check named safe math functions
    const rest = expr.slice(pos).toLowerCase();
    for (const fn of ['sqrt', 'abs', 'floor', 'ceil', 'round']) {
      if (rest.startsWith(fn + '(')) {
        pos += fn.length + 1;
        const arg = parseExpression();
        if (arg === null || peek() !== ')') return null;
        pos++;
        if (fn === 'sqrt') return arg < 0 ? null : Math.sqrt(arg);
        if (fn === 'abs') return Math.abs(arg);
        if (fn === 'floor') return Math.floor(arg);
        if (fn === 'ceil') return Math.ceil(arg);
        return Math.round(arg);
      }
    }
    // Number literal
    const numMatch = expr.slice(pos).match(/^(?:\d+\.\d+|\d+|\.\d+)/);
    if (!numMatch) return null;
    pos += numMatch[0].length;
    const val = Number(numMatch[0]);
    if (!Number.isFinite(val)) return null;
    // Handle implicit multiplication like 2x or 2(x+1)
    if (peek() === 'x' || peek() === 'X' || peek() === '(') {
      const right = parsePrimary();
      if (right === null) return null;
      return val * right;
    }
    return val;
  }

  const result = parseExpression();
  if (result === null || pos !== expr.length || !Number.isFinite(result)) return null;
  return result;
}

function checkEquationBySubstitution(rawExpr: string, xVal: number): boolean | null {
  const parts = rawExpr.split('=');
  if (parts.length !== 2) return null;
  const lhs = safeEvaluateExpression(parts[0], xVal);
  const rhs = safeEvaluateExpression(parts[1], xVal);
  if (lhs === null || rhs === null) return null;
  return Math.abs(lhs - rhs) <= 1e-4;
}

function hasValidUniqueOptions(options: unknown, answer: number): options is number[] {
  if (!Array.isArray(options) || options.length !== 4) return false;
  const nums = options.map((o) => Number(o));
  if (nums.some((n) => !Number.isFinite(n))) return false;
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) {
      if (Math.abs(nums[i] - nums[j]) < 1e-6) return false;
    }
  }
  return nums.some((n) => Math.abs(n - answer) < 1e-5);
}

function extractInteractionJsonText(interaction: unknown): string {
  const inter = interaction as {
    output?: { content?: { type?: string; text?: string }[] };
    outputs?: { type?: string; text?: string; content?: { type?: string; text?: string }[] }[];
  };
  if (Array.isArray(inter?.output?.content)) {
    const t = inter.output.content.find((c) => typeof c?.text === 'string')?.text;
    if (t) return t;
  }
  if (Array.isArray(inter?.outputs)) {
    for (let i = inter.outputs.length - 1; i >= 0; i--) {
      const o = inter.outputs[i];
      if (typeof o?.text === 'string' && o.text.trim()) return o.text;
      if (Array.isArray(o?.content)) {
        const t = o.content.find((c) => typeof c?.text === 'string')?.text;
        if (t) return t;
      }
    }
  }
  return '';
}

async function blindVerifyWithGemini(
  ai: GoogleGenAI,
  prompt: string,
  latex?: string,
): Promise<{ solvable: boolean; solvedAnswer: number | null; confidence: string } | null> {
  try {
    const questionText = latex ? `${prompt}\nFormula: ${latex}` : prompt;
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You are an independent strict mathematics verifier. Solve the problem from scratch. Return ONLY JSON with solved_answer (number or null), solvable (boolean), and confidence ("high", "medium", or "low"). Do not guess if ambiguous.',
      input: `Solve this math problem independently and return only its single final numeric answer:\n${questionText}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            solvable: { type: 'boolean' },
            solved_answer: { type: ['number', 'null'] },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          },
          required: ['solvable', 'solved_answer', 'confidence'],
        },
      },
    });
    const text = extractInteractionJsonText(interaction);
    if (!text) return null;
    const parsed = JSON.parse(text);
    const solved = parsed.solved_answer === null ? null : Number(parsed.solved_answer);
    return {
      solvable: Boolean(parsed.solvable),
      solvedAnswer: solved !== null && Number.isFinite(solved) ? solved : null,
      confidence: String(parsed.confidence || 'low'),
    };
  } catch {
    return null;
  }
}

async function verifyDuelQuestionServerSide(
  q: {
    prompt: string;
    latex?: string;
    expression?: string;
    options: number[];
    answer: number;
    source: 'teacher' | 'ai';
  },
  ai: GoogleGenAI | null,
  runBlindAiCheck: boolean,
): Promise<{ status: 'verified' | 'suspicious'; note: string }> {
  const prompt = String(q.prompt || '').trim();
  const answer = Number(q.answer);
  if (prompt.length < 3 || prompt.length > 400) {
    return { status: 'suspicious', note: 'Savol matni juda qisqa yoki juda uzun.' };
  }
  if (!Number.isFinite(answer)) {
    return { status: 'suspicious', note: "To'g'ri javob yaroqli son emas." };
  }
  if (!hasValidUniqueOptions(q.options, answer)) {
    return { status: 'suspicious', note: "Variantlar 4 ta takrorlanmas son bo'lishi va to'g'ri javobni o'z ichiga olishi shart." };
  }

  const expr = String(q.expression || '').trim();
  if (expr) {
    if (expr.includes('=')) {
      const eqOk = checkEquationBySubstitution(expr, answer);
      if (eqOk === true) {
        return { status: 'verified', note: 'Tenglama qiymatini qo‘yish orqali serverda tasdiqlandi.' };
      }
      if (eqOk === false) {
        return { status: 'suspicious', note: "Tenglama javobga mos kelmadi (server tekshiruvida xato aniqlandi)." };
      }
    } else {
      const evalResult = safeEvaluateExpression(expr);
      if (evalResult !== null) {
        if (Math.abs(evalResult - answer) <= 1e-3) {
          return { status: 'verified', note: 'Matematik ifoda orqali serverda aniq tasdiqlandi.' };
        }
        return {
          status: 'suspicious',
          note: `Ifoda qiymati (${Number(evalResult.toFixed(4))}) AI javobiga (${answer}) mos kelmadi.`,
        };
      }
    }
  }

  if (q.source === 'teacher') {
    return { status: 'verified', note: "O'qituvchi tomonidan tuzilgan va formati tekshirilgan." };
  }

  if (runBlindAiCheck && ai) {
    const check = await blindVerifyWithGemini(ai, prompt, q.latex);
    if (!check || !check.solvable || check.solvedAnswer === null) {
      return { status: 'suspicious', note: 'Ikkinchi mustaqil tekshiruv savolni tasdiqlay olmadi.' };
    }
    if (Math.abs(check.solvedAnswer - answer) <= 1e-3 && (check.confidence === 'high' || check.confidence === 'medium')) {
      return { status: 'verified', note: 'Ikki bosqichli mustaqil tekshiruvdan muvaffaqiyatli o‘tdi.' };
    }
    return {
      status: 'suspicious',
      note: `Shubhali: mustaqil yechim (${check.solvedAnswer}) berilgan javobga (${answer}) mos kelmadi.`,
    };
  }

  return { status: 'suspicious', note: "Savolni serverda avtomatik tekshirib bo'lmadi — o'qituvchi tahrirlab tasdiqlashi kerak." };
}

function generateJoinCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += alphabet[crypto.randomInt(0, alphabet.length)];
    }
    if (!store.duelRooms[code]) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

// ---------- Math Question Generator (Server Authoritative) ----------
function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function makeOptions(answer: number, spread = 8): number[] {
  const set = new Set<number>([answer]);
  while (set.size < 4) {
    const delta = randInt(1, Math.max(3, spread)) * (Math.random() < 0.5 ? -1 : 1);
    const candidate = answer + delta;
    if (candidate !== answer) set.add(candidate);
  }
  return Array.from(set).sort(() => Math.random() - 0.5);
}

function generateQuestion(gameType: GameType, difficulty: Difficulty): InternalQuestion {
  if (gameType === 'quick_calc') {
    if (difficulty === 'easy') {
      const a = randInt(4, 25);
      const b = randInt(3, 20);
      const add = Math.random() < 0.5;
      const answer = add ? a + b : a + b - b;
      const prompt = add ? `${a} + ${b} = ?` : `${a + b} - ${b} = ?`;
      return { prompt, latex: add ? `${a} + ${b}` : `${a + b} - ${b}`, answer, options: makeOptions(answer, 6) };
    }
    if (difficulty === 'medium') {
      const a = randInt(6, 15);
      const b = randInt(4, 14);
      const c = randInt(2, 18);
      const answer = a * b + c;
      return {
        prompt: `${a} · ${b} + ${c} = ?`,
        latex: `${a} \\cdot ${b} + ${c}`,
        answer,
        options: makeOptions(answer, 12),
      };
    }
    if (difficulty === 'hard') {
      const a = randInt(11, 24);
      const b = randInt(7, 16);
      const c = randInt(15, 65);
      const answer = a * b - c;
      return {
        prompt: `${a} · ${b} - ${c} = ?`,
        latex: `${a} \\cdot ${b} - ${c}`,
        answer,
        options: makeOptions(answer, 18),
      };
    }
    // very_hard
    const a = randInt(13, 29);
    const b = randInt(8, 17);
    const d = randInt(3, 9);
    const c = d * randInt(4, 15);
    const p = randInt(2, 5);
    const answer = a * b - Math.floor(c / d) + p * p;
    return {
      prompt: `${a} · ${b} - ${c} : ${d} + ${p}² = ?`,
      latex: `${a} \\cdot ${b} - \\frac{${c}}{${d}} + ${p}^2`,
      answer,
      options: makeOptions(answer, 22),
    };
  }

  if (gameType === 'equation') {
    if (difficulty === 'easy') {
      const x = randInt(2, 18);
      const b = randInt(3, 20);
      const c = x + b;
      return {
        prompt: `Tenglamani yeching: x`,
        latex: `x + ${b} = ${c}`,
        answer: x,
        options: makeOptions(x, 5),
      };
    }
    if (difficulty === 'medium') {
      const x = randInt(2, 14);
      const a = randInt(2, 7);
      const b = randInt(1, 15);
      const c = a * x - b;
      return {
        prompt: `Noma'lum x ni toping:`,
        latex: `${a}x - ${b} = ${c}`,
        answer: x,
        options: makeOptions(x, 5),
      };
    }
    if (difficulty === 'hard') {
      const r1 = randInt(2, 9);
      const r2 = randInt(r1 + 1, 12);
      const bSum = r1 + r2;
      const cProd = r1 * r2;
      return {
        prompt: `Tenglamaning katta ildizini toping:`,
        latex: `x^2 - ${bSum}x + ${cProd} = 0`,
        answer: r2,
        options: makeOptions(r2, 4),
      };
    }
    // very_hard: scaled quadratic with larger root or 2*x^2 - ...
    const r1 = randInt(3, 11);
    const r2 = randInt(r1 + 2, 15);
    const bSum = r1 + r2;
    const cProd = r1 * r2;
    return {
      prompt: `Tenglama ildizlari kvadratlari yig'indisini toping:`,
      latex: `x^2 - ${bSum}x + ${cProd} = 0 \\Rightarrow x_1^2 + x_2^2 = ?`,
      answer: r1 * r1 + r2 * r2,
      options: makeOptions(r1 * r1 + r2 * r2, 18),
    };
  }

  // logic puzzles
  if (difficulty === 'easy') {
    const start = randInt(2, 12);
    const step = randInt(2, 7);
    const seq = [start, start + step, start + 2 * step, start + 3 * step];
    const answer = start + 4 * step;
    return {
      prompt: `Keyingi sonni toping: ${seq.join(', ')}, ?`,
      answer,
      options: makeOptions(answer, step + 3),
    };
  }
  if (difficulty === 'medium') {
    const a = randInt(1, 5);
    const b = randInt(2, 6);
    const seq = [a, a + b, a + b * 2, a + b * 3];
    // quadratic differences: n^2 + c
    const c = randInt(1, 6);
    const qSeq = [1 + c, 4 + c, 9 + c, 16 + c];
    const useQuad = Math.random() < 0.65;
    if (useQuad) {
      const answer = 25 + c;
      return {
        prompt: `Qonuniyatni toping: ${qSeq.join(', ')}, ?`,
        answer,
        options: makeOptions(answer, 8),
      };
    }
    const answer = a + b * 4;
    return {
      prompt: `Keyingi hadni aniqlang: ${seq.join(', ')}, ?`,
      answer,
      options: makeOptions(answer, 7),
    };
  }
  if (difficulty === 'hard') {
    const base = randInt(2, 4);
    const offset = randInt(1, 4);
    const s1 = base;
    const s2 = s1 * 2 + offset;
    const s3 = s2 * 2 + offset;
    const s4 = s3 * 2 + offset;
    const answer = s4 * 2 + offset;
    return {
      prompt: `Mantiqiy ketma-ketlik: ${s1}, ${s2}, ${s3}, ${s4}, ?`,
      answer,
      options: makeOptions(answer, 14),
    };
  }
  // very_hard: n^3 - n + c
  const c = randInt(1, 8);
  const s = [1, 2, 3, 4].map((n) => n * n * n - n + c);
  const answer = 5 * 5 * 5 - 5 + c;
  return {
    prompt: `Murakkab ketma-ketlikdagi keyingi sonni toping: ${s.join(', ')}, ?`,
    answer,
    options: makeOptions(answer, 18),
  };
}

function difficultyConfig(difficulty: Difficulty) {
  if (difficulty === 'easy') return { durationSec: 60, totalQuestions: 8, basePoints: 15 };
  if (difficulty === 'medium') return { durationSec: 75, totalQuestions: 8, basePoints: 25 };
  if (difficulty === 'hard') return { durationSec: 90, totalQuestions: 8, basePoints: 40 };
  return { durationSec: 105, totalQuestions: 8, basePoints: 60 };
}

const activeSessions = new Map<string, GameSession>();

function signReceipt(payload: string): string {
  return crypto.createHmac('sha256', GAME_SECRET).update(payload).digest('hex').slice(0, 24);
}

// ---------- File Upload Configuration ----------
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = EXT_BY_MIME[file.mimetype] || '.bin';
    const safeName = `${Date.now()}_${crypto.randomBytes(10).toString('hex')}${ext}`;
    cb(null, safeName);
  },
});

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const upload = multer({
  storage,
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      cb(new Error('Faqat JPG, PNG, WebP rasmlar yoki PDF fayl yuklash mumkin.'));
      return;
    }
    cb(null, true);
  },
});

// ---------- Express App Setup ----------
const app = express();
app.use(express.json({ limit: '1mb' }));

const MEDIA_COOKIE_NAME = 'hisoblab_media';
const DEMO_USER_IDS = new Set([
  'teacher_jamshid',
  'teacher_nilufar',
  'student_aziza',
  'student_bekzod',
  'student_malika',
  'student_sardor',
]);

function hasValidMagicBytes(filePath: string, mime: string): boolean {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(16);
    const bytesRead = fs.readSync(fd, buf, 0, 16, 0);
    fs.closeSync(fd);
    if (bytesRead < 4) return false;
    if (mime === 'image/jpeg') {
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (mime === 'image/png') {
      return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    }
    if (mime === 'image/webp') {
      return (
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        bytesRead >= 12 &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    if (mime === 'application/pdf') {
      return buf.subarray(0, 5).toString('ascii') === '%PDF-';
    }
    return false;
  } catch {
    return false;
  }
}

function signMediaCookie(uid: string, isStaff: boolean): string {
  const exp = Date.now() + 12 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ uid, isStaff, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', BILLING_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyMediaCookie(rawCookie: string): { uid: string; isStaff: boolean } | null {
  try {
    const parts = rawCookie.split('.');
    if (parts.length !== 2) return null;
    const expectedSig = crypto.createHmac('sha256', BILLING_SECRET).update(parts[0]).digest('base64url');
    if (!safeEqualText(parts[1], expectedSig)) return null;
    const parsed = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf-8')) as {
      uid?: string;
      isStaff?: boolean;
      exp?: number;
    };
    if (!parsed.uid || typeof parsed.exp !== 'number' || Date.now() >= parsed.exp) return null;
    return { uid: parsed.uid, isStaff: Boolean(parsed.isStaff) };
  } catch {
    return null;
  }
}

function parseCookieValue(cookieHeader: string | undefined, name: string): string {
  if (!cookieHeader) return '';
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return '';
}

function setMediaAuthCookie(res: express.Response, uid: string, isStaff: boolean) {
  const token = signMediaCookie(uid, isStaff);
  res.setHeader(
    'Set-Cookie',
    `${MEDIA_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/api/uploads; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=43200`,
  );
}

// File Upload
app.post('/api/upload', requireAuth, (req: express.Request & { user?: VerifiedUser }, res: express.Response) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'Fayl hajmi 5 MB dan oshmasligi kerak.' });
        return;
      }
      res.status(400).json({ error: err.message || 'Fayl yuklashda xatolik.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Fayl tanlanmadi.' });
      return;
    }
    if (!hasValidMagicBytes(req.file.path, req.file.mimetype)) {
      try {
        fs.unlinkSync(req.file.path);
      } catch {
        // ignore cleanup error
      }
      res.status(400).json({ error: "Fayl mazmuni kengaytmasiga mos kelmadi." });
      return;
    }
    const kind: 'submission' | 'qa' = req.body?.kind === 'qa' ? 'qa' : 'submission';
    store.uploadsMeta[req.file.filename] = {
      ownerUid: req.user!.uid,
      kind,
      mime: req.file.mimetype,
      createdAt: new Date().toISOString(),
    };
    saveStore();
    setMediaAuthCookie(res, req.user!.uid, isServerAdmin(req.user!));
    res.json({
      fileUrl: `/api/uploads/${req.file.filename}`,
      fileName: req.file.originalname.slice(0, 160),
      fileType: req.file.mimetype,
      fileSize: req.file.size,
    });
  });
});

// Serve Uploaded Files safely (auth required via Bearer or signed HttpOnly cookie)
app.get('/api/uploads/:filename', async (req, res) => {
  const rawName = String(req.params.filename || '');
  if (!/^[a-zA-Z0-9_.\-]+$/.test(rawName)) {
    res.status(400).json({ error: "Noto'g'ri fayl nomi." });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, rawName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Fayl topilmadi.' });
    return;
  }

  let viewer: { uid: string; isStaff: boolean } | null = null;
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const user = await verifyFirebaseIdToken(token);
    if (user) {
      let isStaff = isServerAdmin(user);
      if (!isStaff) {
        const profile = await fetchCallerFirestoreProfile(user.uid, token);
        isStaff = Boolean(profile && profile.role === 'teacher' && profile.teacherApproved && !profile.blocked);
      }
      viewer = { uid: user.uid, isStaff };
    }
  }
  if (!viewer) {
    const cookieVal = parseCookieValue(req.headers.cookie, MEDIA_COOKIE_NAME);
    if (cookieVal) viewer = verifyMediaCookie(cookieVal);
  }
  if (!viewer) {
    res.status(401).json({ error: "Faylni ko'rish uchun tizimga kiring." });
    return;
  }

  const meta = store.uploadsMeta[rawName];
  if (meta && meta.kind === 'submission' && meta.ownerUid !== viewer.uid && !viewer.isStaff) {
    res.status(403).json({ error: "Boshqa o'quvchining vazifa faylini ko'rish mumkin emas." });
    return;
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; sandbox");
  res.sendFile(resolved);
});

// Public Leaderboard Endpoint
app.get('/api/leaderboard', (_req, res) => {
  const entries = Object.values(store.leaderboard).sort((a, b) => b.points - a.points);
  res.json({ entries, demoDataRemoved: store.demoDataRemoved });
});

// Chat History Endpoints (Auth Required)
app.get('/api/chat/:roomId', requireAuth, (req: express.Request & { user?: VerifiedUser }, res) => {
  const roomId = String(req.params.roomId || '');
  const uid = req.user!.uid;
  const parts = roomId.split('__');
  if (parts.length !== 2 || !parts.includes(uid)) {
    res.status(403).json({ error: 'Bu suhbatga ruxsat yo\'q.' });
    return;
  }
  const messages = store.chatMessages.filter((m) => m.roomId === roomId).slice(-100);
  res.json({ messages });
});

app.get('/api/chat-rooms', requireAuth, (req: express.Request & { user?: VerifiedUser }, res) => {
  const uid = req.user!.uid;
  const byRoom = new Map<string, ChatMessage>();
  for (const msg of store.chatMessages) {
    if (msg.senderId === uid || msg.recipientId === uid) {
      byRoom.set(msg.roomId, msg);
    }
  }
  const rooms = Array.from(byRoom.entries()).map(([roomId, lastMessage]) => ({
    roomId,
    lastMessage,
    unreadCount: 0,
  }));
  res.json({ rooms });
});

// Anti-Cheat Game API
app.post('/api/games/start', requireAuth, (req: express.Request & { user?: VerifiedUser }, res) => {
  const { gameType, difficulty, grade } = req.body || {};
  if (!['quick_calc', 'equation', 'logic'].includes(gameType)) {
    res.status(400).json({ error: 'Noto\'g\'ri o\'yin turi.' });
    return;
  }
  if (!['easy', 'medium', 'hard', 'very_hard'].includes(difficulty)) {
    res.status(400).json({ error: 'Noto\'g\'ri qiyinlik darajasi.' });
    return;
  }
  const safeGrade = Math.min(11, Math.max(5, Math.round(Number(grade) || 8)));
  const cfg = difficultyConfig(difficulty as Difficulty);
  const questions: InternalQuestion[] = [];
  for (let i = 0; i < cfg.totalQuestions; i++) {
    questions.push(generateQuestion(gameType as GameType, difficulty as Difficulty));
  }
  const sessionId = crypto.randomUUID();
  const now = Date.now();
  const session: GameSession = {
    sessionId,
    uid: req.user!.uid,
    displayName: req.user!.name,
    grade: safeGrade,
    gameType: gameType as GameType,
    difficulty: difficulty as Difficulty,
    questions,
    currentIndex: 0,
    score: 0,
    correctCount: 0,
    combo: 0,
    startedAt: now,
    lastAnswerAt: now,
    durationSec: cfg.durationSec,
    finished: false,
  };
  activeSessions.set(sessionId, session);

  const first = questions[0];
  res.json({
    sessionId,
    gameType,
    difficulty,
    durationSec: cfg.durationSec,
    totalQuestions: cfg.totalQuestions,
    question: { index: 0, prompt: first.prompt, latex: first.latex, options: first.options },
  });
});

app.post('/api/games/answer', requireAuth, (req: express.Request & { user?: VerifiedUser }, res) => {
  const { sessionId, answer, questionIndex } = req.body || {};
  const session = activeSessions.get(String(sessionId || ''));
  if (!session || session.uid !== req.user!.uid) {
    res.status(404).json({ error: 'O\'yin sessiyasi topilmadi.' });
    return;
  }
  if (session.finished) {
    res.status(400).json({ error: 'O\'yin allaqachon yakunlangan.' });
    return;
  }
  const now = Date.now();
  const elapsedSec = (now - session.startedAt) / 1000;
  if (elapsedSec > session.durationSec + 2) {
    session.finished = true;
    const receipt = signReceipt(`${session.sessionId}:${session.uid}:${session.score}`);
    if (session.score > 0) {
      addVerifiedPoints(session.uid, session.displayName, session.gameType, session.score, session.grade, 'student', req.user!.picture);
    }
    res.json({
      correct: false,
      correctAnswer: session.questions[session.currentIndex].answer,
      pointsAwarded: 0,
      totalScore: session.score,
      combo: 0,
      finished: true,
      timeExpired: true,
      receipt,
    });
    return;
  }

  // Anti-cheat: reject inhuman submission rate (<200ms)
  if (now - session.lastAnswerAt < 200) {
    res.status(429).json({ error: 'Juda tez javob yuborildi. Iltimos qayta urinib ko\'ring.' });
    return;
  }

  if (questionIndex !== session.currentIndex) {
    res.status(400).json({ error: 'Savol tartibi mos kelmadi.' });
    return;
  }

  const q = session.questions[session.currentIndex];
  const numericAnswer = Number(answer);
  const correct = Number.isFinite(numericAnswer) && numericAnswer === q.answer;
  const cfg = difficultyConfig(session.difficulty);

  let pointsAwarded = 0;
  if (correct) {
    session.combo += 1;
    session.correctCount += 1;
    pointsAwarded = cfg.basePoints + Math.min(session.combo - 1, 4) * 5;
    session.score += pointsAwarded;
  } else {
    session.combo = 0;
  }

  session.lastAnswerAt = now;
  session.currentIndex += 1;
  const finished = session.currentIndex >= session.questions.length;

  if (finished) {
    session.finished = true;
    const receipt = signReceipt(`${session.sessionId}:${session.uid}:${session.score}`);
    if (session.score > 0) {
      addVerifiedPoints(session.uid, session.displayName, session.gameType, session.score, session.grade, 'student', req.user!.picture);
    }
    res.json({
      correct,
      correctAnswer: q.answer,
      pointsAwarded,
      totalScore: session.score,
      combo: session.combo,
      finished: true,
      receipt,
    });
    return;
  }

  const nextQ = session.questions[session.currentIndex];
  res.json({
    correct,
    correctAnswer: q.answer,
    pointsAwarded,
    totalScore: session.score,
    combo: session.combo,
    finished: false,
    nextQuestion: {
      index: session.currentIndex,
      prompt: nextQ.prompt,
      latex: nextQ.latex,
      options: nextQ.options,
    },
  });
});

app.post('/api/games/finish', requireAuth, (req: express.Request & { user?: VerifiedUser }, res) => {
  const { sessionId } = req.body || {};
  const session = activeSessions.get(String(sessionId || ''));
  if (!session || session.uid !== req.user!.uid) {
    res.status(404).json({ error: 'Sessiya topilmadi.' });
    return;
  }
  if (!session.finished) {
    session.finished = true;
    if (session.score > 0) {
      addVerifiedPoints(session.uid, session.displayName, session.gameType, session.score, session.grade, 'student', req.user!.picture);
    }
  }
  const receipt = signReceipt(`${session.sessionId}:${session.uid}:${session.score}`);
  res.json({
    totalScore: session.score,
    correctCount: session.correctCount,
    totalQuestions: session.questions.length,
    receipt,
    verified: true,
  });
});

// ---------- Teacher & Gemini AI 1v1 Duel APIs ----------
const VALID_TOPICS: MathTopic[] = ['Algebra', 'Geometriya', 'Mantiq', 'Trigonometriya', 'Ehtimollik'];
const VALID_DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'very_hard'];

const DIFFICULTY_UZ: Record<Difficulty, string> = {
  easy: 'Oson (5-6 sinf darajasi)',
  medium: "O'rta (7-8 sinf darajasi)",
  hard: 'Qiyin (9-10 sinf darajasi)',
  very_hard: 'Juda qiyin (olimpiada va murakkab ko‘p bosqichli masalalar)',
};

app.post(
  '/api/duels/ai-generate',
  requireTeacherOrAdmin,
  async (req: express.Request & { user?: VerifiedUser }, res) => {
    if (!hasFeatureAccess(req.user!.uid, isServerAdmin(req.user!), 'teacher_duel_ai')) {
      res.status(402).json({
        error: "AI bellashuv savollarini yaratish Premium funksiyasi hisoblanadi.",
        requiresPremium: true,
        feature: 'teacher_duel_ai',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "Serverda AI xizmati hali sozlanmagan. Iltimos, administratorga murojaat qiling.",
      });
      return;
    }

    const topic = String(req.body?.topic || 'Algebra') as MathTopic;
    const difficulty = String(req.body?.difficulty || 'medium') as Difficulty;
    const count = Math.min(8, Math.max(1, Math.floor(Number(req.body?.count) || 3)));

    if (!VALID_TOPICS.includes(topic)) {
      res.status(400).json({ error: "Noto'g'ri mavzu tanlandi." });
      return;
    }
    if (!VALID_DIFFICULTIES.includes(difficulty)) {
      res.status(400).json({ error: "Noto'g'ri qiyinlik darajasi." });
      return;
    }

    const rate = checkAndConsumeAiRateLimit(req.user!.uid);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: rate.reason || "AI so'rovlar limiti tugadi.",
        retryAfterSec: rate.retryAfterSec,
      });
      return;
    }

    try {
      const promptText = `Matematika bo'yicha 1 ga 1 bellashuv uchun ${count} ta noyob savol tuzing.
Mavzu: ${topic}.
Qiyinlik darajasi: ${DIFFICULTY_UZ[difficulty]}.
Talablar:
1. Savol matni (prompt) o'zbek tilida (lotin yozuvida), qisqa va tushunarli bo'lsin.
2. Har bir savolning javobi (answer) bitta aniq chekli SON bo'lsin (kasr emas, iloji bo'lsa butun son yoki aniq o'nlik kasr).
3. "options" massivida roppa-rosa 4 ta TAKRORLANMAS son bo'lsin va ulardan biri aniq "answer" ga teng bo'lsin.
4. "expression" maydoniga serverda tekshirsa bo'ladigan sof matematik ifoda (masalan "(15*4)-12") yoki tenglama (masalan "3*x - 7 = 14") yozing. Agar sof ifoda bilan yozib bo'lmasa, bo'sh satr qoldiring.
5. "latex" maydoniga ixtiyoriy LaTeX formula yozing (dollar belgisisiz).
6. "explanation" maydoniga o'zbek tilida qisqa yechim izohini yozing.
7. Juda qiyin darajada ham javobi aniq tekshiriladigan va bitta yechimli masalalar tuzing.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are an expert Uzbek mathematics competition teacher. Produce strictly accurate numeric multiple-choice math questions in Uzbek (Latin script). Return valid JSON only.',
        input: promptText,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    prompt: { type: 'string' },
                    latex: { type: 'string' },
                    expression: { type: 'string' },
                    answer: { type: 'number' },
                    options: { type: 'array', items: { type: 'number' } },
                    explanation: { type: 'string' },
                  },
                  required: ['prompt', 'answer', 'options', 'explanation'],
                },
              },
            },
            required: ['questions'],
          },
        },
      });

      const rawText = extractInteractionJsonText(interaction);
      if (!rawText) {
        res.status(502).json({ error: "AI dan bo'sh javob keldi. Qayta urinib ko'ring." });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        questions?: {
          prompt?: string;
          latex?: string;
          expression?: string;
          answer?: number;
          options?: number[];
          explanation?: string;
        }[];
      };
      const items = Array.isArray(parsed.questions) ? parsed.questions.slice(0, count) : [];
      if (items.length === 0) {
        res.status(502).json({ error: "AI savollar yarata olmadi. Qayta urinib ko'ring." });
        return;
      }

      // Server-side independent verification of EVERY AI question
      const verifiedResults: StoredDuelQuestion[] = [];
      let verifiedCount = 0;
      let suspiciousCount = 0;

      for (const raw of items) {
        const prompt = String(raw.prompt || '').trim().slice(0, 400);
        const latex = raw.latex ? String(raw.latex).trim().slice(0, 300) : undefined;
        const expression = raw.expression ? String(raw.expression).trim().slice(0, 160) : undefined;
        const answer = Number(raw.answer);
        const options = Array.isArray(raw.options) ? raw.options.map((n) => Number(n)).slice(0, 4) : [];
        const explanation = raw.explanation ? String(raw.explanation).trim().slice(0, 400) : undefined;

        const check = await verifyDuelQuestionServerSide(
          { prompt, latex, expression, options, answer, source: 'ai' },
          ai,
          true,
        );

        const isVerified = check.status === 'verified';
        if (isVerified) verifiedCount += 1;
        else suspiciousCount += 1;

        verifiedResults.push({
          id: `ai_${crypto.randomUUID().slice(0, 10)}`,
          prompt,
          latex: latex || undefined,
          expression: expression || undefined,
          options,
          answer,
          explanation,
          source: 'ai',
          verificationStatus: check.status,
          verificationNote: check.note,
          // Even verified AI questions wait for teacher approval before going live!
          approved: false,
        });
      }

      res.json({
        questions: verifiedResults,
        verifiedCount,
        suspiciousCount,
        rateLimit: {
          remainingShort: rate.remainingShort,
          remainingDaily: rate.remainingDaily,
        },
      });
    } catch (err) {
      console.error('AI duel generation failed:', err);
      res.status(500).json({ error: "AI savollarini yaratishda xatolik yuz berdi." });
    }
  },
);

app.post(
  '/api/duels/verify-question',
  requireTeacherOrAdmin,
  async (req: express.Request & { user?: VerifiedUser }, res) => {
    const body = req.body || {};
    const prompt = String(body.prompt || '').trim().slice(0, 400);
    const latex = body.latex ? String(body.latex).trim().slice(0, 300) : undefined;
    const expression = body.expression ? String(body.expression).trim().slice(0, 160) : undefined;
    const answer = Number(body.answer);
    const options = Array.isArray(body.options) ? body.options.map((n: unknown) => Number(n)) : [];
    const source: 'teacher' | 'ai' = body.source === 'ai' ? 'ai' : 'teacher';

    // Use blind AI check only if teacher doesn't have a parseable expression and rate limit allows
    const ai = getGeminiClient();
    let allowAiCheck = false;
    if (source === 'ai' && !expression && ai) {
      const rate = checkAndConsumeAiRateLimit(req.user!.uid);
      allowAiCheck = rate.allowed;
    }

    const result = await verifyDuelQuestionServerSide(
      { prompt, latex, expression, options, answer, source },
      ai,
      allowAiCheck,
    );
    res.json({
      verificationStatus: result.status,
      verificationNote: result.note,
    });
  },
);

app.post(
  '/api/duels/rooms/open',
  requireTeacherOrAdmin,
  async (req: express.Request & { user?: VerifiedUser; callerProfile?: CallerFirestoreProfile }, res) => {
    const body = req.body || {};
    const title = String(body.title || '').trim().slice(0, 120);
    const groupName = String(body.groupName || '').trim().slice(0, 80);
    const setId = String(body.setId || `set_${crypto.randomUUID().slice(0, 10)}`).slice(0, 100);
    const topic = String(body.topic || 'Algebra') as MathTopic;
    const difficulty = String(body.difficulty || 'medium') as Difficulty;
    const questionTimeSec = Math.min(120, Math.max(15, Math.floor(Number(body.questionTimeSec) || 30)));
    const rawQuestions = Array.isArray(body.questions) ? body.questions : [];

    if (title.length < 3) {
      res.status(400).json({ error: 'Bellashuv nomini kamida 3 ta belgi bilan kiriting.' });
      return;
    }
    if (groupName.length < 2) {
      res.status(400).json({ error: 'Guruh nomini kiriting (masalan: 8-A sinf).' });
      return;
    }
    if (!VALID_TOPICS.includes(topic) || !VALID_DIFFICULTIES.includes(difficulty)) {
      res.status(400).json({ error: "Mavzu yoki qiyinlik darajasi noto'g'ri." });
      return;
    }
    if (rawQuestions.length < 1 || rawQuestions.length > 20) {
      res.status(400).json({ error: "Bellashuv uchun 1 tadan 20 tagacha tasdiqlangan savol kerak." });
      return;
    }

    const sanitized: InternalQuestion[] = [];
    let hasTeacher = false;
    let hasAi = false;

    for (let i = 0; i < rawQuestions.length; i++) {
      const q = rawQuestions[i] || {};
      if (q.verificationStatus === 'suspicious') {
        res.status(400).json({
          error: `${i + 1}-savol shubhali deb belgilangan. Avval uni tahrirlab qayta tekshiring yoki ro'yxatdan olib tashlang.`,
        });
        return;
      }
      if (!q.approved) {
        res.status(400).json({
          error: `${i + 1}-savol hali o'qituvchi tomonidan tasdiqlanmagan.`,
        });
        return;
      }
      const prompt = String(q.prompt || '').trim().slice(0, 400);
      const latex = q.latex ? String(q.latex).trim().slice(0, 300) : undefined;
      const expression = q.expression ? String(q.expression).trim().slice(0, 160) : undefined;
      const answer = Number(q.answer);
      const options = Array.isArray(q.options) ? q.options.map((n: unknown) => Number(n)) : [];
      const explanation = q.explanation ? String(q.explanation).trim().slice(0, 400) : undefined;
      const src: 'teacher' | 'ai' = q.source === 'ai' ? 'ai' : 'teacher';

      // Re-run deterministic server-side check before opening room!
      if (!prompt || !Number.isFinite(answer) || !hasValidUniqueOptions(options, answer)) {
        res.status(400).json({ error: `${i + 1}-savol formati noto'g'ri yoki variantlar takrorlangan.` });
        return;
      }
      if (expression) {
        if (expression.includes('=')) {
          const eqOk = checkEquationBySubstitution(expression, answer);
          if (eqOk === false) {
            res.status(400).json({ error: `${i + 1}-savol tenglamasi javobga mos kelmadi.` });
            return;
          }
        } else {
          const val = safeEvaluateExpression(expression);
          if (val !== null && Math.abs(val - answer) > 1e-3) {
            res.status(400).json({ error: `${i + 1}-savol ifodasi javobga mos kelmadi.` });
            return;
          }
        }
      }

      if (src === 'ai') hasAi = true;
      else hasTeacher = true;

      sanitized.push({
        prompt,
        latex,
        options,
        answer,
        explanation,
      });
    }

    const joinCode = generateJoinCode();
    const source: 'teacher' | 'ai' | 'mixed' = hasTeacher && hasAi ? 'mixed' : hasAi ? 'ai' : 'teacher';
    const record: TeacherDuelRoomRecord = {
      joinCode,
      setId,
      title,
      groupName,
      topic,
      difficulty,
      questionTimeSec,
      teacherId: req.user!.uid,
      teacherName: req.callerProfile?.displayName || req.user!.name,
      source,
      questions: sanitized,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    store.duelRooms[joinCode] = record;
    saveStore();

    // Return ONLY public metadata (NO answers!)
    res.json({
      lobby: {
        joinCode: record.joinCode,
        setId: record.setId,
        title: record.title,
        groupName: record.groupName,
        topic: record.topic,
        difficulty: record.difficulty,
        questionTimeSec: record.questionTimeSec,
        questionCount: record.questions.length,
        teacherName: record.teacherName,
        source: record.source,
        waitingCount: (groupDuelQueues.get(record.joinCode) || []).length,
        createdAt: record.createdAt,
      },
    });
  },
);

app.get('/api/duels/lobbies', requireAuth, (_req, res) => {
  const lobbies = Object.values(store.duelRooms)
    .filter((r) => r.status === 'open')
    .sort((a, b) => {
      const aSample = Boolean(a.isSample);
      const bSample = Boolean(b.isSample);
      if (aSample !== bSample) return aSample ? 1 : -1;
      if (aSample && bSample) return a.joinCode.localeCompare(b.joinCode);
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    })
    .map((r) => ({
      joinCode: r.joinCode,
      setId: r.setId,
      title: r.title,
      groupName: r.groupName,
      topic: r.topic,
      difficulty: r.difficulty,
      questionTimeSec: r.questionTimeSec,
      questionCount: r.questions.length,
      teacherName: r.teacherName,
      source: r.source,
      waitingCount: (groupDuelQueues.get(r.joinCode) || []).length,
      isSample: Boolean(r.isSample),
      createdAt: r.createdAt,
    }));
  res.json({ lobbies });
});

app.post(
  '/api/duels/rooms/:joinCode/close',
  requireTeacherOrAdmin,
  (req: express.Request & { user?: VerifiedUser; callerProfile?: CallerFirestoreProfile }, res) => {
    const code = String(req.params.joinCode || '').trim().toUpperCase();
    const record = store.duelRooms[code];
    if (!record) {
      res.status(404).json({ error: 'Bellashuv topilmadi.' });
      return;
    }
    if (!isServerAdmin(req.user!) && record.teacherId !== req.user!.uid) {
      res.status(403).json({ error: "Faqat o'z bellashuvingizni yopishingiz mumkin." });
      return;
    }
    record.status = 'closed';
    saveStore();
    groupDuelQueues.delete(code);
    res.json({ ok: true });
  },
);

// ---------- Stage 6: Gemini AI Tutor & Lesson Practice ----------
const AI_TUTOR_STUDENT_DAILY_LIMIT = 15;
const AI_TUTOR_STAFF_DAILY_LIMIT = 40;
const AI_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const AI_REMINDER_UZ = "Javobni o'qituvchi bilan tekshiring.";

const aiImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!AI_IMAGE_MIMES.has(file.mimetype)) {
      cb(new Error('Faqat JPG, PNG yoki WebP rasm yuklash mumkin.'));
      return;
    }
    cb(null, true);
  },
});

function todayUtcDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function isUserInActiveAssessment(uid: string): boolean {
  const now = Date.now();
  for (const s of activeSessions.values()) {
    if (s.uid === uid && !s.finished && (now - s.startedAt) / 1000 <= s.durationSec + 2) {
      return true;
    }
  }
  for (const room of activeDuels.values()) {
    if (room.active && room.players.some((p) => p.uid === uid)) {
      return true;
    }
  }
  for (const d of ALL_DIFFICULTIES) {
    if (duelQueue[d].some((p) => p.uid === uid)) {
      return true;
    }
  }
  for (const q of groupDuelQueues.values()) {
    if (q.some((p) => p.uid === uid)) {
      return true;
    }
  }
  return false;
}

function getDailyTutorUsage(uid: string): number {
  const today = todayUtcDateStr();
  const entry = store.aiTutorUsage[uid];
  if (!entry || entry.date !== today) return 0;
  return entry.count;
}

function consumeDailyTutorQuota(uid: string, dailyLimit: number): {
  allowed: boolean;
  used: number;
  remainingDaily: number;
} {
  const today = todayUtcDateStr();
  const used = getDailyTutorUsage(uid);
  if (used >= dailyLimit) {
    return { allowed: false, used, remainingDaily: 0 };
  }
  const nextCount = used + 1;
  store.aiTutorUsage[uid] = { date: today, count: nextCount };
  saveStore();
  return {
    allowed: true,
    used: nextCount,
    remainingDaily: Math.max(0, dailyLimit - nextCount),
  };
}

async function resolveCallerLimitAndBlockStatus(
  user: VerifiedUser,
  authHeader: string,
): Promise<{ blocked: boolean; dailyLimit: number }> {
  const isRootAdmin = user.emailVerified && user.email.toLowerCase() === ADMIN_EMAIL;
  if (isRootAdmin) {
    return { blocked: false, dailyLimit: AI_TUTOR_STAFF_DAILY_LIMIT };
  }
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return { blocked: false, dailyLimit: AI_TUTOR_STUDENT_DAILY_LIMIT };
  const profile = await fetchCallerFirestoreProfile(user.uid, token);
  if (!profile) return { blocked: false, dailyLimit: AI_TUTOR_STUDENT_DAILY_LIMIT };
  const isStaff = profile.role === 'admin' || (profile.role === 'teacher' && profile.teacherApproved);
  return {
    blocked: profile.blocked,
    dailyLimit: isStaff ? AI_TUTOR_STAFF_DAILY_LIMIT : AI_TUTOR_STUDENT_DAILY_LIMIT,
  };
}

app.get('/api/ai/quota', requireAuth, async (req: express.Request & { user?: VerifiedUser }, res) => {
  const { dailyLimit } = await resolveCallerLimitAndBlockStatus(req.user!, req.headers.authorization || '');
  const used = getDailyTutorUsage(req.user!.uid);
  res.json({
    used,
    remainingDaily: Math.max(0, dailyLimit - used),
    dailyLimit,
    lockedByAssessment: isUserInActiveAssessment(req.user!.uid),
  });
});

app.post(
  '/api/ai/tutor',
  requireAuth,
  (req: express.Request & { user?: VerifiedUser }, res, next) => {
    aiImageUpload.single('image')(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({ error: 'Rasm hajmi 5 MB dan oshmasligi kerak.' });
          return;
        }
        res.status(400).json({ error: err.message || 'Rasm yuklashda xatolik.' });
        return;
      }
      next();
    });
  },
  async (req: express.Request & { user?: VerifiedUser }, res) => {
    const uid = req.user!.uid;

    if (isUserInActiveAssessment(uid)) {
      res.status(403).json({
        error: "Test yoki reytingli bellashuv paytida AI yordamchi o'chirilgan.",
      });
      return;
    }

    if (!hasFeatureAccess(uid, isServerAdmin(req.user!), 'ai_tutor')) {
      res.status(402).json({
        error: "AI yordamchi hozircha Premium tarifda mavjud.",
        requiresPremium: true,
        feature: 'ai_tutor',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "AI yordamchi hozircha sozlanmagan. Iltimos, keyinroq urinib ko'ring.",
      });
      return;
    }

    const { blocked, dailyLimit } = await resolveCallerLimitAndBlockStatus(req.user!, req.headers.authorization || '');
    if (blocked) {
      res.status(403).json({ error: 'Hisobingiz bloklangan. AI yordamchidan foydalanish cheklangan.' });
      return;
    }

    const question = String(req.body?.question || '').trim().slice(0, 1200);
    const hasImage = Boolean(req.file && req.file.buffer?.length);
    if (!hasImage && question.length < 2) {
      res.status(400).json({ error: "Iltimos, matematik savolingizni yozing yoki rasm yuklang." });
      return;
    }

    const quota = consumeDailyTutorQuota(uid, dailyLimit);
    if (!quota.allowed) {
      res.status(429).json({
        error: `Bugungi AI yordamchi limitingiz (${dailyLimit} ta savol) tugadi. Ertaga yana urinib ko'ring.`,
        remainingDaily: 0,
        dailyLimit,
      });
      return;
    }

    const lessonTitle = String(req.body?.lessonTitle || '').trim().slice(0, 140);
    const lessonTopic = String(req.body?.lessonTopic || '').trim().slice(0, 60);
    const lessonGrade = String(req.body?.lessonGrade || '').trim().slice(0, 10);
    const lessonLatex = String(req.body?.lessonLatex || '').trim().slice(0, 400);
    const lessonSummary = String(req.body?.lessonSummary || '').trim().slice(0, 400);

    const contextBlock = lessonTitle
      ? `\nDars konteksti: ${lessonGrade ? `${lessonGrade}-sinf, ` : ''}${lessonTopic ? `${lessonTopic} — ` : ''}"${lessonTitle}".${
          lessonLatex ? ` Asosiy formula: ${lessonLatex}.` : ''
        }${lessonSummary ? ` Qisqa mazmun: ${lessonSummary}` : ''}`
      : '';

    const promptText = `O'quvchining savoli: ${question || "Yuklangan rasmdagi matematik misolni tushunishga yordam bering."}${contextBlock}`;

    try {
      const systemInstruction = `Sen HisobLab platformasidagi mehribon, sabrli va bolalarga mos matematika o'qituvchisisansan.
QAT'IY QOIDALAR:
1. Faqat matematika, mantiq, geometriya, algebra, fizika-matematika va maktab o'qishiga oid savollarga javob ber.
2. Agar savol yoki rasm matematika/o'qishga aloqador bo'lmasa (o'yin, siyosat, ko'ngilochar, zararli, shaxsiy yoki noo'rin mavzular), "is_math_or_study": false qil va "refusal_message" maydonida o'zbek tilida (lotin) muloyimlik bilan faqat matematika va o'qish savollariga yordam berishingni yoz.
3. Hamma matnlarni o'zbek tilida (lotin yozuvida), sodda va o'quvchiga tushunarli tilda yoz.
4. "hint" maydonida AVVAL faqat YO'L-YO'RIQ (maslahat) ber, yakuniy javobni darhol aytma! O'quvchini o'ylashga unda.
5. Formulalarni matn ichida $...$ bilan chiroyli LaTeX ko'rinishida yoz (masalan: $x^2 - 4 = 0$). "key_formula" va har bir qadamning "latex" maydoniga dollar belgisisiz sof LaTeX yoz.
6. "steps" massivida 2 dan 6 tagacha aniq bosqichma-bosqich yechim qadamlarini yoz.
7. "final_answer" maydoniga yakuniy javobni qisqa yoz (masalan: "x = 5").
8. Rasmdagi masala noaniq bo'lsa, nimani aniq o'qiy olmaganingni "hint" da yumshoq tushuntir.`;

      const inputPayload = hasImage
        ? [
            {
              type: 'image' as const,
              mime_type: req.file!.mimetype,
              data: req.file!.buffer.toString('base64'),
            },
            {
              type: 'text' as const,
              text: promptText,
            },
          ]
        : promptText;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: systemInstruction,
        input: inputPayload,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              is_math_or_study: { type: 'boolean' },
              hint: { type: 'string' },
              key_formula: { type: 'string' },
              steps: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    explanation: { type: 'string' },
                    latex: { type: 'string' },
                  },
                  required: ['title', 'explanation'],
                },
              },
              final_answer: { type: 'string' },
              refusal_message: { type: 'string' },
            },
            required: ['is_math_or_study', 'hint', 'steps'],
          },
        },
      });

      const rawText = extractInteractionJsonText(interaction);
      if (!rawText) {
        res.status(502).json({ error: "AI dan bo'sh javob keldi. Qayta urinib ko'ring." });
        return;
      }
      const parsed = JSON.parse(rawText) as {
        is_math_or_study?: boolean;
        hint?: string;
        key_formula?: string;
        steps?: { title?: string; explanation?: string; latex?: string }[];
        final_answer?: string;
        refusal_message?: string;
      };

      const isMathOrStudy = Boolean(parsed.is_math_or_study);
      const steps = Array.isArray(parsed.steps)
        ? parsed.steps.slice(0, 8).map((s) => ({
            title: String(s?.title || '').trim().slice(0, 120),
            explanation: String(s?.explanation || '').trim().slice(0, 1000),
            latex: s?.latex ? String(s.latex).trim().slice(0, 400) : undefined,
          }))
        : [];

      res.json({
        isMathOrStudy,
        hint: String(parsed.hint || '').trim().slice(0, 1500),
        keyFormula: parsed.key_formula ? String(parsed.key_formula).trim().slice(0, 400) : undefined,
        steps: isMathOrStudy ? steps : [],
        finalAnswer: isMathOrStudy && parsed.final_answer ? String(parsed.final_answer).trim().slice(0, 200) : undefined,
        refusalMessage: !isMathOrStudy
          ? String(
              parsed.refusal_message ||
                "Men faqat matematika va o'qishga oid savollarga yordam bera olaman. Matematika bo'yicha biror misol yoki mavzu yuboring!",
            ).slice(0, 500)
          : undefined,
        reminder: AI_REMINDER_UZ,
        remainingDaily: quota.remainingDaily,
        dailyLimit,
      });
    } catch (err) {
      console.error('AI tutor error:', err);
      res.status(500).json({ error: "AI yordamchi bilan bog'lanishda xatolik yuz berdi." });
    }
  },
);

app.post('/api/ai/lesson-practice', requireAuth, async (req: express.Request & { user?: VerifiedUser }, res) => {
  const uid = req.user!.uid;

  if (isUserInActiveAssessment(uid)) {
    res.status(403).json({
      error: "Test yoki reytingli bellashuv paytida AI mashqlar o'chirilgan.",
    });
    return;
  }

  if (!hasFeatureAccess(uid, isServerAdmin(req.user!), 'lesson_practice')) {
    res.status(402).json({
      error: "Dars mashq savollari hozircha Premium tarifda mavjud.",
      requiresPremium: true,
      feature: 'lesson_practice',
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: "AI yordamchi hozircha sozlanmagan.",
    });
    return;
  }

  const { blocked, dailyLimit } = await resolveCallerLimitAndBlockStatus(req.user!, req.headers.authorization || '');
  if (blocked) {
    res.status(403).json({ error: 'Hisobingiz bloklangan.' });
    return;
  }

  const lessonTitle = String(req.body?.lessonTitle || '').trim().slice(0, 140);
  const topic = String(req.body?.topic || 'Algebra').trim().slice(0, 60);
  const grade = Math.min(11, Math.max(5, Number(req.body?.grade) || 8));
  const latexFormula = String(req.body?.latexFormula || '').trim().slice(0, 400);
  const summary = String(req.body?.summary || '').trim().slice(0, 400);

  if (lessonTitle.length < 3) {
    res.status(400).json({ error: "Dars ma'lumotlari yetarli emas." });
    return;
  }

  const quota = consumeDailyTutorQuota(uid, dailyLimit);
  if (!quota.allowed) {
    res.status(429).json({
      error: `Bugungi AI limitingiz (${dailyLimit} ta so'rov) tugadi. Ertaga yana urinib ko'ring.`,
      remainingDaily: 0,
      dailyLimit,
    });
    return;
  }

  try {
    const promptText = `Quyidagi matematika darsi uchun 3 ta oson, o'rta va qiziqarli mashq savoli tuzing:
Dars: ${lessonTitle}
Sinf: ${grade}-sinf
Mavzu: ${topic}
${latexFormula ? `Asosiy formula: ${latexFormula}` : ''}
${summary ? `Qisqa mazmun: ${summary}` : ''}

Talablar:
- Barcha matn o'zbek tilida (lotin), bolalarga mos va tushunarli bo'lsin.
- Har bir savolda 4 ta variant (options), to'g'ri variant indeksi (correct_index: 0..3), yakuniy javobdan oldin beriladigan "hint" (maslahat), va batafsil "explanation" (yechim qadamlari) bo'lsin.
- Formulalarni "latex" maydoniga dollar belgisisiz yoz, matn ichida kerak bo'lsa $...$ ishlat.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You are a friendly Uzbek school math teacher. Generate strictly accurate, age-appropriate math practice questions in Uzbek (Latin script). Return JSON only.',
      input: promptText,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  prompt: { type: 'string' },
                  latex: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  correct_index: { type: 'number' },
                  hint: { type: 'string' },
                  explanation: { type: 'string' },
                  final_answer: { type: 'string' },
                },
                required: ['prompt', 'options', 'correct_index', 'hint', 'explanation', 'final_answer'],
              },
            },
          },
          required: ['questions'],
        },
      },
    });

    const rawText = extractInteractionJsonText(interaction);
    if (!rawText) {
      res.status(502).json({ error: "AI dan bo'sh javob keldi." });
      return;
    }
    const parsed = JSON.parse(rawText) as {
      questions?: {
        prompt?: string;
        latex?: string;
        options?: string[];
        correct_index?: number;
        hint?: string;
        explanation?: string;
        final_answer?: string;
      }[];
    };
    const questions = (Array.isArray(parsed.questions) ? parsed.questions : [])
      .slice(0, 3)
      .map((q, i) => {
        const opts = Array.isArray(q.options) ? q.options.slice(0, 4).map((o) => String(o).slice(0, 120)) : [];
        const rawIdx = Math.floor(Number(q.correct_index) || 0);
        const safeIdx = rawIdx >= 0 && rawIdx < opts.length ? rawIdx : 0;
        return {
          id: `prac_${Date.now()}_${i}`,
          prompt: String(q.prompt || '').trim().slice(0, 400),
          latex: q.latex ? String(q.latex).trim().slice(0, 300) : undefined,
          options: opts,
          correctIndex: safeIdx,
          hint: String(q.hint || '').trim().slice(0, 500),
          explanation: String(q.explanation || '').trim().slice(0, 1000),
          finalAnswer: String(q.final_answer || opts[safeIdx] || '').trim().slice(0, 200),
        };
      })
      .filter((q) => q.prompt.length > 0 && q.options.length === 4);

    if (questions.length === 0) {
      res.status(502).json({ error: "Mashq savollarini yaratib bo'lmadi. Qayta urinib ko'ring." });
      return;
    }

    res.json({
      questions,
      reminder: AI_REMINDER_UZ,
      remainingDaily: quota.remainingDaily,
      dailyLimit,
    });
  } catch (err) {
    console.error('AI lesson practice error:', err);
    res.status(500).json({ error: "Mashq savollarini yaratishda xatolik yuz berdi." });
  }
});

// ---------- Stage 7: Billing, Payments (Payme & Click), Admin & Audit Log ----------
app.get('/api/me/access', requireAuth, async (req: express.Request & { user?: VerifiedUser }, res) => {
  const user = req.user!;
  const state = computeUserAccessState(user);
  let isStaff = state.isAdmin;
  if (!isStaff) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (token) {
      const profile = await fetchCallerFirestoreProfile(user.uid, token);
      isStaff = Boolean(profile && profile.role === 'teacher' && profile.teacherApproved && !profile.blocked);
    }
  }
  setMediaAuthCookie(res, user.uid, isStaff);
  const myBoard = store.leaderboard[user.uid];
  res.json({
    ...state,
    serverPoints: myBoard?.points ?? 0,
    serverWeeklyPoints: myBoard?.weeklyPoints ?? 0,
  });
});

app.post('/api/auth/logout-media', (_req, res) => {
  res.setHeader(
    'Set-Cookie',
    `${MEDIA_COOKIE_NAME}=; Path=/api/uploads; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`,
  );
  res.json({ ok: true });
});

app.post('/api/points/claim-lesson', requireAuth, (req: express.Request & { user?: VerifiedUser }, res) => {
  const user = req.user!;
  const lessonId = String(req.body?.lessonId || '').trim().slice(0, 128);
  if (!/^[a-zA-Z0-9_\-]+$/.test(lessonId)) {
    res.status(400).json({ error: "Noto'g'ri dars ID." });
    return;
  }
  const reward = Math.min(100, Math.max(10, Math.round(Number(req.body?.pointsReward) || 40)));
  const doneList = store.completedLessons[user.uid] || [];
  if (doneList.includes(lessonId)) {
    const cur = store.leaderboard[user.uid];
    res.json({ alreadyClaimed: true, pointsAwarded: 0, totalPoints: cur?.points ?? 0, weeklyPoints: cur?.weeklyPoints ?? 0 });
    return;
  }
  doneList.push(lessonId);
  store.completedLessons[user.uid] = doneList.slice(-300);
  const existing = store.leaderboard[user.uid];
  if (!existing) {
    store.leaderboard[user.uid] = {
      uid: user.uid,
      displayName: user.name.slice(0, 80),
      grade: Math.min(11, Math.max(5, Math.round(Number(req.body?.grade) || 8))),
      role: 'student',
      photoURL: user.picture,
      points: reward,
      weeklyPoints: reward,
      streak: 1,
      tier: getTier(reward),
      gameScores: { quick_calc: 0, equation: 0, logic: 0, duel: 0 },
    };
  } else {
    existing.points += reward;
    existing.weeklyPoints += reward;
    existing.tier = getTier(existing.points);
    if (user.picture) existing.photoURL = user.picture;
  }
  saveStore();
  const updated = store.leaderboard[user.uid];
  res.json({
    alreadyClaimed: false,
    pointsAwarded: reward,
    totalPoints: updated.points,
    weeklyPoints: updated.weeklyPoints,
    tier: updated.tier,
  });
});

app.post('/api/admin/demo-data/clear', requireServerAdmin, (req: express.Request & { user?: VerifiedUser }, res) => {
  const actor = req.user!;
  for (const id of DEMO_USER_IDS) {
    delete store.leaderboard[id];
  }
  for (const [code, room] of Object.entries(store.duelRooms)) {
    if (room.isSample || code.startsWith('NAM')) {
      delete store.duelRooms[code];
      groupDuelQueues.delete(code);
    }
  }
  store.chatMessages = store.chatMessages.filter((m) => m.id !== 'welcome_msg_1' && m.roomId !== 'demo_room');
  store.promoCodes = store.promoCodes.filter((p) => !(p.id === 'promo_hisob10' && p.usedCount === 0));
  store.demoDataRemoved = true;
  saveStore();
  appendAuditLog({
    actorUid: actor.uid,
    actorName: actor.name,
    actorRole: 'admin',
    action: "Namunaviy (test) ma'lumotlar tozalandi",
    targetType: 'config',
    details: "Test reyting yozuvlari, 1–11-sinf namuna bellashuvlari (NAM01–NAM11), namunaviy xabar va ishlatilmagan HISOB10 promokodi o'chirildi",
  });
  res.json({ ok: true, demoDataRemoved: true });
});

app.post('/api/admin/demo-data/restore', requireServerAdmin, (req: express.Request & { user?: VerifiedUser }, res) => {
  const actor = req.user!;
  for (const [k, v] of Object.entries(DEFAULT_STORE.leaderboard)) {
    if (!store.leaderboard[k]) store.leaderboard[k] = structuredClone(v);
  }
  if (!store.chatMessages.some((m) => m.id === 'welcome_msg_1')) {
    store.chatMessages.unshift(structuredClone(DEFAULT_STORE.chatMessages[0]));
  }
  store.demoDataRemoved = false;
  ensureSampleDuelRooms();
  saveStore();
  appendAuditLog({
    actorUid: actor.uid,
    actorName: actor.name,
    actorRole: 'admin',
    action: "Namunaviy ma'lumotlar tiklandi",
    targetType: 'config',
    details: "Test reyting, 1–11-sinf namuna bellashuvlari (NAM01–NAM11) va namunaviy xabar qayta yuklandi",
  });
  res.json({ ok: true, demoDataRemoved: false });
});

// ---------- Kunlik 5 daqiqalik masala (Daily Challenge) ----------
const activeDailySessions = new Map<string, DailySession>();

function getUzTodayIso(): string {
  // UTC+5 (Toshkent) kunlik chegarasi
  const uz = new Date(Date.now() + 5 * 60 * 60 * 1000);
  return uz.toISOString().slice(0, 10);
}

function getUzYesterdayIso(): string {
  const uz = new Date(Date.now() + 5 * 60 * 60 * 1000 - 24 * 60 * 60 * 1000);
  return uz.toISOString().slice(0, 10);
}

function getDailyRecord(uid: string): DailyChallengeRecord {
  return (
    store.dailyChallenges[uid] || {
      lastDate: '',
      streak: 0,
      bestScore: 0,
      completedDates: [],
    }
  );
}

app.get('/api/daily/status', requireAuth, (req: express.Request & { user?: VerifiedUser }, res) => {
  const uid = req.user!.uid;
  const today = getUzTodayIso();
  const yesterday = getUzYesterdayIso();
  const rec = getDailyRecord(uid);
  const completedToday = rec.lastDate === today || rec.completedDates.includes(today);
  const liveStreak = rec.lastDate === today || rec.lastDate === yesterday ? rec.streak : 0;
  res.json({
    today,
    completedToday,
    dailyStreak: liveStreak,
    bestScore: rec.bestScore,
    lastScore: completedToday ? (rec.lastScore ?? 0) : null,
  });
});

app.post('/api/daily/start', requireAuth, (req: express.Request & { user?: VerifiedUser }, res) => {
  const uid = req.user!.uid;
  const today = getUzTodayIso();
  const safeGrade = Math.min(11, Math.max(5, Math.round(Number(req.body?.grade) || 8)));
  const rec = getDailyRecord(uid);
  const practiceOnly = rec.lastDate === today || rec.completedDates.includes(today);
  const difficulty: Difficulty = safeGrade >= 9 ? 'medium' : 'easy';

  const questions: InternalQuestion[] = [
    generateQuestion('quick_calc', difficulty),
    generateQuestion('quick_calc', difficulty),
    generateQuestion('equation', difficulty),
    generateQuestion('equation', difficulty),
    generateQuestion('logic', difficulty),
  ];
  const sessionId = crypto.randomUUID();
  const now = Date.now();
  const session: DailySession = {
    sessionId,
    uid,
    displayName: req.user!.name,
    grade: safeGrade,
    date: today,
    questions,
    currentIndex: 0,
    correctCount: 0,
    score: 0,
    startedAt: now,
    lastAnswerAt: now,
    durationSec: 300, // 5 daqiqa
    practiceOnly,
    finished: false,
  };
  activeDailySessions.set(sessionId, session);
  const first = questions[0];
  res.json({
    sessionId,
    today,
    practiceOnly,
    durationSec: 300,
    totalQuestions: questions.length,
    question: { index: 0, prompt: first.prompt, latex: first.latex, options: first.options },
  });
});

app.post('/api/daily/answer', requireAuth, (req: express.Request & { user?: VerifiedUser }, res) => {
  const { sessionId, answer, questionIndex } = req.body || {};
  const session = activeDailySessions.get(String(sessionId || ''));
  if (!session || session.uid !== req.user!.uid) {
    res.status(404).json({ error: "Kunlik topshiriq sessiyasi topilmadi. Qaytadan boshlang." });
    return;
  }
  if (session.finished) {
    res.status(400).json({ error: "Bu topshiriq allaqachon yakunlangan." });
    return;
  }
  const now = Date.now();
  if ((now - session.startedAt) / 1000 > session.durationSec + 5) {
    session.finished = true;
    res.json({
      correct: false,
      correctAnswer: session.questions[session.currentIndex].answer,
      finished: true,
      timeExpired: true,
      correctCount: session.correctCount,
      totalQuestions: session.questions.length,
      pointsAwardedTotal: 0,
      dailyStreak: getDailyRecord(session.uid).streak,
      practiceOnly: session.practiceOnly,
    });
    return;
  }
  if (now - session.lastAnswerAt < 200) {
    res.status(429).json({ error: "Juda tez javob berildi. Sekinroq urinib ko'ring." });
    return;
  }
  if (questionIndex !== session.currentIndex) {
    res.status(400).json({ error: "Savol tartibi mos kelmadi." });
    return;
  }

  const q = session.questions[session.currentIndex];
  const numeric = Number(answer);
  const correct = Number.isFinite(numeric) && numeric === q.answer;
  if (correct) {
    session.correctCount += 1;
    session.score += 15;
  }
  session.lastAnswerAt = now;
  session.currentIndex += 1;
  const finished = session.currentIndex >= session.questions.length;

  if (finished) {
    session.finished = true;
    const today = getUzTodayIso();
    const yesterday = getUzYesterdayIso();
    const existing = getDailyRecord(session.uid);
    let dailyStreak = existing.lastDate === today || existing.lastDate === yesterday ? existing.streak : 0;
    let pointsAwardedTotal = 0;

    if (!session.practiceOnly && existing.lastDate !== today) {
      dailyStreak = existing.lastDate === yesterday ? existing.streak + 1 : 1;
      const streakBonus = Math.min(dailyStreak * 5, 25);
      pointsAwardedTotal = session.score + 25 + streakBonus;
      const nextDates = [...existing.completedDates.filter((d) => d !== today), today].slice(-60);
      store.dailyChallenges[session.uid] = {
        lastDate: today,
        streak: dailyStreak,
        bestScore: Math.max(existing.bestScore, pointsAwardedTotal),
        lastScore: pointsAwardedTotal,
        completedDates: nextDates,
      };
      addVerifiedPoints(
        session.uid,
        session.displayName,
        'quick_calc',
        pointsAwardedTotal,
        session.grade,
        'student',
        req.user!.picture,
      );
      if (store.leaderboard[session.uid]) {
        store.leaderboard[session.uid].streak = Math.max(store.leaderboard[session.uid].streak || 0, dailyStreak);
        saveStore();
      }
    }

    const receipt = signReceipt(`daily:${session.sessionId}:${session.uid}:${pointsAwardedTotal}`);
    res.json({
      correct,
      correctAnswer: q.answer,
      finished: true,
      correctCount: session.correctCount,
      totalQuestions: session.questions.length,
      pointsAwardedTotal,
      dailyStreak,
      practiceOnly: session.practiceOnly,
      receipt,
    });
    return;
  }

  const nextQ = session.questions[session.currentIndex];
  res.json({
    correct,
    correctAnswer: q.answer,
    finished: false,
    correctCount: session.correctCount,
    nextQuestion: {
      index: session.currentIndex,
      prompt: nextQ.prompt,
      latex: nextQ.latex,
      options: nextQ.options,
    },
  });
});

// ---------- Sinflar va guruhlar o'rtasida haftalik musobaqa ----------
app.get('/api/classes/weekly', (_req, res) => {
  const byGrade = new Map<
    number,
    { grade: number; weeklyPoints: number; totalPoints: number; membersCount: number; topName: string; topWeekly: number }
  >();
  for (let g = 5; g <= 11; g++) {
    byGrade.set(g, { grade: g, weeklyPoints: 0, totalPoints: 0, membersCount: 0, topName: '', topWeekly: -1 });
  }
  for (const entry of Object.values(store.leaderboard)) {
    const g = Math.min(11, Math.max(5, Number(entry.grade) || 8));
    const bucket = byGrade.get(g)!;
    bucket.weeklyPoints += entry.weeklyPoints || 0;
    bucket.totalPoints += entry.points || 0;
    bucket.membersCount += 1;
    if ((entry.weeklyPoints || 0) > bucket.topWeekly) {
      bucket.topWeekly = entry.weeklyPoints || 0;
      bucket.topName = entry.displayName;
    }
  }
  const classes = Array.from(byGrade.values())
    .filter((c) => c.membersCount > 0)
    .map((c) => ({
      grade: c.grade,
      label: `${c.grade}-sinf`,
      weeklyPoints: c.weeklyPoints,
      totalPoints: c.totalPoints,
      membersCount: c.membersCount,
      topName: c.topName,
    }))
    .sort((a, b) => b.weeklyPoints - a.weeklyPoints);
  res.json({ classes });
});

// ---------- Do'stni havola orqali 1 ga 1 bellashuvga chaqirish ----------
app.post('/api/duels/friend/create', requireAuth, (req: express.Request & { user?: VerifiedUser }, res) => {
  const user = req.user!;
  if (!hasFeatureAccess(user.uid, isServerAdmin(user), 'duel_1v1')) {
    res.status(403).json({ error: "1 ga 1 bellashuv hozircha Premium tarifda mavjud." });
    return;
  }
  const rawDiff = String(req.body?.difficulty || 'medium');
  const difficulty: Difficulty = VALID_DIFFICULTIES.includes(rawDiff as Difficulty)
    ? (rawDiff as Difficulty)
    : 'medium';
  const joinCode = generateJoinCode();
  const questions: InternalQuestion[] = [];
  for (let i = 0; i < 6; i++) {
    questions.push(generateQuestion(i % 2 === 0 ? 'quick_calc' : 'equation', difficulty));
  }
  const record: TeacherDuelRoomRecord = {
    joinCode,
    setId: `friend_${joinCode}`,
    title: `${user.name.split(' ')[0]} taklif qilgan bellashuv`,
    groupName: "Do'stlar dueli",
    topic: 'Algebra',
    difficulty,
    questionTimeSec: defaultDuelTimeLimit(difficulty),
    teacherId: user.uid,
    teacherName: user.name,
    source: 'teacher',
    questions,
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  store.duelRooms[joinCode] = record;
  saveStore();
  res.json({
    joinCode,
    lobby: {
      joinCode: record.joinCode,
      setId: record.setId,
      title: record.title,
      groupName: record.groupName,
      topic: record.topic,
      difficulty: record.difficulty,
      questionTimeSec: record.questionTimeSec,
      questionCount: record.questions.length,
      teacherName: record.teacherName,
      source: record.source,
      waitingCount: 0,
      createdAt: record.createdAt,
    },
  });
});

app.get('/api/billing/plans', (_req, res) => {
  res.json({
    freePeriodEnabled: store.platformConfig.freePeriodEnabled,
    freePeriodLabel: store.platformConfig.freePeriodLabel,
    featureAccess: { ...store.platformConfig.featureAccess },
    plans: store.plans.filter((p) => p.active),
    paymentMode: PAYMENT_MODE,
    paymeAvailable: PAYMENT_MODE === 'test' || Boolean(PAYME_MERCHANT_ID && PAYME_SECRET_KEY),
    clickAvailable: PAYMENT_MODE === 'test' || Boolean(CLICK_MERCHANT_ID && CLICK_SERVICE_ID && CLICK_SECRET_KEY),
  });
});

app.get('/api/billing/my-payments', requireAuth, (req: express.Request & { user?: VerifiedUser }, res) => {
  const uid = req.user!.uid;
  const mine = store.payments
    .filter((p) => p.uid === uid)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 50);
  res.json({ payments: mine });
});

app.post('/api/billing/check-promo', requireAuth, (req: express.Request & { user?: VerifiedUser }, res) => {
  const planId = String(req.body?.planId || '');
  const code = String(req.body?.code || '').trim().toUpperCase();
  const plan = store.plans.find((p) => p.id === planId && p.active);
  if (!plan) {
    res.status(404).json({ error: 'Tanlangan tarif topilmadi.' });
    return;
  }
  const { promo, error } = findValidPromo(code);
  if (error || !promo) {
    res.status(400).json({ error: error || 'Promokod yaroqsiz.' });
    return;
  }
  const pricing = computePlanFinalPrice(plan, promo);
  res.json({
    valid: true,
    code: promo.code,
    promoDiscountPercent: promo.discountPercent,
    ...pricing,
  });
});

app.post('/api/payments/create', requireAuth, (req: express.Request & { user?: VerifiedUser }, res) => {
  const user = req.user!;
  const planId = String(req.body?.planId || '');
  const provider = String(req.body?.provider || '') === 'click' ? 'click' : 'payme';
  const promoCodeRaw = String(req.body?.promoCode || '').trim().toUpperCase();

  const plan = store.plans.find((p) => p.id === planId && p.active);
  if (!plan) {
    res.status(404).json({ error: 'Tarif topilmadi yoki faol emas.' });
    return;
  }

  let appliedPromo: PromoCode | null = null;
  if (promoCodeRaw) {
    const resPromo = findValidPromo(promoCodeRaw);
    if (resPromo.error || !resPromo.promo) {
      res.status(400).json({ error: resPromo.error || 'Promokod yaroqsiz.' });
      return;
    }
    appliedPromo = resPromo.promo;
  }

  if (PAYMENT_MODE === 'live') {
    const configured =
      provider === 'payme'
        ? Boolean(PAYME_MERCHANT_ID && PAYME_SECRET_KEY)
        : Boolean(CLICK_MERCHANT_ID && CLICK_SERVICE_ID && CLICK_SECRET_KEY);
    if (!configured) {
      res.status(503).json({
        error: `${provider === 'payme' ? 'Payme' : 'Click'} server kalitlari hali sozlanmagan.`,
      });
      return;
    }
  }

  const pricing = computePlanFinalPrice(plan, appliedPromo);
  const id = `pay_${crypto.randomUUID().slice(0, 12)}`;
  const orderId = `HL-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  const payment: PaymentRecord = {
    id,
    orderId,
    uid: user.uid,
    userName: user.name.slice(0, 80),
    planId: plan.id,
    planName: plan.name,
    provider,
    mode: PAYMENT_MODE,
    baseAmountUzs: pricing.baseAmountUzs,
    discountPercent: pricing.discountPercent,
    promoCode: appliedPromo?.code,
    finalAmountUzs: pricing.finalAmountUzs,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  store.payments.unshift(payment);
  if (store.payments.length > 1000) store.payments = store.payments.slice(0, 1000);
  saveStore();

  appendAuditLog({
    actorUid: user.uid,
    actorName: user.name,
    actorRole: 'user',
    action: "To'lov buyurtmasi yaratildi",
    targetType: 'payment',
    targetId: payment.id,
    details: `${provider.toUpperCase()} (${PAYMENT_MODE}) · ${plan.name} · ${pricing.finalAmountUzs} so'm · ${orderId}`,
  });

  res.json({
    payment,
    testToken: PAYMENT_MODE === 'test' ? signTestOrderToken(orderId, user.uid) : undefined,
    providerTestMode: PAYMENT_MODE === 'test',
  });
});

app.post('/api/payments/test-confirm', requireAuth, (req: express.Request & { user?: VerifiedUser }, res) => {
  if (PAYMENT_MODE !== 'test') {
    res.status(403).json({ error: "Test rejimida tasdiqlash o'chirilgan." });
    return;
  }
  const user = req.user!;
  const orderId = String(req.body?.orderId || '').trim();
  const testToken = String(req.body?.testToken || '').trim();
  const outcome = String(req.body?.outcome || 'paid');

  const payment = store.payments.find((p) => p.orderId === orderId);
  if (!payment) {
    res.status(404).json({ error: "To'lov buyurtmasi topilmadi." });
    return;
  }
  if (payment.uid !== user.uid && !isServerAdmin(user)) {
    res.status(403).json({ error: "Bu to'lovni tasdiqlash huquqingiz yo'q." });
    return;
  }
  if (payment.uid === user.uid && !verifyTestOrderToken(orderId, user.uid, testToken)) {
    res.status(403).json({ error: "To'lov tasdiqlash belgisi yaroqsiz." });
    return;
  }
  if (payment.status !== 'pending') {
    res.status(400).json({ error: "Bu to'lov allaqachon yakunlangan." });
    return;
  }

  if (outcome === 'failed' || outcome === 'cancelled') {
    payment.status = outcome;
    saveStore();
    appendAuditLog({
      actorUid: user.uid,
      actorName: user.name,
      actorRole: isServerAdmin(user) ? 'admin' : 'user',
      action: outcome === 'cancelled' ? "Test to'lov bekor qilindi" : "Test to'lov rad etildi",
      targetType: 'payment',
      targetId: payment.id,
      details: `${payment.provider.toUpperCase()} · ${payment.orderId} · Premium yoqilmadi`,
    });
    res.json({
      payment,
      access: computeUserAccessState(user),
    });
    return;
  }

  const plan = store.plans.find((p) => p.id === payment.planId);
  const durationDays = plan ? plan.durationDays : 30;
  if (payment.promoCode) {
    const promo = store.promoCodes.find((p) => p.code.toUpperCase() === payment.promoCode?.toUpperCase());
    if (promo && promo.active && (promo.maxUses === 0 || promo.usedCount < promo.maxUses)) {
      promo.usedCount += 1;
    }
  }
  payment.status = 'paid';
  payment.paidAt = new Date().toISOString();
  payment.externalTxId = `TEST_${payment.provider.toUpperCase()}_${Date.now()}`;
  activateSubscriptionForPayment(payment, durationDays);

  appendAuditLog({
    actorUid: user.uid,
    actorName: user.name,
    actorRole: isServerAdmin(user) ? 'admin' : 'user',
    action: "Test to'lov serverda tasdiqlandi",
    targetType: 'payment',
    targetId: payment.id,
    details: `${payment.provider.toUpperCase()} · ${payment.planName} · ${payment.finalAmountUzs} so'm · ${payment.orderId}`,
  });

  res.json({
    payment,
    access: computeUserAccessState(user),
  });
});

// Ready Payme Merchant JSON-RPC Webhook (activate by setting PAYME_MERCHANT_ID & PAYME_SECRET_KEY in server env)
app.post('/api/webhooks/payme', (req, res) => {
  if (!PAYME_SECRET_KEY) {
    res.status(503).json({
      error: { code: -32504, message: { uz: 'Payme server kaliti sozlanmagan' } },
    });
    return;
  }
  const expectedAuth = `Basic ${Buffer.from(`Paycom:${PAYME_SECRET_KEY}`).toString('base64')}`;
  const gotAuth = String(req.headers.authorization || '');
  if (!safeEqualText(gotAuth, expectedAuth)) {
    res.status(200).json({
      id: req.body?.id ?? null,
      error: { code: -32504, message: { uz: 'Ruxsat berilmadi' } },
    });
    return;
  }
  const { id, method, params } = req.body || {};
  const orderId = String(params?.account?.order_id || '');
  const payment = store.payments.find((p) => p.orderId === orderId && p.provider === 'payme');
  if (!payment) {
    res.json({ id, error: { code: -31050, message: { uz: 'Buyurtma topilmadi' } } });
    return;
  }
  const expectedTiyin = payment.finalAmountUzs * 100;
  if (method === 'CheckPerformTransaction') {
    if (Number(params?.amount) !== expectedTiyin) {
      res.json({ id, error: { code: -31001, message: { uz: "Noto'g'ri summa" } } });
      return;
    }
    res.json({ id, result: { allow: payment.status === 'pending' } });
    return;
  }
  if (method === 'PerformTransaction') {
    if (payment.status === 'pending') {
      const plan = store.plans.find((p) => p.id === payment.planId);
      payment.status = 'paid';
      payment.paidAt = new Date().toISOString();
      payment.externalTxId = String(params?.id || '');
      activateSubscriptionForPayment(payment, plan ? plan.durationDays : 30);
      appendAuditLog({
        actorUid: 'system',
        actorName: 'Payme Webhook',
        actorRole: 'system',
        action: "Payme to'lovi tasdiqlandi",
        targetType: 'payment',
        targetId: payment.id,
        details: `${payment.orderId} · ${payment.finalAmountUzs} so'm`,
      });
    }
    res.json({
      id,
      result: { transaction: payment.id, perform_time: Date.now(), state: 2 },
    });
    return;
  }
  if (method === 'CancelTransaction') {
    if (payment.status === 'pending') {
      payment.status = 'cancelled';
      saveStore();
    }
    res.json({
      id,
      result: { transaction: payment.id, cancel_time: Date.now(), state: -1 },
    });
    return;
  }
  res.json({ id, error: { code: -32601, message: { uz: 'Usul topilmadi' } } });
});

// Ready Click Prepare/Complete Webhook (activate by setting CLICK_MERCHANT_ID, CLICK_SERVICE_ID, CLICK_SECRET_KEY)
app.post('/api/webhooks/click', (req, res) => {
  if (!CLICK_SECRET_KEY || !CLICK_SERVICE_ID) {
    res.status(503).json({ error: -8, error_note: 'Click server kalitlari sozlanmagan' });
    return;
  }
  const {
    click_trans_id,
    service_id,
    merchant_trans_id,
    merchant_prepare_id,
    amount,
    action,
    sign_time,
    sign_string,
  } = req.body || {};

  const isPrepare = Number(action) === 0;
  const rawSign = isPrepare
    ? `${click_trans_id}${service_id}${CLICK_SECRET_KEY}${merchant_trans_id}${amount}${action}${sign_time}`
    : `${click_trans_id}${service_id}${CLICK_SECRET_KEY}${merchant_trans_id}${merchant_prepare_id || ''}${amount}${action}${sign_time}`;
  const computed = crypto.createHash('md5').update(rawSign).digest('hex');
  if (!safeEqualText(computed.toLowerCase(), String(sign_string || '').toLowerCase())) {
    res.json({ error: -1, error_note: 'SIGN CHECK FAILED' });
    return;
  }

  const payment = store.payments.find((p) => p.orderId === String(merchant_trans_id) && p.provider === 'click');
  if (!payment) {
    res.json({ error: -5, error_note: 'Order not found' });
    return;
  }
  if (Math.round(Number(amount)) !== payment.finalAmountUzs) {
    res.json({ error: -2, error_note: 'Incorrect parameter amount' });
    return;
  }

  if (isPrepare) {
    res.json({
      click_trans_id,
      merchant_trans_id,
      merchant_prepare_id: payment.id,
      error: 0,
      error_note: 'Success',
    });
    return;
  }

  if (Number(action) === 1) {
    if (payment.status === 'pending') {
      const plan = store.plans.find((p) => p.id === payment.planId);
      payment.status = 'paid';
      payment.paidAt = new Date().toISOString();
      payment.externalTxId = String(click_trans_id || '');
      activateSubscriptionForPayment(payment, plan ? plan.durationDays : 30);
      appendAuditLog({
        actorUid: 'system',
        actorName: 'Click Webhook',
        actorRole: 'system',
        action: "Click to'lovi tasdiqlandi",
        targetType: 'payment',
        targetId: payment.id,
        details: `${payment.orderId} · ${payment.finalAmountUzs} so'm`,
      });
    }
    res.json({
      click_trans_id,
      merchant_trans_id,
      merchant_confirm_id: payment.id,
      error: 0,
      error_note: 'Success',
    });
    return;
  }

  res.json({ error: -3, error_note: 'Action not found' });
});

// ---------- Server-Verified Admin Endpoints ----------
app.get('/api/admin/overview', requireServerAdmin, (_req, res) => {
  sweepExpiredSubscriptions();
  const paidPayments = store.payments.filter((p) => p.status === 'paid');
  const currentMonth = new Date().toISOString().slice(0, 7);
  const monthlyMap = new Map<string, { amountUzs: number; count: number }>();
  let totalRevenueUzs = 0;
  let monthlyRevenueTotalUzs = 0;

  for (const p of paidPayments) {
    const dt = (p.paidAt || p.createdAt).slice(0, 7);
    totalRevenueUzs += p.finalAmountUzs;
    if (dt === currentMonth) monthlyRevenueTotalUzs += p.finalAmountUzs;
    const prev = monthlyMap.get(dt) || { amountUzs: 0, count: 0 };
    monthlyMap.set(dt, { amountUzs: prev.amountUzs + p.finalAmountUzs, count: prev.count + 1 });
  }

  const monthlyRevenueHistory = Array.from(monthlyMap.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 12)
    .map(([month, v]) => ({ month, ...v }));

  const subs = Object.values(store.subscriptions).sort(
    (a, b) => Date.parse(b.expiresAt) - Date.parse(a.expiresAt),
  );
  const activePremiumCount = subs.filter(
    (s) => s.status === 'active' && Date.now() < Date.parse(s.expiresAt),
  ).length;

  res.json({
    platformConfig: store.platformConfig,
    plans: store.plans,
    promoCodes: store.promoCodes,
    subscriptions: subs,
    payments: store.payments.slice(0, 200),
    auditLogs: store.auditLogs.slice(0, 200),
    adminUids: store.adminUids,
    monthlyRevenueTotalUzs,
    totalRevenueUzs,
    monthlyRevenueHistory,
    activePremiumCount,
    paymentConfigStatus: {
      paymentMode: PAYMENT_MODE,
      paymeConfigured: Boolean(PAYME_MERCHANT_ID && PAYME_SECRET_KEY),
      clickConfigured: Boolean(CLICK_MERCHANT_ID && CLICK_SERVICE_ID && CLICK_SECRET_KEY),
    },
  });
});

app.put('/api/admin/config', requireServerAdmin, (req: express.Request & { user?: VerifiedUser }, res) => {
  const actor = req.user!;
  const body = req.body || {};
  if (typeof body.freePeriodEnabled === 'boolean') {
    store.platformConfig.freePeriodEnabled = body.freePeriodEnabled;
  }
  if (typeof body.freePeriodLabel === 'string') {
    store.platformConfig.freePeriodLabel = body.freePeriodLabel.trim().slice(0, 160);
  }
  if (body.featureAccess && typeof body.featureAccess === 'object') {
    for (const k of ALL_FEATURE_KEYS) {
      if (body.featureAccess[k] === 'free' || body.featureAccess[k] === 'premium') {
        store.platformConfig.featureAccess[k] = body.featureAccess[k];
      }
    }
  }
  store.platformConfig.updatedAt = new Date().toISOString();
  saveStore();
  appendAuditLog({
    actorUid: actor.uid,
    actorName: actor.name,
    actorRole: 'admin',
    action: 'Platforma sozlamalari yangilandi',
    targetType: 'config',
    details: `Tekin davr: ${store.platformConfig.freePeriodEnabled ? 'YOQIQ' : "O'CHIQ"}`,
  });
  res.json({ platformConfig: store.platformConfig });
});

app.post('/api/admin/plans', requireServerAdmin, (req: express.Request & { user?: VerifiedUser }, res) => {
  const actor = req.user!;
  const name = String(req.body?.name || '').trim().slice(0, 60);
  const priceUzs = Math.max(0, Math.round(Number(req.body?.priceUzs) || 0));
  const durationDays = Math.min(1825, Math.max(1, Math.round(Number(req.body?.durationDays) || 30)));
  const discountPercent = Math.min(90, Math.max(0, Math.round(Number(req.body?.discountPercent) || 0)));
  const description = String(req.body?.description || '').trim().slice(0, 180);
  if (name.length < 2) {
    res.status(400).json({ error: 'Tarif nomini kiriting.' });
    return;
  }
  const plan: SubscriptionPlan = {
    id: `plan_${crypto.randomUUID().slice(0, 8)}`,
    name,
    priceUzs,
    durationDays,
    discountPercent,
    description,
    active: true,
    createdAt: new Date().toISOString(),
  };
  store.plans.push(plan);
  saveStore();
  appendAuditLog({
    actorUid: actor.uid,
    actorName: actor.name,
    actorRole: 'admin',
    action: "Yangi tarif qo'shildi",
    targetType: 'plan',
    targetId: plan.id,
    details: `${plan.name} · ${plan.priceUzs} so'm · ${plan.durationDays} kun · -${plan.discountPercent}%`,
  });
  res.json({ plan });
});

app.put('/api/admin/plans/:id', requireServerAdmin, (req: express.Request & { user?: VerifiedUser }, res) => {
  const actor = req.user!;
  const plan = store.plans.find((p) => p.id === req.params.id);
  if (!plan) {
    res.status(404).json({ error: 'Tarif topilmadi.' });
    return;
  }
  if (typeof req.body?.name === 'string' && req.body.name.trim().length >= 2) {
    plan.name = req.body.name.trim().slice(0, 60);
  }
  if (req.body?.priceUzs !== undefined) plan.priceUzs = Math.max(0, Math.round(Number(req.body.priceUzs) || 0));
  if (req.body?.durationDays !== undefined) {
    plan.durationDays = Math.min(1825, Math.max(1, Math.round(Number(req.body.durationDays) || 30)));
  }
  if (req.body?.discountPercent !== undefined) {
    plan.discountPercent = Math.min(90, Math.max(0, Math.round(Number(req.body.discountPercent) || 0)));
  }
  if (typeof req.body?.description === 'string') plan.description = req.body.description.trim().slice(0, 180);
  if (typeof req.body?.active === 'boolean') plan.active = req.body.active;
  saveStore();
  appendAuditLog({
    actorUid: actor.uid,
    actorName: actor.name,
    actorRole: 'admin',
    action: 'Tarif tahrirlandi',
    targetType: 'plan',
    targetId: plan.id,
    details: `${plan.name} · ${plan.priceUzs} so'm · ${plan.active ? 'Faol' : 'Nofaol'}`,
  });
  res.json({ plan });
});

app.delete('/api/admin/plans/:id', requireServerAdmin, (req: express.Request & { user?: VerifiedUser }, res) => {
  const actor = req.user!;
  const idx = store.plans.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Tarif topilmadi.' });
    return;
  }
  const [removed] = store.plans.splice(idx, 1);
  saveStore();
  appendAuditLog({
    actorUid: actor.uid,
    actorName: actor.name,
    actorRole: 'admin',
    action: "Tarif o'chirildi",
    targetType: 'plan',
    targetId: removed.id,
    details: removed.name,
  });
  res.json({ ok: true });
});

app.post('/api/admin/promos', requireServerAdmin, (req: express.Request & { user?: VerifiedUser }, res) => {
  const actor = req.user!;
  const code = String(req.body?.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
  const discountPercent = Math.min(90, Math.max(1, Math.round(Number(req.body?.discountPercent) || 10)));
  const maxUses = Math.max(0, Math.round(Number(req.body?.maxUses) || 100));
  const expiresAt = typeof req.body?.expiresAt === 'string' && req.body.expiresAt ? req.body.expiresAt : undefined;
  if (code.length < 3) {
    res.status(400).json({ error: 'Promokod kamida 3 ta belgidan iborat bo\'lsin.' });
    return;
  }
  if (store.promoCodes.some((p) => p.code.toUpperCase() === code)) {
    res.status(409).json({ error: 'Bu promokod allaqachon mavjud.' });
    return;
  }
  const promo: PromoCode = {
    id: `promo_${crypto.randomUUID().slice(0, 8)}`,
    code,
    discountPercent,
    maxUses,
    usedCount: 0,
    expiresAt,
    active: true,
    createdAt: new Date().toISOString(),
  };
  store.promoCodes.unshift(promo);
  saveStore();
  appendAuditLog({
    actorUid: actor.uid,
    actorName: actor.name,
    actorRole: 'admin',
    action: "Yangi promokod qo'shildi",
    targetType: 'promo',
    targetId: promo.id,
    details: `${promo.code} · -${promo.discountPercent}% · limit: ${promo.maxUses}`,
  });
  res.json({ promo });
});

app.put('/api/admin/promos/:id', requireServerAdmin, (req: express.Request & { user?: VerifiedUser }, res) => {
  const actor = req.user!;
  const promo = store.promoCodes.find((p) => p.id === req.params.id);
  if (!promo) {
    res.status(404).json({ error: 'Promokod topilmadi.' });
    return;
  }
  if (typeof req.body?.active === 'boolean') promo.active = req.body.active;
  if (req.body?.discountPercent !== undefined) {
    promo.discountPercent = Math.min(90, Math.max(1, Math.round(Number(req.body.discountPercent) || 10)));
  }
  if (req.body?.maxUses !== undefined) promo.maxUses = Math.max(0, Math.round(Number(req.body.maxUses) || 0));
  saveStore();
  appendAuditLog({
    actorUid: actor.uid,
    actorName: actor.name,
    actorRole: 'admin',
    action: 'Promokod yangilandi',
    targetType: 'promo',
    targetId: promo.id,
    details: `${promo.code} · ${promo.active ? 'Faol' : 'Nofaol'}`,
  });
  res.json({ promo });
});

app.delete('/api/admin/promos/:id', requireServerAdmin, (req: express.Request & { user?: VerifiedUser }, res) => {
  const actor = req.user!;
  const idx = store.promoCodes.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Promokod topilmadi.' });
    return;
  }
  const [removed] = store.promoCodes.splice(idx, 1);
  saveStore();
  appendAuditLog({
    actorUid: actor.uid,
    actorName: actor.name,
    actorRole: 'admin',
    action: "Promokod o'chirildi",
    targetType: 'promo',
    targetId: removed.id,
    details: removed.code,
  });
  res.json({ ok: true });
});

app.post('/api/admin/subscriptions/grant', requireServerAdmin, (req: express.Request & { user?: VerifiedUser }, res) => {
  const actor = req.user!;
  const uid = String(req.body?.uid || '').trim();
  const displayName = String(req.body?.displayName || uid).trim().slice(0, 80);
  const durationDays = Math.min(1825, Math.max(1, Math.round(Number(req.body?.durationDays) || 30)));
  if (!uid) {
    res.status(400).json({ error: 'Foydalanuvchini tanlang.' });
    return;
  }
  const now = Date.now();
  const expiresAt = new Date(now + durationDays * 24 * 60 * 60 * 1000).toISOString();
  const sub: UserSubscription = {
    uid,
    displayName,
    planId: 'manual_admin',
    planName: `Admin bergan (${durationDays} kun)`,
    status: 'active',
    startedAt: new Date(now).toISOString(),
    expiresAt,
    grantedBy: 'admin',
  };
  store.subscriptions[uid] = sub;
  saveStore();
  appendAuditLog({
    actorUid: actor.uid,
    actorName: actor.name,
    actorRole: 'admin',
    action: "Premium qo'lda berildi",
    targetType: 'subscription',
    targetId: uid,
    details: `${displayName} · ${durationDays} kun`,
  });
  sendToUser(uid, {
    type: 'notif:live',
    title: 'Premium faollashtirildi!',
    body: `Admin sizga ${durationDays} kunlik Premium taqdim etdi.`,
  });
  res.json({ subscription: sub });
});

app.post('/api/admin/subscriptions/revoke', requireServerAdmin, (req: express.Request & { user?: VerifiedUser }, res) => {
  const actor = req.user!;
  const uid = String(req.body?.uid || '').trim();
  const sub = store.subscriptions[uid];
  if (!sub) {
    res.status(404).json({ error: 'Bu foydalanuvchida faol Premium topilmadi.' });
    return;
  }
  sub.status = 'revoked';
  sub.expiresAt = new Date().toISOString();
  saveStore();
  appendAuditLog({
    actorUid: actor.uid,
    actorName: actor.name,
    actorRole: 'admin',
    action: 'Premium bekor qilindi',
    targetType: 'subscription',
    targetId: uid,
    details: `${sub.displayName || uid} — bepul tarifga o'tkazildi`,
  });
  sendToUser(uid, {
    type: 'notif:live',
    title: 'Premium bekor qilindi',
    body: "Hisobingiz bepul tarifga o'tkazildi.",
  });
  res.json({ subscription: sub });
});

app.post('/api/admin/admins', requireServerAdmin, (req: express.Request & { user?: VerifiedUser }, res) => {
  const actor = req.user!;
  if (!isRootServerAdmin(actor)) {
    res.status(403).json({ error: 'Admin huquqlarini faqat asosiy server administratori o\'zgartira oladi.' });
    return;
  }
  const targetUid = String(req.body?.uid || '').trim();
  const action = String(req.body?.action || 'add');
  if (!targetUid) {
    res.status(400).json({ error: 'Foydalanuvchi ID kiritilmadi.' });
    return;
  }
  if (action === 'remove') {
    store.adminUids = store.adminUids.filter((id) => id !== targetUid);
  } else if (!store.adminUids.includes(targetUid)) {
    store.adminUids.push(targetUid);
  }
  saveStore();
  appendAuditLog({
    actorUid: actor.uid,
    actorName: actor.name,
    actorRole: 'admin',
    action: action === 'remove' ? 'Admin huquqi olindi' : 'Admin huquqi berildi',
    targetType: 'admin',
    targetId: targetUid,
    details: `UID: ${targetUid}`,
  });
  res.json({ adminUids: store.adminUids });
});

app.post('/api/admin/log-action', requireServerAdmin, (req: express.Request & { user?: VerifiedUser }, res) => {
  const actor = req.user!;
  const action = String(req.body?.action || '').trim().slice(0, 100);
  const targetType = String(req.body?.targetType || 'user');
  const allowedTargets = new Set(['user', 'teacher', 'report', 'lesson', 'comment', 'config', 'plan', 'promo', 'subscription', 'payment', 'admin']);
  const safeTarget = (allowedTargets.has(targetType) ? targetType : 'user') as AuditLogRecord['targetType'];
  if (!action) {
    res.status(400).json({ error: 'Amal nomi kiritilmadi.' });
    return;
  }
  appendAuditLog({
    actorUid: actor.uid,
    actorName: actor.name,
    actorRole: 'admin',
    action,
    targetType: safeTarget,
    targetId: req.body?.targetId ? String(req.body.targetId).slice(0, 80) : undefined,
    details: String(req.body?.details || '').slice(0, 300),
  });
  res.json({ ok: true });
});

// ---------- WebSocket Server (Chat + 1v1 Duel + Live Notifications) ----------
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

interface ClientSocket {
  ws: WebSocket;
  user: VerifiedUser;
  role: UserRole;
}

const clientsByUid = new Map<string, Set<ClientSocket>>();

function sendToUser(uid: string, payload: unknown) {
  const sockets = clientsByUid.get(uid);
  if (!sockets) return;
  const data = JSON.stringify(payload);
  for (const s of sockets) {
    if (s.ws.readyState === WebSocket.OPEN) {
      s.ws.send(data);
    }
  }
}

interface DuelPlayer {
  uid: string;
  name: string;
  picture?: string;
  score: number;
  answeredIndices: Set<number>;
}

interface DuelRoom {
  id: string;
  joinCode?: string;
  title?: string;
  groupName?: string;
  difficulty: Difficulty;
  timeLimitSec: number;
  players: [DuelPlayer, DuelPlayer];
  questions: InternalQuestion[];
  currentIndex: number;
  active: boolean;
  roundStartAt: number;
  roundTimer?: ReturnType<typeof setTimeout>;
}

const ALL_DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'very_hard'];

const duelQueue: Record<Difficulty, { uid: string; name: string; picture?: string }[]> = {
  easy: [],
  medium: [],
  hard: [],
  very_hard: [],
};
const groupDuelQueues = new Map<string, { uid: string; name: string; picture?: string }[]>();
const activeDuels = new Map<string, DuelRoom>();

function removeUserFromAllDuelQueues(uid: string) {
  ALL_DIFFICULTIES.forEach((d) => {
    duelQueue[d] = duelQueue[d].filter((p) => p.uid !== uid);
  });
  for (const [code, q] of groupDuelQueues.entries()) {
    const filtered = q.filter((p) => p.uid !== uid);
    if (filtered.length === 0) groupDuelQueues.delete(code);
    else groupDuelQueues.set(code, filtered);
  }
}

function clearRoomTimer(room: DuelRoom) {
  if (room.roundTimer) {
    clearTimeout(room.roundTimer);
    room.roundTimer = undefined;
  }
}

function broadcastDuel(room: DuelRoom, payload: unknown) {
  sendToUser(room.players[0].uid, payload);
  sendToUser(room.players[1].uid, payload);
}

function advanceOrFinishDuel(room: DuelRoom, delayMs = 1100) {
  clearRoomTimer(room);
  room.currentIndex += 1;
  if (room.currentIndex >= room.questions.length) {
    room.roundTimer = setTimeout(() => finishDuel(room), delayMs);
  } else {
    room.roundStartAt = Date.now() + delayMs;
    room.roundTimer = setTimeout(() => {
      if (room.active) sendDuelState(room);
    }, delayMs);
  }
}

function sendDuelState(room: DuelRoom) {
  clearRoomTimer(room);
  const q = room.questions[room.currentIndex];
  if (!q) {
    finishDuel(room);
    return;
  }
  room.roundStartAt = Date.now();
  // IMPORTANT: Never send `answer` or `explanation` in `duel:question`!
  broadcastDuel(room, {
    type: 'duel:question',
    roomId: room.id,
    joinCode: room.joinCode,
    title: room.title,
    groupName: room.groupName,
    index: room.currentIndex,
    total: room.questions.length,
    timeLimitSec: room.timeLimitSec,
    question: { prompt: q.prompt, latex: q.latex, options: q.options },
    players: room.players.map((p) => ({ uid: p.uid, name: p.name, score: p.score, picture: p.picture })),
  });
  room.roundTimer = setTimeout(() => {
    if (!room.active) return;
    broadcastDuel(room, {
      type: 'duel:round_result',
      winnerUid: null,
      winnerName: null,
      timedOut: true,
      correctAnswer: q.answer,
      explanation: q.explanation,
      players: room.players.map((p) => ({ uid: p.uid, name: p.name, score: p.score })),
    });
    advanceOrFinishDuel(room, 1400);
  }, room.timeLimitSec * 1000);
}

function finishDuel(room: DuelRoom) {
  if (!room.active) return;
  clearRoomTimer(room);
  room.active = false;
  const [p1, p2] = room.players;
  const winnerUid = p1.score > p2.score ? p1.uid : p2.score > p1.score ? p2.uid : null;
  if (p1.score > 0) addVerifiedPoints(p1.uid, p1.name, 'duel', p1.score + (winnerUid === p1.uid ? 40 : 0), 8, 'student', p1.picture);
  if (p2.score > 0) addVerifiedPoints(p2.uid, p2.name, 'duel', p2.score + (winnerUid === p2.uid ? 40 : 0), 8, 'student', p2.picture);
  broadcastDuel(room, {
    type: 'duel:finished',
    roomId: room.id,
    winnerUid,
    players: [
      { uid: p1.uid, name: p1.name, score: p1.score, bonus: winnerUid === p1.uid ? 40 : 0 },
      { uid: p2.uid, name: p2.name, score: p2.score, bonus: winnerUid === p2.uid ? 40 : 0 },
    ],
  });
  activeDuels.delete(room.id);
}

function defaultDuelTimeLimit(difficulty: Difficulty): number {
  if (difficulty === 'easy') return 20;
  if (difficulty === 'medium') return 25;
  if (difficulty === 'hard') return 35;
  return 45;
}

wss.on('connection', (ws) => {
  let client: ClientSocket | null = null;

  ws.on('message', async (raw) => {
    try {
      const msg = JSON.parse(String(raw));

      if (msg.type === 'auth') {
        const verified = await verifyFirebaseIdToken(String(msg.token || ''));
        if (!verified) {
          ws.send(JSON.stringify({ type: 'auth:error', error: 'Token yaroqsiz.' }));
          return;
        }
        client = {
          ws,
          user: verified,
          role: msg.role === 'teacher' || msg.role === 'admin' ? msg.role : 'student',
        };
        if (!clientsByUid.has(verified.uid)) clientsByUid.set(verified.uid, new Set());
        clientsByUid.get(verified.uid)!.add(client);
        ws.send(JSON.stringify({ type: 'auth:ok', uid: verified.uid }));
        return;
      }

      if (!client) {
        ws.send(JSON.stringify({ type: 'error', error: 'Avval autentifikatsiyadan o\'ting.' }));
        return;
      }

      // Real-time Chat Notification Relay (messages are stored & secured in Firestore)
      if (msg.type === 'chat:ping') {
        const recipientId = String(msg.recipientId || '').trim();
        const preview = String(msg.preview || '').trim().slice(0, 80);
        if (!recipientId || recipientId === client.user.uid) return;
        sendToUser(recipientId, {
          type: 'notif:live',
          title: `Yangi xabar: ${client.user.name}`,
          body: preview || 'Sizga yangi xabar keldi.',
        });
        return;
      }

      // 1v1 Quick Match Duel Queue (random server-generated questions)
      if (msg.type === 'duel:queue') {
        if (!hasFeatureAccess(client.user.uid, isServerAdmin(client.user), 'duel_1v1')) {
          ws.send(JSON.stringify({ type: 'duel:error', error: "1 ga 1 bellashuv hozircha Premium tarifda mavjud." }));
          return;
        }
        const difficulty: Difficulty = VALID_DIFFICULTIES.includes(msg.difficulty) ? msg.difficulty : 'easy';
        removeUserFromAllDuelQueues(client.user.uid);
        const queue = duelQueue[difficulty];
        if (queue.length > 0 && queue[0].uid !== client.user.uid) {
          const opponent = queue.shift()!;
          const roomId = crypto.randomUUID();
          const questions: InternalQuestion[] = [];
          for (let i = 0; i < 6; i++) {
            questions.push(generateQuestion(i % 2 === 0 ? 'quick_calc' : 'equation', difficulty));
          }
          const timeLimitSec = defaultDuelTimeLimit(difficulty);
          const room: DuelRoom = {
            id: roomId,
            difficulty,
            timeLimitSec,
            players: [
              { uid: opponent.uid, name: opponent.name, picture: opponent.picture, score: 0, answeredIndices: new Set() },
              { uid: client.user.uid, name: client.user.name, picture: client.user.picture, score: 0, answeredIndices: new Set() },
            ],
            questions,
            currentIndex: 0,
            active: true,
            roundStartAt: Date.now(),
          };
          activeDuels.set(roomId, room);
          broadcastDuel(room, {
            type: 'duel:matched',
            roomId,
            difficulty,
            total: questions.length,
            timeLimitSec,
            players: room.players.map((p) => ({ uid: p.uid, name: p.name, score: 0, picture: p.picture })),
          });
          room.roundTimer = setTimeout(() => {
            if (room.active) sendDuelState(room);
          }, 1200);
        } else {
          queue.push({ uid: client.user.uid, name: client.user.name, picture: client.user.picture });
          ws.send(JSON.stringify({ type: 'duel:waiting', difficulty, queueSize: queue.length }));
        }
        return;
      }

      // 1v1 Teacher Group Room Join (same exact approved questions for both players!)
      if (msg.type === 'duel:join_room') {
        const joinCode = String(msg.joinCode || '').trim().toUpperCase();
        const record = store.duelRooms[joinCode];
        if (!record || record.status !== 'open') {
          ws.send(JSON.stringify({ type: 'duel:error', error: "Bunday faol guruh bellashuvi topilmadi." }));
          return;
        }
        removeUserFromAllDuelQueues(client.user.uid);
        const queue = groupDuelQueues.get(joinCode) || [];
        if (queue.length > 0 && queue[0].uid !== client.user.uid) {
          const opponent = queue.shift()!;
          if (queue.length === 0) groupDuelQueues.delete(joinCode);
          else groupDuelQueues.set(joinCode, queue);

          const roomId = crypto.randomUUID();
          // Clone the exact same verified question list for both players
          const questions: InternalQuestion[] = record.questions.map((q) => ({
            prompt: q.prompt,
            latex: q.latex,
            options: [...q.options],
            answer: q.answer,
            explanation: q.explanation,
          }));
          const room: DuelRoom = {
            id: roomId,
            joinCode: record.joinCode,
            title: record.title,
            groupName: record.groupName,
            difficulty: record.difficulty,
            timeLimitSec: record.questionTimeSec,
            players: [
              { uid: opponent.uid, name: opponent.name, picture: opponent.picture, score: 0, answeredIndices: new Set() },
              { uid: client.user.uid, name: client.user.name, picture: client.user.picture, score: 0, answeredIndices: new Set() },
            ],
            questions,
            currentIndex: 0,
            active: true,
            roundStartAt: Date.now(),
          };
          activeDuels.set(roomId, room);
          broadcastDuel(room, {
            type: 'duel:matched',
            roomId,
            joinCode: record.joinCode,
            title: record.title,
            groupName: record.groupName,
            difficulty: record.difficulty,
            total: questions.length,
            timeLimitSec: record.questionTimeSec,
            players: room.players.map((p) => ({ uid: p.uid, name: p.name, score: 0, picture: p.picture })),
          });
          room.roundTimer = setTimeout(() => {
            if (room.active) sendDuelState(room);
          }, 1200);
        } else {
          queue.push({ uid: client.user.uid, name: client.user.name, picture: client.user.picture });
          groupDuelQueues.set(joinCode, queue);
          ws.send(
            JSON.stringify({
              type: 'duel:waiting',
              difficulty: record.difficulty,
              joinCode: record.joinCode,
              title: record.title,
              groupName: record.groupName,
              queueSize: queue.length,
            }),
          );
        }
        return;
      }

      if (msg.type === 'duel:cancel') {
        removeUserFromAllDuelQueues(client.user.uid);
        ws.send(JSON.stringify({ type: 'duel:cancelled' }));
        return;
      }

      if (msg.type === 'duel:answer') {
        const room = activeDuels.get(String(msg.roomId || ''));
        if (!room || !room.active) return;
        const player = room.players.find((p) => p.uid === client!.user.uid);
        if (!player) return;
        if (msg.index !== room.currentIndex || player.answeredIndices.has(room.currentIndex)) return;
        if (Date.now() - room.roundStartAt < 250) return;

        player.answeredIndices.add(room.currentIndex);
        const q = room.questions[room.currentIndex];
        const numericAnswer = Number(msg.answer);
        const correct = Number.isFinite(numericAnswer) && Math.abs(numericAnswer - q.answer) < 1e-5;
        if (correct) {
          player.score += room.difficulty === 'very_hard' ? 45 : room.difficulty === 'hard' ? 35 : 30;
          broadcastDuel(room, {
            type: 'duel:round_result',
            winnerUid: player.uid,
            winnerName: player.name,
            correctAnswer: q.answer,
            explanation: q.explanation,
            players: room.players.map((p) => ({ uid: p.uid, name: p.name, score: p.score })),
          });
          advanceOrFinishDuel(room, q.explanation ? 1800 : 1000);
        } else {
          ws.send(JSON.stringify({ type: 'duel:wrong', index: room.currentIndex }));
          if (room.players.every((p) => p.answeredIndices.has(room.currentIndex))) {
            broadcastDuel(room, {
              type: 'duel:round_result',
              winnerUid: null,
              winnerName: null,
              correctAnswer: q.answer,
              explanation: q.explanation,
              players: room.players.map((p) => ({ uid: p.uid, name: p.name, score: p.score })),
            });
            advanceOrFinishDuel(room, q.explanation ? 1800 : 1000);
          }
        }
      }
    } catch (err) {
      console.error('WS error:', err);
    }
  });

  ws.on('close', () => {
    if (!client) return;
    const set = clientsByUid.get(client.user.uid);
    if (set) {
      set.delete(client);
      if (set.size === 0) clientsByUid.delete(client.user.uid);
    }
    removeUserFromAllDuelQueues(client.user.uid);
  });
});

// ---------- Vite / Static Serving ----------
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  sweepExpiredSubscriptions();
  setInterval(sweepExpiredSubscriptions, 60 * 60 * 1000);

  const PORT = Number(process.env.PORT || 3000);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`HisobLab server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
