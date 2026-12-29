export type UserRole = 'student' | 'teacher' | 'admin';
export type MathTopic = 'Algebra' | 'Geometriya' | 'Mantiq' | 'Trigonometriya' | 'Ehtimollik';
export type TierName = 'Bronza' | 'Kumush' | 'Oltin' | 'Olmos';
export type GameType = 'quick_calc' | 'equation' | 'logic' | 'duel';
export type Difficulty = 'easy' | 'medium' | 'hard' | 'very_hard';
export type NavTab = 'home' | 'lessons' | 'assignments' | 'games' | 'leaderboard';
export type SecondaryView = 'qa' | 'chat' | 'admin' | 'profile' | 'premium' | 'privacy' | 'terms' | null;
export type ReportTargetType = 'teacher' | 'lesson' | 'chat' | 'question' | 'comment' | 'answer';

export interface UserPrivate {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  teacherApproved: boolean;
  blocked?: boolean;
  grade: number;
  specialty?: string;
  bio?: string;
  photoURL?: string;
  points: number;
  weeklyPoints: number;
  streak: number;
  lastActiveDate?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserPublic {
  uid: string;
  displayName: string;
  role: UserRole;
  teacherApproved: boolean;
  blocked?: boolean;
  grade: number;
  specialty?: string;
  bio?: string;
  photoURL?: string;
  points: number;
  weeklyPoints: number;
  streak: number;
  tier: TierName;
  completedLessonsCount?: number;
  helpfulAnswersCount?: number;
  badges?: string[];
  updatedAt?: string;
}

export interface Lesson {
  id: string;
  title: string;
  grade: number;
  topic: MathTopic;
  durationMinutes: number;
  summary: string;
  content: string;
  latexFormula?: string;
  videoUrl?: string;
  coverImage?: string;
  teacherId: string;
  teacherName: string;
  liveAt?: string;
  liveLink?: string;
  pointsReward: number;
  isSample?: boolean;
  createdAt?: string;
}

export interface Assignment {
  id: string;
  title: string;
  description: string;
  latexFormula?: string;
  grade: number;
  topic: MathTopic;
  dueDate: string;
  maxPoints: number;
  teacherId: string;
  teacherName: string;
  isSample?: boolean;
  createdAt?: string;
}

export interface Submission {
  id: string;
  assignmentId: string;
  studentId: string;
  studentName: string;
  studentGrade?: number;
  textAnswer?: string;
  fileUrl?: string;
  fileName?: string;
  fileType?: string;
  status: 'submitted' | 'graded';
  score?: number;
  feedback?: string;
  gradedBy?: string;
  submittedAt?: string;
  gradedAt?: string;
}

export interface LessonComment {
  id: string;
  lessonId: string;
  parentId?: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  body: string;
  createdAt?: string;
}

export interface Question {
  id: string;
  title: string;
  body: string;
  latexFormula?: string;
  imageUrl?: string;
  imageName?: string;
  topic: MathTopic;
  grade: number;
  authorId: string;
  authorName: string;
  bestAnswerId?: string;
  answersCount: number;
  createdAt?: string;
}

export interface Answer {
  id: string;
  questionId: string;
  body: string;
  latexFormula?: string;
  imageUrl?: string;
  imageName?: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  isBest: boolean;
  createdAt?: string;
}

export interface Report {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: ReportTargetType;
  targetId: string;
  targetName?: string;
  reason: string;
  status: 'open' | 'resolved';
  createdAt?: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: 'grade' | 'reply' | 'chat' | 'badge' | 'approval' | 'duel';
  read: boolean;
  createdAt?: string;
}

export interface ChatRoom {
  id: string;
  participantIds: string[];
  participantNames: Record<string, string>;
  hasReport: boolean;
  lastReportId?: string;
  lastMessageText?: string;
  lastMessageSenderId?: string;
  lastMessageAt?: string;
  updatedAt?: string;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  recipientId: string;
  text: string;
  createdAt: string;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  grade: number;
  points: number;
  weeklyPoints: number;
  streak: number;
  tier: TierName;
  gameScores: {
    quick_calc: number;
    equation: number;
    logic: number;
    duel: number;
  };
  photoURL?: string;
  role: UserRole;
}

export type DuelQuestionSource = 'teacher' | 'ai';
export type DuelVerificationStatus = 'verified' | 'suspicious';

export interface DuelQuestionItem {
  id: string;
  prompt: string;
  latex?: string;
  expression?: string;
  options: number[];
  answer: number;
  explanation?: string;
  source: DuelQuestionSource;
  verificationStatus: DuelVerificationStatus;
  verificationNote?: string;
  approved: boolean;
}

export interface DuelSet {
  id: string;
  title: string;
  groupName: string;
  joinCode?: string;
  topic: MathTopic;
  difficulty: Difficulty;
  questionTimeSec: number;
  teacherId: string;
  teacherName: string;
  source: 'teacher' | 'ai' | 'mixed';
  status: 'draft' | 'open' | 'closed';
  questions: DuelQuestionItem[];
  createdAt?: string;
  updatedAt?: string;
}

export interface DuelLobbyPublic {
  joinCode: string;
  setId?: string;
  title: string;
  groupName: string;
  topic: MathTopic;
  difficulty: Difficulty;
  questionTimeSec: number;
  questionCount: number;
  teacherName: string;
  source: 'teacher' | 'ai' | 'mixed';
  waitingCount: number;
  isSample?: boolean;
  createdAt: string;
}

export interface AiLessonContext {
  id: string;
  title: string;
  topic: MathTopic;
  grade: number;
  latexFormula?: string;
  summary?: string;
}

export interface AiTutorStep {
  title: string;
  explanation: string;
  latex?: string;
}

export interface AiTutorResponse {
  isMathOrStudy: boolean;
  hint: string;
  keyFormula?: string;
  steps: AiTutorStep[];
  finalAnswer?: string;
  refusalMessage?: string;
  reminder: string;
  remainingDaily: number;
  dailyLimit: number;
}

export interface AiPracticeQuestion {
  id: string;
  prompt: string;
  latex?: string;
  options: string[];
  correctIndex: number;
  hint: string;
  explanation: string;
  finalAnswer: string;
}

export function getTierFromPoints(points: number): TierName {
  if (points >= 3500) return 'Olmos';
  if (points >= 1500) return 'Oltin';
  if (points >= 500) return 'Kumush';
  return 'Bronza';
}

export function getNextTierInfo(points: number): { current: TierName; next: TierName | null; progress: number; remaining: number } {
  if (points >= 3500) return { current: 'Olmos', next: null, progress: 100, remaining: 0 };
  if (points >= 1500) return { current: 'Oltin', next: 'Olmos', progress: Math.round(((points - 1500) / 2000) * 100), remaining: 3500 - points };
  if (points >= 500) return { current: 'Kumush', next: 'Oltin', progress: Math.round(((points - 500) / 1000) * 100), remaining: 1500 - points };
  return { current: 'Bronza', next: 'Kumush', progress: Math.round((points / 500) * 100), remaining: 500 - points };
}

// ---------- Stage 7: Admin Panel, Premium & To'lov ----------
export type FeatureKey =
  | 'ai_tutor'
  | 'lesson_practice'
  | 'video_lessons'
  | 'assignments_upload'
  | 'duel_1v1'
  | 'teacher_duel_ai'
  | 'qa_images';

export type FeatureAccessMode = 'free' | 'premium';

export const FEATURE_LIST: { key: FeatureKey; label: string; description: string }[] = [
  { key: 'ai_tutor', label: 'AI yordamchi', description: 'Savol yozish va rasm yuklab bosqichma-bosqich yechim olish' },
  { key: 'lesson_practice', label: 'Dars mashq savollari', description: 'Har bir dars ichida AI tuzgan 3 ta interaktiv mashq' },
  { key: 'video_lessons', label: 'Video darslar', description: "Sinf va mavzu bo'yicha to'liq video darslarni ko'rish" },
  { key: 'assignments_upload', label: 'Vazifa topshirish', description: "Vazifalarga matn, rasm yoki PDF yuklash va baho olish" },
  { key: 'duel_1v1', label: '1 ga 1 bellashuv', description: 'Jonli matematik bellashuvlarda qatnashish' },
  { key: 'teacher_duel_ai', label: 'AI bellashuv tuzish', description: "O'qituvchilar uchun Gemini AI yordamida savol generatsiyasi" },
  { key: 'qa_images', label: 'Savol-javob rasm yuklash', description: 'Savol-javob bo\'limida rasm biriktirish' },
];

export interface PlatformConfig {
  freePeriodEnabled: boolean;
  freePeriodLabel: string;
  featureAccess: Record<FeatureKey, FeatureAccessMode>;
  updatedAt?: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  priceUzs: number;
  durationDays: number;
  discountPercent: number;
  description?: string;
  active: boolean;
  createdAt?: string;
}

export interface PromoCode {
  id: string;
  code: string;
  discountPercent: number;
  maxUses: number;
  usedCount: number;
  expiresAt?: string;
  active: boolean;
  createdAt?: string;
}

export interface UserSubscription {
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

export type PaymentProvider = 'payme' | 'click' | 'manual';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'cancelled';

export interface PaymentRecord {
  id: string;
  orderId: string;
  uid: string;
  userName: string;
  planId: string;
  planName: string;
  provider: PaymentProvider;
  mode: 'test' | 'live';
  baseAmountUzs: number;
  discountPercent: number;
  promoCode?: string;
  finalAmountUzs: number;
  status: PaymentStatus;
  externalTxId?: string;
  createdAt: string;
  paidAt?: string;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: 'admin' | 'system' | 'user';
  action: string;
  targetType: 'config' | 'plan' | 'promo' | 'subscription' | 'payment' | 'admin' | 'user' | 'teacher' | 'report' | 'lesson' | 'comment';
  targetId?: string;
  details: string;
  createdAt: string;
}

export interface UserAccessState {
  uid: string;
  isAdmin: boolean;
  isRootAdmin: boolean;
  freePeriodEnabled: boolean;
  freePeriodLabel: string;
  featureAccess: Record<FeatureKey, FeatureAccessMode>;
  subscription: UserSubscription | null;
  hasActivePremium: boolean;
  accessMap: Record<FeatureKey, boolean>;
  expiringSoonDays: number | null;
  paymentMode: 'test' | 'live';
  serverPoints?: number;
  serverWeeklyPoints?: number;
}

export interface MonthlyRevenuePoint {
  month: string;
  amountUzs: number;
  count: number;
}

export interface PaymentConfigStatus {
  paymentMode: 'test' | 'live';
  paymeConfigured: boolean;
  clickConfigured: boolean;
}

export interface AdminOverviewResponse {
  platformConfig: PlatformConfig;
  plans: SubscriptionPlan[];
  promoCodes: PromoCode[];
  subscriptions: UserSubscription[];
  payments: PaymentRecord[];
  auditLogs: AuditLogRecord[];
  adminUids: string[];
  monthlyRevenueTotalUzs: number;
  totalRevenueUzs: number;
  monthlyRevenueHistory: MonthlyRevenuePoint[];
  activePremiumCount: number;
  paymentConfigStatus: PaymentConfigStatus;
}

export function formatUzs(amount: number): string {
  return `${Math.round(amount).toLocaleString('uz-UZ').replace(/,/g, ' ')} so'm`;
}

export interface DailyChallengeStatus {
  today: string;
  completedToday: boolean;
  dailyStreak: number;
  bestScore: number;
  lastScore: number | null;
}

export interface WeeklyClassEntry {
  grade: number;
  label: string;
  weeklyPoints: number;
  totalPoints: number;
  membersCount: number;
  topName: string;
}
