import { getCurrentIdToken } from './firebase';
import {
  AdminOverviewResponse,
  AiLessonContext,
  AiPracticeQuestion,
  AiTutorResponse,
  AuditLogRecord,
  ChatMessage,
  DailyChallengeStatus,
  Difficulty,
  DuelLobbyPublic,
  DuelQuestionItem,
  FeatureAccessMode,
  FeatureKey,
  GameType,
  LeaderboardEntry,
  MathTopic,
  PaymentRecord,
  PlatformConfig,
  PromoCode,
  SubscriptionPlan,
  UserAccessState,
  UserSubscription,
  WeeklyClassEntry,
} from '../types';

async function authHeaders(): Promise<Record<string, string>> {
  const token = await getCurrentIdToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

export async function uploadFile(
  file: File,
  kind: 'submission' | 'qa' = 'submission',
): Promise<{ fileUrl: string; fileName: string; fileType: string }> {
  const formData = new FormData();
  formData.append('kind', kind);
  formData.append('file', file);
  const headers = await authHeaders();
  const res = await fetch('/api/upload', {
    method: 'POST',
    headers,
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Fayl yuklashda xatolik yuz berdi.');
  }
  return data;
}

export interface GameQuestion {
  index: number;
  prompt: string;
  latex?: string;
  options: number[];
}

export interface GameStartResponse {
  sessionId: string;
  gameType: GameType;
  difficulty: Difficulty;
  durationSec: number;
  totalQuestions: number;
  question: GameQuestion;
}

export async function startGameSession(
  gameType: Exclude<GameType, 'duel'>,
  difficulty: Difficulty,
  grade = 8,
): Promise<GameStartResponse> {
  const headers = await authHeaders();
  const res = await fetch('/api/games/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ gameType, difficulty, grade }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "O'yinni boshlashda xatolik.");
  return data;
}

export async function submitGameAnswer(sessionId: string, answer: number, questionIndex: number): Promise<{
  correct: boolean;
  correctAnswer: number;
  pointsAwarded: number;
  totalScore: number;
  combo: number;
  finished: boolean;
  nextQuestion?: GameQuestion;
  receipt?: string;
  timeExpired?: boolean;
}> {
  const headers = await authHeaders();
  const res = await fetch('/api/games/answer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ sessionId, answer, questionIndex }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Javobni tekshirishda xatolik.');
  return data;
}

export async function finishGameSession(sessionId: string): Promise<{
  totalScore: number;
  correctCount: number;
  totalQuestions: number;
  receipt: string;
  verified: boolean;
}> {
  const headers = await authHeaders();
  const res = await fetch('/api/games/finish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ sessionId }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "O'yinni yakunlashda xatolik.");
  return data;
}

export async function fetchServerLeaderboard(): Promise<LeaderboardEntry[]> {
  const res = await fetch('/api/leaderboard');
  if (!res.ok) return [];
  const data = await res.json();
  return data.entries || [];
}

export async function fetchChatHistory(roomId: string): Promise<ChatMessage[]> {
  const headers = await authHeaders();
  const res = await fetch(`/api/chat/${encodeURIComponent(roomId)}`, { headers });
  if (!res.ok) return [];
  const data = await res.json();
  return data.messages || [];
}

export async function fetchChatRooms(): Promise<{ roomId: string; lastMessage: ChatMessage; unreadCount: number }[]> {
  const headers = await authHeaders();
  const res = await fetch('/api/chat-rooms', { headers });
  if (!res.ok) return [];
  const data = await res.json();
  return data.rooms || [];
}

export function getWebSocketUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export function buildChatRoomId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('__');
}

export interface AiGenerateResponse {
  questions: DuelQuestionItem[];
  verifiedCount: number;
  suspiciousCount: number;
  rateLimit: {
    remainingShort: number;
    remainingDaily: number;
  };
}

export async function generateAiDuelQuestions(params: {
  topic: MathTopic;
  difficulty: Difficulty;
  count: number;
}): Promise<AiGenerateResponse> {
  const headers = await authHeaders();
  const res = await fetch('/api/duels/ai-generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "AI savollarini yaratib bo'lmadi.");
  }
  return data;
}

export async function verifyDuelQuestion(question: {
  prompt: string;
  latex?: string;
  expression?: string;
  options: number[];
  answer: number;
  explanation?: string;
  source?: 'teacher' | 'ai';
}): Promise<{
  verificationStatus: 'verified' | 'suspicious';
  verificationNote: string;
}> {
  const headers = await authHeaders();
  const res = await fetch('/api/duels/verify-question', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(question),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Savolni tekshirib bo'lmadi.");
  }
  return data;
}

export async function openTeacherDuelRoom(params: {
  setId: string;
  title: string;
  groupName: string;
  topic: MathTopic;
  difficulty: Difficulty;
  questionTimeSec: number;
  questions: DuelQuestionItem[];
}): Promise<{ lobby: DuelLobbyPublic }> {
  const headers = await authHeaders();
  const res = await fetch('/api/duels/rooms/open', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Bellashuvni ochib bo'lmadi.");
  }
  return data;
}

export async function fetchOpenDuelLobbies(): Promise<DuelLobbyPublic[]> {
  const headers = await authHeaders();
  const res = await fetch('/api/duels/lobbies', { headers });
  if (!res.ok) return [];
  const data = await res.json();
  return data.lobbies || [];
}

export async function closeTeacherDuelRoom(joinCode: string): Promise<void> {
  const headers = await authHeaders();
  const res = await fetch(`/api/duels/rooms/${encodeURIComponent(joinCode)}/close`, {
    method: 'POST',
    headers,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Bellashuvni yopib bo'lmadi.");
  }
}

export interface AiQuotaResponse {
  used: number;
  remainingDaily: number;
  dailyLimit: number;
  lockedByAssessment: boolean;
}

export async function fetchAiQuota(): Promise<AiQuotaResponse> {
  const headers = await authHeaders();
  const res = await fetch('/api/ai/quota', { headers });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "AI limit ma'lumotini olib bo'lmadi.");
  }
  return data;
}

export async function askAiTutor(params: {
  question: string;
  imageFile?: File | null;
  lessonContext?: AiLessonContext | null;
}): Promise<AiTutorResponse> {
  const headers = await authHeaders();
  const formData = new FormData();
  formData.append('question', params.question);
  if (params.imageFile) {
    formData.append('image', params.imageFile);
  }
  if (params.lessonContext) {
    formData.append('lessonTitle', params.lessonContext.title);
    formData.append('lessonTopic', params.lessonContext.topic);
    formData.append('lessonGrade', String(params.lessonContext.grade));
    if (params.lessonContext.latexFormula) {
      formData.append('lessonLatex', params.lessonContext.latexFormula);
    }
    if (params.lessonContext.summary) {
      formData.append('lessonSummary', params.lessonContext.summary);
    }
  }
  const res = await fetch('/api/ai/tutor', {
    method: 'POST',
    headers,
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "AI yordamchidan javob olib bo'lmadi.");
  }
  return data;
}

export async function generateLessonPractice(lesson: AiLessonContext): Promise<{
  questions: AiPracticeQuestion[];
  reminder: string;
  remainingDaily: number;
  dailyLimit: number;
}> {
  const headers = await authHeaders();
  const res = await fetch('/api/ai/lesson-practice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({
      lessonTitle: lesson.title,
      topic: lesson.topic,
      grade: lesson.grade,
      latexFormula: lesson.latexFormula || '',
      summary: lesson.summary || '',
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Mashq savollarini yaratib bo'lmadi.");
  }
  return data;
}

// ---------- Stage 7: Access, Billing, Payments & Admin ----------
export async function fetchMyAccess(): Promise<UserAccessState> {
  const headers = await authHeaders();
  const res = await fetch('/api/me/access', { headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Kirish huquqlarini olib bo'lmadi.");
  return data;
}

export interface BillingPlansResponse {
  freePeriodEnabled: boolean;
  freePeriodLabel: string;
  featureAccess: Record<FeatureKey, FeatureAccessMode>;
  plans: SubscriptionPlan[];
  paymentMode: 'test' | 'live';
  paymeAvailable: boolean;
  clickAvailable: boolean;
}

export async function fetchBillingPlans(): Promise<BillingPlansResponse> {
  const res = await fetch('/api/billing/plans');
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Tariflarni yuklab bo'lmadi.");
  return data;
}

export async function fetchMyPayments(): Promise<PaymentRecord[]> {
  const headers = await authHeaders();
  const res = await fetch('/api/billing/my-payments', { headers });
  if (!res.ok) return [];
  const data = await res.json();
  return data.payments || [];
}

export async function checkPromoCode(planId: string, code: string): Promise<{
  valid: boolean;
  code: string;
  promoDiscountPercent: number;
  baseAmountUzs: number;
  discountPercent: number;
  finalAmountUzs: number;
}> {
  const headers = await authHeaders();
  const res = await fetch('/api/billing/check-promo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ planId, code }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Promokod yaroqsiz.');
  return data;
}

export async function createPaymentOrder(params: {
  planId: string;
  provider: 'payme' | 'click';
  promoCode?: string;
}): Promise<{
  payment: PaymentRecord;
  testToken?: string;
  providerTestMode: boolean;
}> {
  const headers = await authHeaders();
  const res = await fetch('/api/payments/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "To'lov buyurtmasini yaratib bo'lmadi.");
  return data;
}

export async function confirmTestPayment(params: {
  orderId: string;
  testToken: string;
  outcome: 'paid' | 'failed' | 'cancelled';
}): Promise<{
  payment: PaymentRecord;
  access: UserAccessState;
}> {
  const headers = await authHeaders();
  const res = await fetch('/api/payments/test-confirm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "To'lovni tasdiqlab bo'lmadi.");
  return data;
}

export async function fetchAdminOverview(): Promise<AdminOverviewResponse> {
  const headers = await authHeaders();
  const res = await fetch('/api/admin/overview', { headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Admin ma'lumotlarini olib bo'lmadi.");
  return data;
}

export async function updatePlatformConfig(patch: Partial<PlatformConfig>): Promise<PlatformConfig> {
  const headers = await authHeaders();
  const res = await fetch('/api/admin/config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(patch),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Sozlamalarni saqlab bo\'lmadi.');
  return data.platformConfig;
}

export async function createPlan(payload: {
  name: string;
  priceUzs: number;
  durationDays: number;
  discountPercent: number;
  description?: string;
}): Promise<SubscriptionPlan> {
  const headers = await authHeaders();
  const res = await fetch('/api/admin/plans', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Tarif qo'shib bo'lmadi.");
  return data.plan;
}

export async function updatePlan(
  id: string,
  payload: Partial<Pick<SubscriptionPlan, 'name' | 'priceUzs' | 'durationDays' | 'discountPercent' | 'description' | 'active'>>,
): Promise<SubscriptionPlan> {
  const headers = await authHeaders();
  const res = await fetch(`/api/admin/plans/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Tarifni yangilab bo'lmadi.");
  return data.plan;
}

export async function deletePlan(id: string): Promise<void> {
  const headers = await authHeaders();
  const res = await fetch(`/api/admin/plans/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Tarifni o'chirib bo'lmadi.");
  }
}

export async function createPromoCode(payload: {
  code: string;
  discountPercent: number;
  maxUses: number;
  expiresAt?: string;
}): Promise<PromoCode> {
  const headers = await authHeaders();
  const res = await fetch('/api/admin/promos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Promokod qo'shib bo'lmadi.");
  return data.promo;
}

export async function updatePromoCode(
  id: string,
  payload: Partial<Pick<PromoCode, 'active' | 'discountPercent' | 'maxUses'>>,
): Promise<PromoCode> {
  const headers = await authHeaders();
  const res = await fetch(`/api/admin/promos/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Promokodni yangilab bo'lmadi.");
  return data.promo;
}

export async function deletePromoCode(id: string): Promise<void> {
  const headers = await authHeaders();
  const res = await fetch(`/api/admin/promos/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Promokodni o'chirib bo'lmadi.");
  }
}

export async function grantPremiumManual(payload: {
  uid: string;
  displayName: string;
  durationDays: number;
}): Promise<UserSubscription> {
  const headers = await authHeaders();
  const res = await fetch('/api/admin/subscriptions/grant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Premium berib bo'lmadi.");
  return data.subscription;
}

export async function revokePremiumManual(uid: string): Promise<UserSubscription> {
  const headers = await authHeaders();
  const res = await fetch('/api/admin/subscriptions/revoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ uid }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Premiumni bekor qilib bo'lmadi.");
  return data.subscription;
}

export async function manageServerAdmin(uid: string, action: 'add' | 'remove'): Promise<string[]> {
  const headers = await authHeaders();
  const res = await fetch('/api/admin/admins', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ uid, action }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Admin huquqini yangilab bo'lmadi.");
  return data.adminUids || [];
}

export async function logAdminAction(payload: {
  action: string;
  targetType: AuditLogRecord['targetType'];
  targetId?: string;
  details: string;
}): Promise<void> {
  try {
    const headers = await authHeaders();
    await fetch('/api/admin/log-action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(payload),
    });
  } catch {
    // non-fatal audit ping
  }
}

export async function logoutMediaCookie(): Promise<void> {
  try {
    await fetch('/api/auth/logout-media', { method: 'POST' });
  } catch {
    // ignore
  }
}

export async function claimLessonPoints(payload: {
  lessonId: string;
  pointsReward: number;
  grade: number;
}): Promise<{ alreadyClaimed: boolean; pointsAwarded: number; totalPoints: number; weeklyPoints: number }> {
  const headers = await authHeaders();
  const res = await fetch('/api/points/claim-lesson', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Ballni saqlab bo'lmadi.");
  return data;
}

export async function clearDemoDataServer(): Promise<void> {
  const headers = await authHeaders();
  const res = await fetch('/api/admin/demo-data/clear', {
    method: 'POST',
    headers,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Server test ma'lumotlarini o'chirib bo'lmadi.");
  }
}

export async function restoreDemoDataServer(): Promise<void> {
  const headers = await authHeaders();
  const res = await fetch('/api/admin/demo-data/restore', {
    method: 'POST',
    headers,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Server test ma'lumotlarini tiklab bo'lmadi.");
  }
}

// ---------- Kunlik masala, sinflar musobaqasi va do'stni taklif qilish ----------
export async function fetchDailyStatus(): Promise<DailyChallengeStatus> {
  const headers = await authHeaders();
  const res = await fetch('/api/daily/status', { headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Kunlik topshiriq holatini olib bo'lmadi.");
  return data;
}

export async function startDailyChallenge(grade = 8): Promise<{
  sessionId: string;
  today: string;
  practiceOnly: boolean;
  durationSec: number;
  totalQuestions: number;
  question: GameQuestion;
}> {
  const headers = await authHeaders();
  const res = await fetch('/api/daily/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ grade }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Kunlik masalani boshlab bo'lmadi.");
  return data;
}

export async function submitDailyAnswer(
  sessionId: string,
  answer: number,
  questionIndex: number,
): Promise<{
  correct: boolean;
  correctAnswer: number;
  finished: boolean;
  correctCount: number;
  totalQuestions?: number;
  pointsAwardedTotal?: number;
  dailyStreak?: number;
  practiceOnly?: boolean;
  timeExpired?: boolean;
  receipt?: string;
  nextQuestion?: GameQuestion;
}> {
  const headers = await authHeaders();
  const res = await fetch('/api/daily/answer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ sessionId, answer, questionIndex }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Javobni tekshirib bo'lmadi.");
  return data;
}

export async function fetchWeeklyClasses(): Promise<WeeklyClassEntry[]> {
  const res = await fetch('/api/classes/weekly');
  if (!res.ok) return [];
  const data = await res.json();
  return data.classes || [];
}

export async function createFriendDuelRoom(difficulty: Difficulty = 'medium'): Promise<{
  joinCode: string;
  lobby: DuelLobbyPublic;
}> {
  const headers = await authHeaders();
  const res = await fetch('/api/duels/friend/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ difficulty }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Bellashuv havolasini yaratib bo'lmadi.");
  return data;
}
