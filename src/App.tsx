import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { AlertTriangle, Bell, CheckCheck, Crown, Sparkles, X } from 'lucide-react';
import {
  ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  getCurrentIdToken,
  handleFirestoreError,
  loginWithGoogle,
  logoutUser,
  testConnection,
} from './lib/firebase';
import {
  AiLessonContext,
  Answer,
  Assignment,
  DailyChallengeStatus,
  Difficulty,
  GameType,
  LeaderboardEntry,
  Lesson,
  LessonComment,
  MathTopic,
  NavTab,
  NotificationItem,
  Question,
  Report,
  ReportTargetType,
  SecondaryView,
  Submission,
  UserAccessState,
  UserPrivate,
  UserPublic,
  UserRole,
  getTierFromPoints,
} from './types';
import {
  SEED_ANSWERS,
  SEED_ASSIGNMENTS,
  SEED_COMMENTS,
  SEED_LESSONS,
  SEED_QUESTIONS,
  SEED_USERS_PUBLIC,
} from './data/seedData';
import {
  SAMPLE_ASSIGNMENTS,
  SAMPLE_ASSIGNMENT_IDS,
  SAMPLE_LESSONS,
  SAMPLE_LESSON_IDS,
  SAMPLE_TESTS,
} from './data/sampleGradesData';
import {
  claimLessonPoints,
  clearDemoDataServer,
  fetchDailyStatus,
  fetchMyAccess,
  fetchServerLeaderboard,
  getWebSocketUrl,
  logAdminAction,
  logoutMediaCookie,
  restoreDemoDataServer,
} from './lib/api';
import { buildTeacherInviteUrl, copyToClipboard } from './lib/share';
import { triggerCelebration } from './lib/celebration';
import { Navbar } from './components/Navbar';
import { AuthOnboardingModal } from './components/AuthOnboardingModal';
import { HomeView } from './components/HomeView';
import { LessonsView } from './components/LessonsView';
import { AssignmentsView } from './components/AssignmentsView';
import { QAView } from './components/QAView';
import { ChatView } from './components/ChatDrawer';
import { DuelState, GamesView } from './components/GamesView';
import { LeaderboardView } from './components/LeaderboardView';
import { ProfileView } from './components/ProfileView';
import { ReportModal } from './components/ReportModal';
import { AiTutorDrawer } from './components/AiTutorDrawer';
import { DailyChallengeModal } from './components/DailyChallengeModal';
import { QuickStartGuideModal } from './components/QuickStartGuideModal';
import { OfflineIndicator } from './components/PWAInstallButton';

const AdminView = lazy(() => import('./components/AdminView').then((m) => ({ default: m.AdminView })));
const PremiumView = lazy(() => import('./components/PremiumView').then((m) => ({ default: m.PremiumView })));
const LegalView = lazy(() => import('./components/LegalView').then((m) => ({ default: m.LegalView })));

const SEED_USER_IDS = new Set(SEED_USERS_PUBLIC.map((u) => u.uid));
const SEED_LESSON_IDS = new Set(SEED_LESSONS.map((l) => l.id));
const SEED_ASSIGNMENT_IDS = new Set(SEED_ASSIGNMENTS.map((a) => a.id));
const SEED_COMMENT_IDS = new Set(SEED_COMMENTS.map((c) => c.id));
const SEED_QUESTION_IDS = new Set(SEED_QUESTIONS.map((q) => q.id));

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hisoblab_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('hisoblab_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  // Navigation
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [secondaryView, setSecondaryView] = useState<SecondaryView>(null);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [activeChatPartner, setActiveChatPartner] = useState<UserPublic | null>(null);

  // Auth
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserPrivate | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'onboarding'>('login');

  // Data
  const [demoHidden, setDemoHidden] = useState(false);
  const [lessons, setLessons] = useState<Lesson[]>([...SEED_LESSONS, ...SAMPLE_LESSONS]);
  const [assignments, setAssignments] = useState<Assignment[]>([...SEED_ASSIGNMENTS, ...SAMPLE_ASSIGNMENTS]);
  const [publicUsers, setPublicUsers] = useState<UserPublic[]>(SEED_USERS_PUBLIC);
  const [comments, setComments] = useState<LessonComment[]>(SEED_COMMENTS);
  const [questions, setQuestions] = useState<Question[]>(SEED_QUESTIONS);
  const [answersByQuestion, setAnswersByQuestion] = useState<Record<string, Answer[]>>(SEED_ANSWERS);
  const [completedLessonIds, setCompletedLessonIds] = useState<Set<string>>(new Set());
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [serverLeaderboard, setServerLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [userAccess, setUserAccess] = useState<UserAccessState | null>(null);
  const [dailyStatus, setDailyStatus] = useState<DailyChallengeStatus | null>(null);
  const expiryNotifSentRef = useRef<string | null>(null);

  // UI overlays
  const [notifsOpen, setNotifsOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [dailyOpen, setDailyOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [pendingDuelCode, setPendingDuelCode] = useState<string | null>(null);
  const [pendingTeacherUid, setPendingTeacherUid] = useState<string | null>(null);
  const [aiLessonContext, setAiLessonContext] = useState<AiLessonContext | null>(null);
  const [aiAutoAskToken, setAiAutoAskToken] = useState<number>(0);
  const [isSoloGameActive, setIsSoloGameActive] = useState(false);
  const [toast, setToast] = useState<{ title: string; body?: string } | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    targetType: ReportTargetType;
    targetId: string;
    targetName: string;
  } | null>(null);

  // Real-time WebSocket (1v1 Duel + Live notification pings)
  const wsRef = useRef<WebSocket | null>(null);
  const [duelState, setDuelState] = useState<DuelState>({
    status: 'idle',
    difficulty: 'easy',
    players: [],
    index: 0,
    total: 6,
  });

  const isAssessmentActive =
    isSoloGameActive || (duelState.status !== 'idle' && duelState.status !== 'finished');

  useEffect(() => {
    if (isAssessmentActive && aiOpen) {
      setAiOpen(false);
    }
  }, [isAssessmentActive, aiOpen]);

  const showToast = useCallback((title: string, body?: string) => {
    setToast({ title, body });
    setTimeout(() => {
      setToast((prev) => (prev?.title === title ? null : prev));
    }, 3800);
  }, []);

  const refreshAccess = useCallback(async () => {
    try {
      const next = await fetchMyAccess();
      setUserAccess(next);
      if (typeof next.serverPoints === 'number') {
        setUserProfile((prev) =>
          prev
            ? {
                ...prev,
                points: next.serverPoints ?? prev.points,
                weeklyPoints: next.serverWeeklyPoints ?? prev.weeklyPoints,
              }
            : prev,
        );
      }
    } catch {
      setUserAccess(null);
    }
  }, []);

  const refreshDailyStatus = useCallback(async () => {
    try {
      const next = await fetchDailyStatus();
      setDailyStatus(next);
    } catch {
      // keep previous state gracefully
    }
  }, []);

  // Test Firestore connectivity once on boot + parse invite query params (?duel=CODE, ?teacher=UID)
  useEffect(() => {
    testConnection();
    fetchServerLeaderboard().then(setServerLeaderboard).catch(() => {});

    if (typeof window !== 'undefined' && window.location.search) {
      const params = new URLSearchParams(window.location.search);
      const duelCode = params.get('duel');
      const teacherUid = params.get('teacher');
      let changed = false;
      if (duelCode && duelCode.trim().length > 0) {
        setPendingDuelCode(duelCode.trim().toUpperCase().slice(0, 12));
        setSecondaryView(null);
        setActiveTab('games');
        params.delete('duel');
        changed = true;
      }
      if (teacherUid && teacherUid.trim().length > 0) {
        setPendingTeacherUid(teacherUid.trim().slice(0, 128));
        params.delete('teacher');
        changed = true;
      }
      if (changed) {
        const rest = params.toString();
        const cleanUrl = `${window.location.pathname}${rest ? `?${rest}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', cleanUrl);
      }
    }
  }, []);

  // Open chat with invited teacher once publicUsers has loaded
  useEffect(() => {
    if (!pendingTeacherUid || publicUsers.length === 0) return;
    const found = publicUsers.find((u) => u.uid === pendingTeacherUid);
    if (found) {
      setActiveChatPartner(found);
      setSecondaryView('chat');
      setPendingTeacherUid(null);
      showToast("O'qituvchi bilan suhbat ochildi", found.displayName);
    }
  }, [pendingTeacherUid, publicUsers, showToast]);

  // Load public catalog collections (respecting meta/seed demoHidden flag)
  const loadPublicCatalog = useCallback(async () => {
    try {
      let hidden = false;
      try {
        const metaSnap = await getDoc(doc(db, 'meta', 'seed'));
        if (metaSnap.exists() && metaSnap.data()?.demoHidden === true) {
          hidden = true;
        }
      } catch {
        // default false if meta/seed unreadable
      }
      setDemoHidden(hidden);

      const [lessonsSnap, assignSnap, pubUsersSnap, commentsSnap, questionsSnap] = await Promise.all([
        getDocs(query(collection(db, 'lessons'), limit(80))),
        getDocs(query(collection(db, 'assignments'), limit(80))),
        getDocs(query(collection(db, 'publicUsers'), limit(50))),
        getDocs(query(collection(db, 'lessonComments'), limit(100))),
        getDocs(query(collection(db, 'questions'), limit(50))),
      ]);

      const lessonMap = new Map<string, Lesson>();
      if (!hidden) {
        for (const s of SEED_LESSONS) lessonMap.set(s.id, s);
        for (const s of SAMPLE_LESSONS) lessonMap.set(s.id, s);
      }
      lessonsSnap.forEach((d) => lessonMap.set(d.id, { id: d.id, ...(d.data() as Omit<Lesson, 'id'>) }));
      setLessons(Array.from(lessonMap.values()));

      const assignMap = new Map<string, Assignment>();
      if (!hidden) {
        for (const s of SEED_ASSIGNMENTS) assignMap.set(s.id, s);
        for (const s of SAMPLE_ASSIGNMENTS) assignMap.set(s.id, s);
      }
      assignSnap.forEach((d) => assignMap.set(d.id, { id: d.id, ...(d.data() as Omit<Assignment, 'id'>) }));
      setAssignments(Array.from(assignMap.values()));

      const userMap = new Map<string, UserPublic>();
      if (!hidden) {
        for (const s of SEED_USERS_PUBLIC) userMap.set(s.uid, s);
      }
      pubUsersSnap.forEach((d) => userMap.set(d.id, d.data() as UserPublic));
      setPublicUsers(Array.from(userMap.values()));

      const commentMap = new Map<string, LessonComment>();
      if (!hidden) {
        for (const s of SEED_COMMENTS) commentMap.set(s.id, s);
      }
      commentsSnap.forEach((d) => commentMap.set(d.id, { id: d.id, ...(d.data() as Omit<LessonComment, 'id'>) }));
      setComments(Array.from(commentMap.values()));

      const questionMap = new Map<string, Question>();
      if (!hidden) {
        for (const s of SEED_QUESTIONS) questionMap.set(s.id, s);
      }
      const realQuestionIds: string[] = [];
      questionsSnap.forEach((d) => {
        questionMap.set(d.id, { id: d.id, ...(d.data() as Omit<Question, 'id'>) });
        realQuestionIds.push(d.id);
      });
      setQuestions(Array.from(questionMap.values()));

      const nextAns: Record<string, Answer[]> = hidden ? {} : { ...SEED_ANSWERS };
      await Promise.all(
        realQuestionIds.slice(0, 15).map(async (qId) => {
          try {
            const ansSnap = await getDocs(query(collection(db, 'questions', qId, 'answers'), limit(30)));
            if (!ansSnap.empty) {
              nextAns[qId] = ansSnap.docs.map((ad) => ({
                id: ad.id,
                ...(ad.data() as Omit<Answer, 'id'>),
              }));
            }
          } catch {
            // ignore subcollection errors
          }
        }),
      );
      setAnswersByQuestion(nextAns);
    } catch {
      // Keep current state cleanly on read error
    }
  }, []);

  useEffect(() => {
    loadPublicCatalog();
  }, [loadPublicCatalog]);

  // Load private user-specific records
  const loadUserRecords = useCallback(async (profile: UserPrivate) => {
    try {
      const progSnap = await getDocs(
        query(collection(db, 'lessonProgress'), where('userId', '==', profile.uid), limit(100)),
      );
      const ids = new Set<string>();
      progSnap.forEach((d) => {
        const data = d.data();
        if (typeof data.lessonId === 'string') ids.add(data.lessonId);
      });
      setCompletedLessonIds(ids);

      const isManager = profile.role === 'admin' || (profile.role === 'teacher' && profile.teacherApproved);
      const subQuery = isManager
        ? query(collection(db, 'submissions'), limit(100))
        : query(collection(db, 'submissions'), where('studentId', '==', profile.uid), limit(100));
      const subSnap = await getDocs(subQuery);
      setSubmissions(subSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Submission, 'id'>) })));

      const notifSnap = await getDocs(
        query(collection(db, 'notifications'), where('userId', '==', profile.uid), limit(40)),
      );
      setNotifications(
        notifSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) })),
      );

      if (profile.role === 'admin') {
        const repSnap = await getDocs(query(collection(db, 'reports'), limit(50)));
        setReports(repSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Report, 'id'>) })));
      }
    } catch {
      // Gracefully ignore missing indices or empty reads
    }
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setUserProfile(null);
        setCompletedLessonIds(new Set());
        setSubmissions([]);
        setNotifications([]);
        setReports([]);
        setUserAccess(null);
        setDailyStatus(null);
        expiryNotifSentRef.current = null;
        setAuthReady(true);
        return;
      }
      refreshAccess();
      refreshDailyStatus();

      try {
        const userRef = doc(db, 'users', fbUser.uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data() as UserPrivate;
          // Daily streak check
          const today = todayIsoDate();
          let nextStreak = data.streak || 1;
          if (data.lastActiveDate && data.lastActiveDate !== today && !Number.isNaN(Date.parse(data.lastActiveDate))) {
            const diffDays = Math.floor(
              (Date.parse(today) - Date.parse(data.lastActiveDate)) / (1000 * 60 * 60 * 24),
            );
            nextStreak = diffDays === 1 ? (data.streak || 0) + 1 : diffDays <= 0 ? (data.streak || 1) : 1;
            const updated: UserPrivate = { ...data, streak: nextStreak, lastActiveDate: today };
            setUserProfile(updated);
            try {
              await updateDoc(userRef, { streak: nextStreak, lastActiveDate: today, updatedAt: serverTimestamp() });
              const pubRef = doc(db, 'publicUsers', fbUser.uid);
              const pubSnap = await getDoc(pubRef);
              if (pubSnap.exists()) {
                await updateDoc(pubRef, { streak: nextStreak, updatedAt: serverTimestamp() });
              }
            } catch {
              // keep login working even if streak sync temporarily fails
            }
            await loadUserRecords(updated);
          } else {
            setUserProfile(data);
            await loadUserRecords(data);
          }
          setAuthModalOpen(false);
        } else {
          // If email matches admin (case-insensitive), auto-create admin profile atomically
          if (fbUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() && fbUser.emailVerified) {
            const adminProfile: UserPrivate = {
              uid: fbUser.uid,
              email: fbUser.email,
              displayName: (fbUser.displayName || 'Administrator').slice(0, 80),
              role: 'admin',
              teacherApproved: true,
              grade: 11,
              specialty: 'Platforma Administratori',
              bio: 'HisobLab boshqaruvchisi',
              photoURL: fbUser.photoURL || '',
              points: 0,
              weeklyPoints: 0,
              streak: 1,
              lastActiveDate: todayIsoDate(),
            };
            const batch = writeBatch(db);
            batch.set(userRef, {
              ...adminProfile,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            batch.set(doc(db, 'publicUsers', fbUser.uid), {
              uid: adminProfile.uid,
              displayName: adminProfile.displayName,
              role: 'admin',
              teacherApproved: true,
              grade: 11,
              specialty: adminProfile.specialty,
              bio: adminProfile.bio,
              photoURL: adminProfile.photoURL,
              points: 0,
              weeklyPoints: 0,
              streak: 1,
              tier: 'Bronza',
              completedLessonsCount: 0,
              helpfulAnswersCount: 0,
              badges: [],
              updatedAt: serverTimestamp(),
            });
            await batch.commit();
            setUserProfile(adminProfile);
            setAuthModalOpen(false);
            await loadUserRecords(adminProfile);
            await loadPublicCatalog();
          } else {
            setAuthModalMode('onboarding');
            setAuthModalOpen(true);
          }
        }
      } catch (err) {
        console.error('Auth profile error:', err);
        showToast('Kirishda muammo yuz berdi', 'Iltimos, sahifani yangilab qayta urinib ko\'ring.');
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, [loadPublicCatalog, loadUserRecords, refreshAccess, refreshDailyStatus]);

  // Persist a one-time expiry reminder notification if subscription expires within 3 days
  useEffect(() => {
    if (!userProfile || !userAccess || userAccess.expiringSoonDays === null) return;
    const key = `${userProfile.uid}_${userAccess.subscription?.expiresAt || ''}`;
    if (expiryNotifSentRef.current === key) return;
    expiryNotifSentRef.current = key;
    const days = userAccess.expiringSoonDays;
    pushNotification(
      userProfile.uid,
      'Premium muddati tugashiga oz qoldi',
      days <= 0
        ? "Obunangiz bugun tugaydi. Uzaytirmasangiz, hisobingiz bepul tarifga o'tadi."
        : `Obunangiz tugashiga ${days} kun qoldi. Uzaytirmasangiz, hisobingiz bepul tarifga o'tadi.`,
      'approval',
    );
  }, [userProfile, userAccess]); // eslint-disable-line react-hooks/exhaustive-deps

  // Real-time Notifications Listener
  useEffect(() => {
    if (!authReady || !firebaseUser || !userProfile) {
      return;
    }
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', userProfile.uid),
      limit(40),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }));
        setNotifications(list);
      },
      () => {},
    );
    return () => unsub();
  }, [authReady, firebaseUser, userProfile]);

  // Real-time WebSocket connection
  useEffect(() => {
    if (!authReady || !firebaseUser || !userProfile) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      return;
    }

    let closed = false;
    let reconnectTimer: number | null = null;

    async function connect() {
      const token = await getCurrentIdToken();
      if (!token || closed) return;
      const ws = new WebSocket(getWebSocketUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'auth', token, role: userProfile!.role }));
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data));
          if (msg.type === 'auth:ok') {
            return;
          }
          if (msg.type === 'notif:live') {
            showToast(msg.title || 'Bildirishnoma', msg.body);
            return;
          }
          if (msg.type === 'duel:error') {
            showToast('Bellashuv xatosi', msg.error || "Xonaga ulanib bo'lmadi.");
            return;
          }
          if (msg.type === 'duel:waiting') {
            setDuelState((s) => ({
              ...s,
              status: 'waiting',
              difficulty: msg.difficulty,
              joinCode: msg.joinCode,
              title: msg.title,
              groupName: msg.groupName,
              lastRoundMsg: undefined,
              lastExplanation: undefined,
            }));
            return;
          }
          if (msg.type === 'duel:matched') {
            setDuelState({
              status: 'matched',
              roomId: msg.roomId,
              joinCode: msg.joinCode,
              title: msg.title,
              groupName: msg.groupName,
              difficulty: msg.difficulty,
              timeLimitSec: msg.timeLimitSec,
              players: msg.players,
              index: 0,
              total: msg.total || 6,
            });
            return;
          }
          if (msg.type === 'duel:question') {
            setDuelState((s) => ({
              ...s,
              status: 'playing',
              roomId: msg.roomId,
              joinCode: msg.joinCode ?? s.joinCode,
              title: msg.title ?? s.title,
              groupName: msg.groupName ?? s.groupName,
              timeLimitSec: msg.timeLimitSec ?? s.timeLimitSec,
              questionKey: Date.now(),
              index: msg.index,
              total: msg.total,
              question: msg.question,
              players: msg.players,
              wrongLocked: false,
            }));
            return;
          }
          if (msg.type === 'duel:round_result') {
            setDuelState((s) => ({
              ...s,
              players: msg.players,
              lastRoundMsg: msg.winnerName
                ? `${msg.winnerName} birinchi to'g'ri javob berdi!`
                : msg.timedOut
                  ? `Vaqt tugadi! To'g'ri javob: ${msg.correctAnswer}`
                  : `To'g'ri javob: ${msg.correctAnswer}`,
              lastExplanation: msg.explanation || undefined,
            }));
            return;
          }
          if (msg.type === 'duel:wrong') {
            setDuelState((s) => ({ ...s, wrongLocked: true, lastRoundMsg: 'Xato javob, raqib kutilmoqda...' }));
            return;
          }
          if (msg.type === 'duel:finished') {
            setDuelState((s) => ({
              ...s,
              status: 'finished',
              winnerUid: msg.winnerUid,
              players: msg.players,
            }));
            if (msg.winnerUid === firebaseUser?.uid) {
              triggerCelebration('big');
            }
            fetchServerLeaderboard().then(setServerLeaderboard).catch(() => {});
            return;
          }
          if (msg.type === 'duel:cancelled') {
            setDuelState({ status: 'idle', difficulty: 'easy', players: [], index: 0, total: 6 });
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };
    }

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [authReady, firebaseUser, userProfile, showToast]);

  // Derived lists
  const teachers = useMemo(
    () => publicUsers.filter((u) => u.role === 'teacher' && u.teacherApproved),
    [publicUsers],
  );

  const combinedLeaderboard: LeaderboardEntry[] = useMemo(() => {
    const map = new Map<string, LeaderboardEntry>();
    for (const s of serverLeaderboard) {
      map.set(s.uid, { ...s });
    }
    for (const u of publicUsers) {
      const existing = map.get(u.uid);
      if (!existing) {
        map.set(u.uid, {
          uid: u.uid,
          displayName: u.displayName,
          grade: u.grade,
          role: u.role,
          photoURL: u.photoURL,
          points: u.points,
          weeklyPoints: u.weeklyPoints,
          streak: u.streak,
          tier: u.tier,
          gameScores: { quick_calc: 0, equation: 0, logic: 0, duel: 0 },
        });
      } else {
        // Server leaderboard is authoritative for points & tier (anti-cheat)
        existing.displayName = u.displayName || existing.displayName;
        existing.grade = u.grade || existing.grade;
        existing.photoURL = u.photoURL || existing.photoURL;
        existing.streak = Math.max(existing.streak, u.streak);
        existing.tier = getTierFromPoints(existing.points);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.points - a.points);
  }, [serverLeaderboard, publicUsers]);

  const unreadNotifs = notifications.filter((n) => !n.read).length;

  // ---------- Handlers ----------
  async function handleGoogleLogin() {
    await loginWithGoogle();
  }

  async function handleCompleteProfile(data: {
    displayName: string;
    role: Exclude<UserRole, 'admin'>;
    grade: number;
    specialty?: string;
    bio?: string;
  }) {
    if (!firebaseUser || !firebaseUser.email) {
      throw new Error('Google hisob ma\'lumotlari topilmadi. Qayta kiring.');
    }
    if (!firebaseUser.emailVerified) {
      throw new Error('Email manzilingiz tasdiqlanmagan. Tasdiqlangan Google hisobdan foydalaning.');
    }
    const profile: UserPrivate = {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      displayName: data.displayName.slice(0, 80),
      role: data.role,
      teacherApproved: false,
      grade: data.grade,
      specialty: (data.specialty || '').slice(0, 120),
      bio: (data.bio || '').slice(0, 400),
      photoURL: firebaseUser.photoURL || '',
      points: 0,
      weeklyPoints: 0,
      streak: 1,
      lastActiveDate: todayIsoDate(),
    };
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', firebaseUser.uid), {
        ...profile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'publicUsers', firebaseUser.uid), {
        uid: profile.uid,
        displayName: profile.displayName,
        role: profile.role,
        teacherApproved: false,
        grade: profile.grade,
        specialty: profile.specialty,
        bio: profile.bio,
        photoURL: profile.photoURL,
        points: 0,
        weeklyPoints: 0,
        streak: 1,
        tier: 'Bronza',
        completedLessonsCount: 0,
        helpfulAnswersCount: 0,
        badges: [],
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setUserProfile(profile);
      setAuthModalOpen(false);
      showToast(
        'Xush kelibsiz!',
        data.role === 'teacher'
          ? "O'qituvchi arizangiz yuborildi. Admin tasdiqlashini kuting."
          : 'Hisobingiz muvaffaqiyatli yaratildi.',
      );
      await loadPublicCatalog();
      await loadUserRecords(profile);
      await refreshDailyStatus();
      try {
        if (!localStorage.getItem('hisoblab_guide_seen')) {
          localStorage.setItem('hisoblab_guide_seen', '1');
          setGuideOpen(true);
        }
      } catch {
        // ignore storage errors
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${firebaseUser.uid}`);
    }
  }

  async function pushNotification(targetUserId: string, title: string, body: string, type: NotificationItem['type']) {
    if (!firebaseUser) return;
    try {
      await addDoc(collection(db, 'notifications'), {
        userId: targetUserId,
        title: title.slice(0, 120),
        body: body.slice(0, 400),
        type,
        read: false,
        createdAt: serverTimestamp(),
      });
    } catch {
      // ignore non-fatal notification failure
    }
  }

  async function handleMarkLessonComplete(lesson: Lesson) {
    if (!userProfile || completedLessonIds.has(lesson.id)) return;
    const progId = `${userProfile.uid}_${lesson.id}`;
    try {
      await setDoc(doc(db, 'lessonProgress', progId), {
        userId: userProfile.uid,
        lessonId: lesson.id,
        completedAt: serverTimestamp(),
      });
      setCompletedLessonIds((prev) => new Set(prev).add(lesson.id));
      const claimed = await claimLessonPoints({
        lessonId: lesson.id,
        pointsReward: lesson.pointsReward,
        grade: userProfile.grade,
      });
      setUserProfile((prev) =>
        prev
          ? {
              ...prev,
              points: claimed.totalPoints,
              weeklyPoints: claimed.weeklyPoints,
            }
          : prev,
      );
      fetchServerLeaderboard().then(setServerLeaderboard).catch(() => {});
      triggerCelebration('big');
      showToast(
        'Dars tugallandi!',
        claimed.alreadyClaimed
          ? "Bu dars uchun ball avval berilgan."
          : `+${claimed.pointsAwarded} ball serverda tasdiqlandi`,
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `lessonProgress/${progId}`);
    }
  }

  async function handleAddComment(lessonId: string, body: string, parentId?: string) {
    if (!userProfile) return;
    const payload: Omit<LessonComment, 'id' | 'createdAt'> = {
      lessonId,
      ...(parentId ? { parentId } : {}),
      authorId: userProfile.uid,
      authorName: userProfile.displayName,
      authorRole: userProfile.role,
      body,
    };
    try {
      const ref = await addDoc(collection(db, 'lessonComments'), {
        ...payload,
        createdAt: serverTimestamp(),
      });
      setComments((prev) => [...prev, { id: ref.id, ...payload, createdAt: new Date().toISOString() }]);
      if (parentId) {
        const parent = comments.find((c) => c.id === parentId);
        if (parent && parent.authorId !== userProfile.uid) {
          await pushNotification(parent.authorId, 'Izohingizga javob keldi', `${userProfile.displayName}: ${body.slice(0, 70)}`, 'reply');
        }
      } else {
        const lesson = lessons.find((l) => l.id === lessonId);
        if (lesson && lesson.teacherId !== userProfile.uid) {
          await pushNotification(lesson.teacherId, 'Darsingizga yangi izoh', `${userProfile.displayName}: ${body.slice(0, 70)}`, 'reply');
        }
      }
      showToast(parentId ? 'Javob yuborildi' : "Izoh qo'shildi");
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'lessonComments');
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (!userProfile) return;
    try {
      await deleteDoc(doc(db, 'lessonComments', commentId));
      setComments((prev) => prev.filter((c) => c.id !== commentId && c.parentId !== commentId));
      if (userAccess?.isAdmin) {
        logAdminAction({
          action: "Izoh o'chirildi",
          targetType: 'comment',
          targetId: commentId,
          details: `Comment ID: ${commentId}`,
        });
      }
      showToast("Izoh o'chirildi");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `lessonComments/${commentId}`);
    }
  }

  async function handleCreateLesson(payload: Omit<Lesson, 'id' | 'teacherId' | 'teacherName' | 'createdAt'>) {
    if (!userProfile) return;
    const full = {
      ...payload,
      teacherId: userProfile.uid,
      teacherName: userProfile.displayName,
    };
    try {
      const ref = await addDoc(collection(db, 'lessons'), { ...full, createdAt: serverTimestamp() });
      setLessons((prev) => [{ id: ref.id, ...full, createdAt: new Date().toISOString() }, ...prev]);
      showToast('Yangi dars joylandi!');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'lessons');
    }
  }

  async function handleUpdateLesson(
    lessonId: string,
    payload: Omit<Lesson, 'id' | 'teacherId' | 'teacherName' | 'createdAt'>,
  ) {
    if (!userProfile) return;
    try {
      await updateDoc(doc(db, 'lessons', lessonId), { ...payload });
      setLessons((prev) =>
        prev.map((l) => (l.id === lessonId ? { ...l, ...payload } : l)),
      );
      setSelectedLesson((prev) =>
        prev && prev.id === lessonId ? { ...prev, ...payload } : prev,
      );
      showToast('Dars yangilandi!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `lessons/${lessonId}`);
    }
  }

  async function handleSubmitAssignment(payload: {
    assignmentId: string;
    textAnswer: string;
    fileUrl?: string;
    fileName?: string;
    fileType?: string;
  }) {
    if (!userProfile) return;
    const existingSub = submissions.find(
      (s) => s.assignmentId === payload.assignmentId && s.studentId === userProfile.uid,
    );
    if (existingSub && existingSub.status === 'graded') {
      throw new Error('Bu vazifa allaqachon baholangan.');
    }
    const subData: Omit<Submission, 'id'> = {
      assignmentId: payload.assignmentId,
      studentId: userProfile.uid,
      studentName: userProfile.displayName,
      studentGrade: userProfile.grade,
      textAnswer: payload.textAnswer,
      fileUrl: payload.fileUrl || '',
      fileName: payload.fileName || '',
      fileType: payload.fileType || '',
      status: 'submitted',
    };
    try {
      if (existingSub && existingSub.status === 'submitted') {
        await updateDoc(doc(db, 'submissions', existingSub.id), {
          textAnswer: subData.textAnswer,
          fileUrl: subData.fileUrl,
          fileName: subData.fileName,
          fileType: subData.fileType,
          submittedAt: serverTimestamp(),
        });
        setSubmissions((prev) =>
          prev.map((s) => (s.id === existingSub.id ? { ...s, ...subData } : s)),
        );
      } else {
        const subId = `${payload.assignmentId}_${userProfile.uid}`;
        await setDoc(doc(db, 'submissions', subId), {
          ...subData,
          submittedAt: serverTimestamp(),
        });
        setSubmissions((prev) => [...prev, { id: subId, ...subData }]);
      }
      showToast('Vazifa topshirildi!', "O'qituvchi tez orada tekshiradi.");
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'submissions');
    }
  }

  async function handleCreateAssignment(
    payload: Omit<Assignment, 'id' | 'teacherId' | 'teacherName' | 'createdAt'>,
  ) {
    if (!userProfile) return;
    const full = { ...payload, teacherId: userProfile.uid, teacherName: userProfile.displayName };
    try {
      const ref = await addDoc(collection(db, 'assignments'), { ...full, createdAt: serverTimestamp() });
      setAssignments((prev) => [{ id: ref.id, ...full }, ...prev]);
      showToast('Yangi vazifa joylandi!');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'assignments');
    }
  }

  async function handleGradeSubmission(submission: Submission, score: number, feedback: string) {
    if (!userProfile) return;
    const parentAssignment = assignments.find((a) => a.id === submission.assignmentId);
    if (parentAssignment && (score < 0 || score > parentAssignment.maxPoints)) {
      throw new Error(`Ball 0 dan ${parentAssignment.maxPoints} gacha bo'lishi kerak.`);
    }
    try {
      await updateDoc(doc(db, 'submissions', submission.id), {
        status: 'graded',
        score,
        feedback,
        gradedBy: userProfile.uid,
        gradedAt: serverTimestamp(),
      });
      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === submission.id ? { ...s, status: 'graded', score, feedback, gradedBy: userProfile.uid } : s,
        ),
      );
      await pushNotification(submission.studentId, 'Vazifangiz baholandi!', `Baho: ${score} ball. ${feedback}`, 'grade');
      showToast('Baho saqlandi!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `submissions/${submission.id}`);
    }
  }

  async function handleCreateQuestion(payload: {
    title: string;
    body: string;
    latexFormula?: string;
    imageUrl?: string;
    imageName?: string;
    topic: MathTopic;
    grade: number;
  }) {
    if (!userProfile) return;
    const full = {
      ...payload,
      authorId: userProfile.uid,
      authorName: userProfile.displayName,
      answersCount: 0,
    };
    try {
      const ref = await addDoc(collection(db, 'questions'), { ...full, createdAt: serverTimestamp() });
      setQuestions((prev) => [{ id: ref.id, ...full }, ...prev]);
      showToast('Savolingiz joylandi!');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'questions');
    }
  }

  async function handleAddAnswer(
    questionId: string,
    body: string,
    latexFormula?: string,
    imageUrl?: string,
    imageName?: string,
  ) {
    if (!userProfile) return;
    const payload = {
      questionId,
      body,
      latexFormula: latexFormula || '',
      imageUrl: imageUrl || '',
      imageName: imageName || '',
      authorId: userProfile.uid,
      authorName: userProfile.displayName,
      authorRole: userProfile.role,
      isBest: false,
    };
    try {
      const ref = await addDoc(collection(db, 'questions', questionId, 'answers'), {
        ...payload,
        createdAt: serverTimestamp(),
      });
      setAnswersByQuestion((prev) => ({
        ...prev,
        [questionId]: [...(prev[questionId] || []), { id: ref.id, ...payload }],
      }));
      const q = questions.find((item) => item.id === questionId);
      const nextCount = (q?.answersCount || 0) + 1;
      await updateDoc(doc(db, 'questions', questionId), { answersCount: nextCount });
      setQuestions((prev) => prev.map((item) => (item.id === questionId ? { ...item, answersCount: nextCount } : item)));
      if (q && q.authorId !== userProfile.uid) {
        await pushNotification(q.authorId, 'Savolingizga javob keldi', `${userProfile.displayName}: ${body.slice(0, 60)}`, 'reply');
      }
      showToast('Javobingiz yuborildi!');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `questions/${questionId}/answers`);
    }
  }

  async function handleDeleteQuestion(questionId: string) {
    if (!userProfile) return;
    try {
      await deleteDoc(doc(db, 'questions', questionId));
      setQuestions((prev) => prev.filter((q) => q.id !== questionId));
      setAnswersByQuestion((prev) => {
        const next = { ...prev };
        delete next[questionId];
        return next;
      });
      showToast("Savol o'chirildi");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `questions/${questionId}`);
    }
  }

  async function handleDeleteAnswer(questionId: string, answerId: string) {
    if (!userProfile) return;
    try {
      await deleteDoc(doc(db, 'questions', questionId, 'answers', answerId));
      setAnswersByQuestion((prev) => ({
        ...prev,
        [questionId]: (prev[questionId] || []).filter((a) => a.id !== answerId),
      }));
      showToast("Javob o'chirildi");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `questions/${questionId}/answers/${answerId}`);
    }
  }

  async function handleMarkBestAnswer(question: Question, answer: Answer) {
    if (!userProfile) return;
    try {
      await updateDoc(doc(db, 'questions', question.id, 'answers', answer.id), { isBest: true });
      await updateDoc(doc(db, 'questions', question.id), { bestAnswerId: answer.id });
      setAnswersByQuestion((prev) => ({
        ...prev,
        [question.id]: (prev[question.id] || []).map((a) => ({ ...a, isBest: a.id === answer.id })),
      }));
      setQuestions((prev) =>
        prev.map((q) => (q.id === question.id ? { ...q, bestAnswerId: answer.id } : q)),
      );
      await pushNotification(answer.authorId, 'Eng yaxshi javob!', '+40 ball mukofot berildi.', 'badge');
      triggerCelebration('small');
      showToast('Eng yaxshi javob belgilandi!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `questions/${question.id}/answers/${answer.id}`);
    }
  }

  async function handleSubmitReport(reason: string) {
    if (!userProfile || !reportTarget) {
      setAuthModalMode('login');
      setAuthModalOpen(true);
      return;
    }
    try {
      if (reportTarget.targetType === 'chat' && reportTarget.targetId.includes('__')) {
        const reportRef = doc(collection(db, 'reports'));
        const roomRef = doc(db, 'chatRooms', reportTarget.targetId);
        const roomSnap = await getDoc(roomRef);
        const batch = writeBatch(db);
        batch.set(reportRef, {
          reporterId: userProfile.uid,
          reporterName: userProfile.displayName,
          targetType: 'chat',
          targetId: reportTarget.targetId,
          targetName: reportTarget.targetName,
          reason,
          status: 'open',
          createdAt: serverTimestamp(),
        });
        if (roomSnap.exists()) {
          batch.update(roomRef, {
            hasReport: true,
            lastReportId: reportRef.id,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } else {
        await addDoc(collection(db, 'reports'), {
          reporterId: userProfile.uid,
          reporterName: userProfile.displayName,
          targetType: reportTarget.targetType,
          targetId: reportTarget.targetId,
          targetName: reportTarget.targetName,
          reason,
          status: 'open',
          createdAt: serverTimestamp(),
        });
      }
      showToast('Shikoyat yuborildi', "Admin jamoasi tez orada ko'rib chiqadi.");
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'reports');
    }
  }

  async function handleToggleBlockUser(uid: string, blocked: boolean) {
    try {
      const privRef = doc(db, 'users', uid);
      const privSnap = await getDoc(privRef);
      if (privSnap.exists()) {
        await updateDoc(privRef, { blocked, updatedAt: serverTimestamp() });
      }
      const pubRef = doc(db, 'publicUsers', uid);
      const pubSnap = await getDoc(pubRef);
      if (pubSnap.exists()) {
        await updateDoc(pubRef, { blocked, updatedAt: serverTimestamp() });
      }
      setPublicUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, blocked } : u)));
      logAdminAction({
        action: blocked ? 'Foydalanuvchi bloklandi' : 'Foydalanuvchi blokdan ochildi',
        targetType: 'user',
        targetId: uid,
        details: `UID: ${uid}`,
      });
      showToast(blocked ? 'Foydalanuvchi bloklandi' : 'Foydalanuvchi blokdan ochildi');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `publicUsers/${uid}`);
    }
  }

  async function handleApproveTeacher(uid: string, approved: boolean) {
    try {
      const privRef = doc(db, 'users', uid);
      const privSnap = await getDoc(privRef);
      if (privSnap.exists()) {
        await updateDoc(privRef, { teacherApproved: approved, updatedAt: serverTimestamp() });
      }
      const pubRef = doc(db, 'publicUsers', uid);
      const pubSnap = await getDoc(pubRef);
      if (pubSnap.exists()) {
        await updateDoc(pubRef, { teacherApproved: approved, updatedAt: serverTimestamp() });
      }
      setPublicUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, teacherApproved: approved } : u)));
      await pushNotification(
        uid,
        approved ? "O'qituvchi maqomi tasdiqlandi!" : "Tasdiq bekor qilindi",
        approved ? 'Endi dars va vazifalar joylashingiz mumkin.' : 'Admin bilan bog\'laning.',
        'approval',
      );
      logAdminAction({
        action: approved ? "O'qituvchi tasdiqlandi" : "O'qituvchi tasdig'i bekor qilindi",
        targetType: 'teacher',
        targetId: uid,
        details: `UID: ${uid}`,
      });
      showToast(approved ? "O'qituvchi tasdiqlandi" : 'Tasdiq bekor qilindi');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `publicUsers/${uid}`);
    }
  }

  async function handleResolveReport(reportId: string) {
    try {
      await updateDoc(doc(db, 'reports', reportId), { status: 'resolved' });
      setReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, status: 'resolved' } : r)));
      logAdminAction({
        action: 'Shikoyat hal qilindi',
        targetType: 'report',
        targetId: reportId,
        details: `Report ID: ${reportId}`,
      });
      showToast('Shikoyat hal qilindi');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
    }
  }

  async function handleDeleteLesson(lessonId: string) {
    try {
      await deleteDoc(doc(db, 'lessons', lessonId));
      setLessons((prev) => prev.filter((l) => l.id !== lessonId));
      setSelectedLesson((prev) => (prev && prev.id === lessonId ? null : prev));
      logAdminAction({
        action: "Dars o'chirildi",
        targetType: 'lesson',
        targetId: lessonId,
        details: `Lesson ID: ${lessonId}`,
      });
      showToast("Dars o'chirildi");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `lessons/${lessonId}`);
    }
  }

  async function handleSeedDemoData() {
    if (!userProfile || !userAccess?.isAdmin) return;
    try {
      for (const u of SEED_USERS_PUBLIC) {
        await setDoc(doc(db, 'publicUsers', u.uid), { ...u, updatedAt: serverTimestamp() });
      }
      for (const l of [...SEED_LESSONS, ...SAMPLE_LESSONS]) {
        const { id, ...rest } = l;
        await setDoc(doc(db, 'lessons', id), { ...rest, createdAt: serverTimestamp() });
      }
      for (const a of [...SEED_ASSIGNMENTS, ...SAMPLE_ASSIGNMENTS]) {
        const { id, ...rest } = a;
        await setDoc(doc(db, 'assignments', id), { ...rest, createdAt: serverTimestamp() });
      }
      for (const c of SEED_COMMENTS) {
        const { id, ...rest } = c;
        await setDoc(doc(db, 'lessonComments', id), { ...rest, createdAt: serverTimestamp() });
      }
      for (const q of SEED_QUESTIONS) {
        const { id, ...rest } = q;
        await setDoc(doc(db, 'questions', id), { ...rest, createdAt: serverTimestamp() });
        const list = SEED_ANSWERS[id] || [];
        for (const ans of list) {
          const { id: aId, ...aRest } = ans;
          await setDoc(doc(db, 'questions', id, 'answers', aId), { ...aRest, createdAt: serverTimestamp() });
        }
      }
      await setDoc(doc(db, 'meta', 'seed'), { seeded: true, demoHidden: false, updatedAt: serverTimestamp() });
      setDemoHidden(false);
      await restoreDemoDataServer();
      await loadPublicCatalog();
      fetchServerLeaderboard().then(setServerLeaderboard).catch(() => {});
      showToast("Namunaviy ma'lumotlar yuklandi!");
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'meta/seed');
    }
  }

  async function handleClearDemoData() {
    if (!userProfile || !userAccess?.isAdmin) return;
    try {
      await Promise.all([
        ...Array.from(SEED_USER_IDS).map((uid) => deleteDoc(doc(db, 'publicUsers', uid)).catch(() => {})),
        ...Array.from(SEED_LESSON_IDS).map((id) => deleteDoc(doc(db, 'lessons', id)).catch(() => {})),
        ...Array.from(SAMPLE_LESSON_IDS).map((id) => deleteDoc(doc(db, 'lessons', id)).catch(() => {})),
        ...Array.from(SEED_ASSIGNMENT_IDS).map((id) => deleteDoc(doc(db, 'assignments', id)).catch(() => {})),
        ...Array.from(SAMPLE_ASSIGNMENT_IDS).map((id) => deleteDoc(doc(db, 'assignments', id)).catch(() => {})),
        ...Array.from(SEED_COMMENT_IDS).map((id) => deleteDoc(doc(db, 'lessonComments', id)).catch(() => {})),
        ...Array.from(SEED_QUESTION_IDS).map(async (qId) => {
          const list = SEED_ANSWERS[qId] || [];
          await Promise.all(
            list.map((ans) => deleteDoc(doc(db, 'questions', qId, 'answers', ans.id)).catch(() => {})),
          );
          await deleteDoc(doc(db, 'questions', qId)).catch(() => {});
        }),
      ]);
      await setDoc(doc(db, 'meta', 'seed'), { seeded: false, demoHidden: true, updatedAt: serverTimestamp() });
      setDemoHidden(true);
      await clearDemoDataServer();
      setPublicUsers((prev) => prev.filter((u) => !SEED_USER_IDS.has(u.uid)));
      setLessons((prev) => prev.filter((l) => !SEED_LESSON_IDS.has(l.id) && !SAMPLE_LESSON_IDS.has(l.id)));
      setAssignments((prev) => prev.filter((a) => !SEED_ASSIGNMENT_IDS.has(a.id) && !SAMPLE_ASSIGNMENT_IDS.has(a.id)));
      setComments((prev) => prev.filter((c) => !SEED_COMMENT_IDS.has(c.id)));
      setQuestions((prev) => prev.filter((q) => !SEED_QUESTION_IDS.has(q.id)));
      setAnswersByQuestion((prev) => {
        const next = { ...prev };
        SEED_QUESTION_IDS.forEach((id) => {
          delete next[id];
        });
        return next;
      });
      setSelectedLesson((prev) => (prev && (SEED_LESSON_IDS.has(prev.id) || SAMPLE_LESSON_IDS.has(prev.id)) ? null : prev));
      fetchServerLeaderboard().then(setServerLeaderboard).catch(() => {});
      showToast("Test va namuna ma'lumotlar o'chirildi");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'meta/seed');
    }
  }

  async function handleMarkAllNotifsRead() {
    const unread = notifications.filter((n) => !n.read);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    await Promise.all(
      unread.map((n) => updateDoc(doc(db, 'notifications', n.id), { read: true }).catch(() => {})),
    );
  }

  function sendChatNotificationPing(recipientId: string, preview: string) {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'chat:ping', recipientId, preview }));
    }
  }

  function queueDuel(difficulty: Difficulty) {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      showToast('Jonli serverga ulanmoqda...');
      return;
    }
    wsRef.current.send(JSON.stringify({ type: 'duel:queue', difficulty }));
  }

  function joinDuelRoom(joinCode: string) {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      showToast('Jonli serverga ulanmoqda...');
      return;
    }
    wsRef.current.send(JSON.stringify({ type: 'duel:join_room', joinCode }));
  }

  function cancelDuel() {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'duel:cancel' }));
    }
    setDuelState({ status: 'idle', difficulty: 'easy', players: [], index: 0, total: 6 });
  }

  function answerDuel(roomId: string, index: number, answer: number) {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'duel:answer', roomId, index, answer }));
    }
  }

  const handleGamePointsEarned = useCallback(
    async (_points: number, _gameType: GameType) => {
      // Points are already recorded authoritatively by the server during game submission
      const entries = await fetchServerLeaderboard().catch(() => []);
      if (entries.length > 0) setServerLeaderboard(entries);
      await refreshAccess();
    },
    [refreshAccess],
  );

  const handleCopyTeacherInvite = useCallback(async () => {
    if (!userProfile) return;
    const url = buildTeacherInviteUrl(userProfile.uid);
    const ok = await copyToClipboard(url);
    if (ok) {
      showToast('Taklif havolasi nusxalandi!', "O'quvchilaringizga Telegramda yuboring.");
    } else {
      showToast('Havolani nusxalab bo\'lmadi', url);
    }
  }, [userProfile, showToast]);

  function selectMainTab(tab: NavTab) {
    setSecondaryView(null);
    setActiveTab(tab);
    if (tab !== 'lessons') setSelectedLesson(null);
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F6F8FC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9] pb-20 md:pb-10 transition-colors">
      <Navbar
        activeTab={secondaryView ? 'home' : activeTab}
        onSelectTab={selectMainTab}
        user={userProfile}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((v) => !v)}
        unreadNotifs={unreadNotifs}
        onOpenNotifs={() => setNotifsOpen(true)}
        onOpenAuth={() => {
          setAuthModalMode('login');
          setAuthModalOpen(true);
        }}
        onOpenProfile={() => setSecondaryView('profile')}
      />

      <main className="max-w-7xl mx-auto px-4 md:px-6 pt-6 md:pt-8">
        {userProfile?.blocked && (
          <div className="mb-6 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 px-5 py-3.5 text-sm text-rose-700 dark:text-rose-300">
            Hisobingiz admin tomonidan bloklangan. Izoh, savol-javob va xabar yuborish cheklangan.
          </div>
        )}

        {userAccess?.expiringSoonDays !== null && userAccess?.expiringSoonDays !== undefined && (
          <div className="mb-6 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-amber-800 dark:text-amber-200">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <span>
                {userAccess.expiringSoonDays <= 0
                  ? "Premium obunangiz bugun tugaydi. Keyin hisobingiz bepul tarifga o'tadi."
                  : `Premium obunangiz tugashiga ${userAccess.expiringSoonDays} kun qoldi.`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSecondaryView('premium')}
              className="min-h-[36px] px-4 rounded-xl bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shrink-0"
            >
              <Crown className="w-3.5 h-3.5" />
              Uzaytirish
            </button>
          </div>
        )}

        {secondaryView === 'qa' && (
          <QAView
            user={userProfile}
            questions={questions}
            answersByQuestion={answersByQuestion}
            onCreateQuestion={handleCreateQuestion}
            onAddAnswer={handleAddAnswer}
            onMarkBestAnswer={handleMarkBestAnswer}
            onDeleteQuestion={handleDeleteQuestion}
            onDeleteAnswer={handleDeleteAnswer}
            onReportTarget={(targetType, targetId, targetName) =>
              setReportTarget({ targetType, targetId, targetName })
            }
            onRequireAuth={() => {
              setAuthModalMode('login');
              setAuthModalOpen(true);
            }}
          />
        )}

        {secondaryView === 'chat' && (
          <ChatView
            user={userProfile}
            teachers={teachers}
            allUsers={publicUsers}
            activePartner={activeChatPartner}
            onSelectPartner={setActiveChatPartner}
            onSendNotificationPing={sendChatNotificationPing}
            onReportTarget={(targetType, targetId, targetName) =>
              setReportTarget({ targetType, targetId, targetName })
            }
            onRequireAuth={() => {
              setAuthModalMode('login');
              setAuthModalOpen(true);
            }}
          />
        )}

        {secondaryView === 'admin' && userAccess?.isAdmin && (
          <Suspense fallback={<div className="py-12 text-center text-sm text-slate-500">Yuklanmoqda...</div>}>
            <AdminView
              users={publicUsers}
              reports={reports}
              lessons={lessons}
              comments={comments}
              isRootAdmin={Boolean(userAccess.isRootAdmin)}
              onApproveTeacher={handleApproveTeacher}
              onToggleBlockUser={handleToggleBlockUser}
              onResolveReport={handleResolveReport}
              onDeleteLesson={handleDeleteLesson}
              onDeleteComment={handleDeleteComment}
              onSeedDemoData={handleSeedDemoData}
              onClearDemoData={handleClearDemoData}
              onNotify={showToast}
              onAccessRefresh={refreshAccess}
            />
          </Suspense>
        )}

        {secondaryView === 'premium' && (
          <Suspense fallback={<div className="py-12 text-center text-sm text-slate-500">Yuklanmoqda...</div>}>
            <PremiumView
              user={userProfile}
              access={userAccess}
              onAccessUpdated={setUserAccess}
              onNotify={showToast}
              onRequireAuth={() => {
                setAuthModalMode('login');
                setAuthModalOpen(true);
              }}
            />
          </Suspense>
        )}

        {(secondaryView === 'privacy' || secondaryView === 'terms') && (
          <Suspense fallback={<div className="py-12 text-center text-sm text-slate-500">Yuklanmoqda...</div>}>
            <LegalView
              mode={secondaryView}
              onSwitchMode={(next) => setSecondaryView(next)}
              onBack={() => setSecondaryView(null)}
            />
          </Suspense>
        )}

        {secondaryView === 'profile' && userProfile && (
          <ProfileView
            user={userProfile}
            access={userAccess}
            completedCount={completedLessonIds.size}
            onOpenSecondary={(v) => setSecondaryView(v)}
            onLogout={async () => {
              await logoutMediaCookie();
              await logoutUser();
              setUserAccess(null);
              setDailyStatus(null);
              setSecondaryView(null);
              setActiveTab('home');
            }}
            onNotify={showToast}
          />
        )}

        {!secondaryView && activeTab === 'home' && (
          <HomeView
            user={userProfile}
            isAdmin={Boolean(userAccess?.isAdmin)}
            dailyStatus={dailyStatus}
            lessons={lessons}
            completedLessonIds={completedLessonIds}
            assignments={assignments}
            teachers={teachers}
            onNavigateTab={selectMainTab}
            onOpenSecondary={(v) => setSecondaryView(v)}
            onSelectLesson={(lesson) => {
              setSelectedLesson(lesson);
              setSecondaryView(null);
              setActiveTab('lessons');
            }}
            onStartChatWithTeacher={(t) => {
              setActiveChatPartner(t);
              setSecondaryView('chat');
            }}
            onOpenAuth={() => {
              setAuthModalMode('login');
              setAuthModalOpen(true);
            }}
            onOpenDaily={() => setDailyOpen(true)}
            onOpenGuide={() => setGuideOpen(true)}
            onCopyTeacherInvite={handleCopyTeacherInvite}
          />
        )}

        {!secondaryView && activeTab === 'lessons' && (
          <LessonsView
            user={userProfile}
            lessons={lessons}
            completedLessonIds={completedLessonIds}
            selectedLesson={selectedLesson}
            comments={comments}
            teachers={teachers}
            aiLocked={isAssessmentActive}
            sampleTests={demoHidden ? [] : SAMPLE_TESTS}
            onAskAiForLesson={(lesson) => {
              if (isAssessmentActive) {
                showToast("Test paytida AI yordamchi o'chirilgan");
                return;
              }
              setAiLessonContext({
                id: lesson.id,
                title: lesson.title,
                topic: lesson.topic,
                grade: lesson.grade,
                latexFormula: lesson.latexFormula,
                summary: lesson.summary,
              });
              setAiAutoAskToken(Date.now());
              setAiOpen(true);
            }}
            onSelectLesson={setSelectedLesson}
            onMarkComplete={handleMarkLessonComplete}
            onAddComment={handleAddComment}
            onDeleteComment={handleDeleteComment}
            onCreateLesson={handleCreateLesson}
            onUpdateLesson={handleUpdateLesson}
            onDeleteLesson={handleDeleteLesson}
            onStartChatWithTeacher={(t) => {
              setActiveChatPartner(t);
              setSecondaryView('chat');
            }}
            onReportTarget={(targetType, targetId, targetName) =>
              setReportTarget({ targetType, targetId, targetName })
            }
            onRequireAuth={() => {
              setAuthModalMode('login');
              setAuthModalOpen(true);
            }}
          />
        )}

        {!secondaryView && activeTab === 'assignments' && (
          <AssignmentsView
            user={userProfile}
            assignments={assignments}
            submissions={submissions}
            onSubmitAssignment={handleSubmitAssignment}
            onCreateAssignment={handleCreateAssignment}
            onGradeSubmission={handleGradeSubmission}
            onRequireAuth={() => {
              setAuthModalMode('login');
              setAuthModalOpen(true);
            }}
          />
        )}

        {!secondaryView && activeTab === 'games' && (
          <GamesView
            user={userProfile}
            duelState={duelState}
            onQueueDuel={queueDuel}
            onJoinDuelRoom={joinDuelRoom}
            onCancelDuel={cancelDuel}
            onAnswerDuel={answerDuel}
            onPointsEarned={handleGamePointsEarned}
            onNotify={showToast}
            onAssessmentActiveChange={setIsSoloGameActive}
            onRequireAuth={() => {
              setAuthModalMode('login');
              setAuthModalOpen(true);
            }}
            sampleTests={demoHidden ? [] : SAMPLE_TESTS}
            initialJoinCode={pendingDuelCode}
            onConsumeInitialJoinCode={() => setPendingDuelCode(null)}
          />
        )}

        {!secondaryView && activeTab === 'leaderboard' && (
          <LeaderboardView user={userProfile} entries={combinedLeaderboard} />
        )}
      </main>

      <footer className="max-w-7xl mx-auto px-4 md:px-6 mt-10 pt-5 pb-4 border-t border-slate-200/70 dark:border-slate-800/70 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>© {new Date().getFullYear()} HisobLab — Matematika platformasi</span>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setSecondaryView('privacy')}
            className="hover:text-[#2563EB] dark:hover:text-blue-400 hover:underline cursor-pointer"
          >
            Maxfiylik siyosati
          </button>
          <button
            type="button"
            onClick={() => setSecondaryView('terms')}
            className="hover:text-[#2563EB] dark:hover:text-blue-400 hover:underline cursor-pointer"
          >
            Foydalanish shartlari
          </button>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <AuthOnboardingModal
        open={authModalOpen}
        mode={authModalMode}
        defaultName={firebaseUser?.displayName || ''}
        email={firebaseUser?.email || ''}
        onClose={() => setAuthModalOpen(false)}
        onGoogleLogin={handleGoogleLogin}
        onLogout={async () => {
          await logoutMediaCookie();
          await logoutUser();
          setAuthModalOpen(false);
          setSecondaryView(null);
          setActiveTab('home');
        }}
        onCompleteProfile={handleCompleteProfile}
        onOpenLegal={(view) => {
          setAuthModalOpen(false);
          setSecondaryView(view);
        }}
      />

      <ReportModal
        open={Boolean(reportTarget)}
        targetName={reportTarget?.targetName || ''}
        targetType={reportTarget?.targetType || 'teacher'}
        onClose={() => setReportTarget(null)}
        onSubmit={handleSubmitReport}
      />

      {/* Notifications Drawer */}
      {notifsOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-white dark:bg-[#131C31] h-full border-l border-slate-200 dark:border-slate-800 p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <Bell className="w-5 h-5 text-[#2563EB]" />
                Bildirishnomalar
              </h2>
              <button
                onClick={() => setNotifsOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {unreadNotifs > 0 && (
              <button
                type="button"
                onClick={handleMarkAllNotifsRead}
                className="text-xs font-semibold text-[#2563EB] flex items-center gap-1 cursor-pointer self-start"
              >
                <CheckCheck className="w-4 h-4" />
                Barchasini o'qilgan deb belgilash
              </button>
            )}
            <div className="flex-1 overflow-y-auto space-y-2.5">
              {notifications.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">Hozircha bildirishnomalar yo'q.</p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-xl p-3.5 border text-sm ${
                      n.read
                        ? 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                        : 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800'
                    }`}
                  >
                    <p className="font-bold text-slate-900 dark:text-white">{n.title}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{n.body}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating AI Math Tutor Button (hidden during active tests & ranked 1v1 duels) */}
      {!isAssessmentActive && !aiOpen && (
        <button
          type="button"
          onClick={() => {
            if (!userProfile) {
              setAuthModalMode('login');
              setAuthModalOpen(true);
              return;
            }
            setAiOpen(true);
          }}
          className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40 min-h-[50px] px-4 rounded-2xl bg-indigo-600 text-white shadow-lg hover:bg-indigo-700 active:scale-95 transition-all flex items-center gap-2 font-display text-sm font-bold cursor-pointer"
        >
          <Sparkles className="w-5 h-5" />
          <span className="hidden sm:inline">AI yordamchi</span>
        </button>
      )}

      <AiTutorDrawer
        open={aiOpen}
        user={userProfile}
        lockedByAssessment={isAssessmentActive}
        lessonContext={aiLessonContext}
        autoAskToken={aiAutoAskToken}
        onClearLessonContext={() => setAiLessonContext(null)}
        onClose={() => setAiOpen(false)}
        onRequireAuth={() => {
          setAiOpen(false);
          setAuthModalMode('login');
          setAuthModalOpen(true);
        }}
      />

      <DailyChallengeModal
        open={dailyOpen}
        user={userProfile}
        onClose={() => setDailyOpen(false)}
        onCompleted={async (pointsAwarded, dailyStreak) => {
          showToast('Kunlik masala bajarildi!', `+${pointsAwarded} ball · ${dailyStreak} kun seriya`);
          await refreshDailyStatus();
          await refreshAccess();
          fetchServerLeaderboard().then(setServerLeaderboard).catch(() => {});
        }}
        onRequireAuth={() => {
          setAuthModalMode('login');
          setAuthModalOpen(true);
        }}
      />

      <QuickStartGuideModal
        open={guideOpen}
        onClose={() => {
          setGuideOpen(false);
          try {
            localStorage.setItem('hisoblab_guide_seen', '1');
          } catch {
            // ignore storage errors
          }
        }}
        onStartDaily={() => setDailyOpen(true)}
      />

      <OfflineIndicator />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-20 right-4 z-50 max-w-sm rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-3 shadow-lg animate-soft-pop">
          <p className="text-sm font-bold">{toast.title}</p>
          {toast.body && <p className="text-xs opacity-85 mt-0.5">{toast.body}</p>}
        </div>
      )}
    </div>
  );
}
