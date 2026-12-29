import { useCallback, useEffect, useState } from 'react';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import {
  Ban,
  CheckCircle2,
  CreditCard,
  Crown,
  Database,
  Eye,
  Flag,
  Gift,
  History,
  MessageSquare,
  Plus,
  RefreshCw,
  Shield,
  ShieldCheck,
  Tag,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  AdminOverviewResponse,
  ChatMessage,
  FEATURE_LIST,
  FeatureAccessMode,
  FeatureKey,
  Lesson,
  LessonComment,
  Report,
  UserPublic,
  formatUzs,
} from '../types';
import { db } from '../lib/firebase';
import {
  createPlan,
  createPromoCode,
  deletePlan,
  deletePromoCode,
  fetchAdminOverview,
  grantPremiumManual,
  manageServerAdmin,
  revokePremiumManual,
  updatePlan,
  updatePlatformConfig,
  updatePromoCode,
} from '../lib/api';
import { Avatar } from './Avatar';

type AdminTab = 'overview' | 'features' | 'plans' | 'payments' | 'logs';

interface AdminViewProps {
  users: UserPublic[];
  reports: Report[];
  lessons: Lesson[];
  comments: LessonComment[];
  isRootAdmin: boolean;
  onApproveTeacher: (uid: string, approved: boolean) => Promise<void>;
  onToggleBlockUser: (uid: string, blocked: boolean) => Promise<void>;
  onResolveReport: (reportId: string) => Promise<void>;
  onDeleteLesson: (lessonId: string) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  onSeedDemoData: () => Promise<void>;
  onClearDemoData: () => Promise<void>;
  onNotify: (title: string, body?: string) => void;
  onAccessRefresh: () => void;
}

export function AdminView({
  users,
  reports,
  lessons,
  comments,
  isRootAdmin,
  onApproveTeacher,
  onToggleBlockUser,
  onResolveReport,
  onDeleteLesson,
  onDeleteComment,
  onSeedDemoData,
  onClearDemoData,
  onNotify,
  onAccessRefresh,
}: AdminViewProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [overviewErr, setOverviewErr] = useState('');

  const [seeding, setSeeding] = useState(false);
  const [clearingDemo, setClearingDemo] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [seedDone, setSeedDone] = useState('');

  // Reported chat inspector
  const [inspectingReport, setInspectingReport] = useState<Report | null>(null);
  const [reportedMsgs, setReportedMsgs] = useState<ChatMessage[]>([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [chatReadErr, setChatReadErr] = useState('');

  // Free period / feature config
  const [savingConfig, setSavingConfig] = useState(false);
  const [freePeriodLabel, setFreePeriodLabel] = useState('');

  // Plan form
  const [planName, setPlanName] = useState('');
  const [planPrice, setPlanPrice] = useState('49000');
  const [planDays, setPlanDays] = useState('30');
  const [planDiscount, setPlanDiscount] = useState('0');
  const [planDesc, setPlanDesc] = useState('');

  // Promo form
  const [promoCode, setPromoCode] = useState('');
  const [promoDiscount, setPromoDiscount] = useState('15');
  const [promoMaxUses, setPromoMaxUses] = useState('100');

  // Manual Premium grant
  const [grantUid, setGrantUid] = useState('');
  const [grantDays, setGrantDays] = useState('30');

  // Server admin add
  const [newAdminUid, setNewAdminUid] = useState('');

  const teacherRequests = users.filter((u) => u.role === 'teacher');
  const manageableUsers = users.filter((u) => u.role !== 'admin');
  const openReports = reports.filter((r) => r.status === 'open');

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    setOverviewErr('');
    try {
      const data = await fetchAdminOverview();
      setOverview(data);
      setFreePeriodLabel(data.platformConfig.freePeriodLabel || '');
    } catch (err) {
      setOverviewErr(err instanceof Error ? err.message : "Server ma'lumotlarini yuklab bo'lmadi.");
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function handleSeed() {
    setSeeding(true);
    setSeedDone('');
    try {
      await onSeedDemoData();
      setSeedDone("Namunaviy darslar, vazifalar, 1–11-sinf test va bellashuvlar, foydalanuvchilar va savol-javoblar bazaga muvaffaqiyatli yuklandi.");
    } finally {
      setSeeding(false);
    }
  }

  async function handleClearDemoConfirmed() {
    setClearingDemo(true);
    setSeedDone('');
    try {
      await onClearDemoData();
      setConfirmClearOpen(false);
      setSeedDone("Barcha namunaviy (test) ma'lumotlar, jumladan 1–11-sinf dars, vazifa, test va bellashuvlar o'chirildi.");
      await loadOverview();
    } finally {
      setClearingDemo(false);
    }
  }

  async function handleInspectReportedChat(report: Report) {
    setInspectingReport(report);
    setReportedMsgs([]);
    setChatReadErr('');
    setLoadingChat(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'chatRooms', report.targetId, 'messages'), orderBy('createdAt', 'asc')),
      );
      setReportedMsgs(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            roomId: String(data.roomId || report.targetId),
            senderId: String(data.senderId || ''),
            senderName: String(data.senderName || ''),
            senderRole: data.senderRole || 'student',
            recipientId: String(data.recipientId || ''),
            text: String(data.text || ''),
            createdAt:
              typeof data.createdAt?.toDate === 'function'
                ? data.createdAt.toDate().toISOString()
                : String(data.createdAt || ''),
          };
        }),
      );
    } catch {
      setChatReadErr("Shikoyat qilingan suhbat xabarlarini o'qib bo'lmadi.");
    } finally {
      setLoadingChat(false);
    }
  }

  async function handleToggleFreePeriod() {
    if (!overview) return;
    setSavingConfig(true);
    try {
      const next = !overview.platformConfig.freePeriodEnabled;
      await updatePlatformConfig({ freePeriodEnabled: next, freePeriodLabel });
      await loadOverview();
      onAccessRefresh();
      onNotify(
        next ? 'Tekin davr yoqildi' : "Tekin davr o'chirildi",
        next
          ? "Barcha funksiyalar hamma uchun vaqtincha ochildi."
          : "Premium deb belgilangan funksiyalar faqat obunachilarga ko'rinadi.",
      );
    } catch (err) {
      onNotify('Xatolik', err instanceof Error ? err.message : "Saqlab bo'lmadi.");
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleToggleFeature(key: FeatureKey, mode: FeatureAccessMode) {
    if (!overview) return;
    setSavingConfig(true);
    try {
      await updatePlatformConfig({
        featureAccess: {
          ...overview.platformConfig.featureAccess,
          [key]: mode,
        },
      });
      await loadOverview();
      onAccessRefresh();
      onNotify('Funksiya yangilandi', `${key} → ${mode === 'premium' ? 'Premium' : 'Bepul'}`);
    } catch (err) {
      onNotify('Xatolik', err instanceof Error ? err.message : "Saqlab bo'lmadi.");
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleSaveFreeLabel() {
    setSavingConfig(true);
    try {
      await updatePlatformConfig({ freePeriodLabel });
      await loadOverview();
      onAccessRefresh();
      onNotify('Izoh saqlandi');
    } catch (err) {
      onNotify('Xatolik', err instanceof Error ? err.message : "Saqlab bo'lmadi.");
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleCreatePlan(e: React.FormEvent) {
    e.preventDefault();
    try {
      await createPlan({
        name: planName,
        priceUzs: Number(planPrice),
        durationDays: Number(planDays),
        discountPercent: Number(planDiscount),
        description: planDesc,
      });
      setPlanName('');
      setPlanDesc('');
      await loadOverview();
      onNotify("Yangi tarif qo'shildi!");
    } catch (err) {
      onNotify('Xatolik', err instanceof Error ? err.message : "Tarif qo'shib bo'lmadi.");
    }
  }

  async function handleCreatePromo(e: React.FormEvent) {
    e.preventDefault();
    try {
      await createPromoCode({
        code: promoCode,
        discountPercent: Number(promoDiscount),
        maxUses: Number(promoMaxUses),
      });
      setPromoCode('');
      await loadOverview();
      onNotify("Yangi promokod qo'shildi!");
    } catch (err) {
      onNotify('Xatolik', err instanceof Error ? err.message : "Promokod qo'shib bo'lmadi.");
    }
  }

  async function handleGrantPremium(e: React.FormEvent) {
    e.preventDefault();
    const targetUser = users.find((u) => u.uid === grantUid);
    if (!grantUid) return;
    try {
      await grantPremiumManual({
        uid: grantUid,
        displayName: targetUser?.displayName || grantUid,
        durationDays: Number(grantDays),
      });
      await loadOverview();
      onAccessRefresh();
      onNotify('Premium berildi!', `${targetUser?.displayName || grantUid} · ${grantDays} kun`);
    } catch (err) {
      onNotify('Xatolik', err instanceof Error ? err.message : "Premium berib bo'lmadi.");
    }
  }

  async function handleRevokePremium(uid: string) {
    try {
      await revokePremiumManual(uid);
      await loadOverview();
      onAccessRefresh();
      onNotify('Premium bekor qilindi');
    } catch (err) {
      onNotify('Xatolik', err instanceof Error ? err.message : "Bekor qilib bo'lmadi.");
    }
  }

  async function handleAdminAction(uid: string, action: 'add' | 'remove') {
    try {
      await manageServerAdmin(uid, action);
      setNewAdminUid('');
      await loadOverview();
      onNotify(action === 'add' ? 'Admin huquqi berildi' : 'Admin huquqi olindi');
    } catch (err) {
      onNotify('Xatolik', err instanceof Error ? err.message : "Yangilab bo'lmadi.");
    }
  }

  const tabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Umumiy', icon: Shield },
    { id: 'features', label: 'Funksiyalar va tekin davr', icon: Gift },
    { id: 'plans', label: 'Tariflar va promokodlar', icon: Tag },
    { id: 'payments', label: "Premium va to'lovlar", icon: CreditCard },
    { id: 'logs', label: 'Adminlar va jurnal', icon: History },
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Shield className="w-7 h-7 text-indigo-600" />
            Admin boshqaruv paneli
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Foydalanuvchilar, kontent, tariflar, Payme/Click to'lovlari va amallar jurnali (server tasdiqlagan)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadOverview}
            disabled={loadingOverview}
            className="min-h-[42px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loadingOverview ? 'animate-spin' : ''}`} />
            Yangilash
          </button>
          <button
            type="button"
            disabled={seeding || clearingDemo}
            onClick={handleSeed}
            className="min-h-[42px] px-4 rounded-xl bg-indigo-600 text-white text-xs font-semibold flex items-center gap-2 hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
          >
            <Database className="w-4 h-4" />
            {seeding ? 'Yuklanmoqda...' : "Namunaviy ma'lumotlar"}
          </button>
          <button
            type="button"
            disabled={seeding || clearingDemo}
            onClick={() => setConfirmClearOpen(true)}
            className="min-h-[42px] px-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2 hover:bg-rose-100 dark:hover:bg-rose-950/50 disabled:opacity-60 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            {clearingDemo ? "O'chirilmoqda..." : "Test ma'lumotlarni o'chirish"}
          </button>
        </div>
      </div>

      {seedDone && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          {seedDone}
        </div>
      )}

      {overviewErr && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {overviewErr}
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Foydalanuvchilar</p>
          <p className="font-display text-2xl font-extrabold tabular-nums mt-1">{users.length}</p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Crown className="w-3.5 h-3.5 text-amber-500" />
            Faol Premium
          </p>
          <p className="font-display text-2xl font-extrabold text-amber-600 tabular-nums mt-1">
            {overview?.activePremiumCount ?? 0}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
            Oylik tushum
          </p>
          <p className="font-display text-lg md:text-xl font-extrabold text-emerald-600 tabular-nums mt-1">
            {formatUzs(overview?.monthlyRevenueTotalUzs ?? 0)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Ochiq shikoyatlar</p>
          <p className="font-display text-2xl font-extrabold text-rose-600 tabular-nums mt-1">
            {openReports.length}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                active
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW (All existing moderation & approvals preserved) */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* Teacher Approvals */}
          <section className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-[#2563EB]" />
              O'qituvchilar tasdig'i
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {teacherRequests.map((t) => (
                <div key={t.uid} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={t.displayName} src={t.photoURL} size="sm" />
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{t.displayName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t.specialty || 'Matematika'} · {t.teacherApproved ? 'Tasdiqlangan' : 'Kutilmoqda'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApproveTeacher(t.uid, !t.teacherApproved)}
                    className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
                      t.teacherApproved
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                    }`}
                  >
                    {t.teacherApproved ? 'Tasdiqni bekor qilish' : 'Tasdiqlash'}
                  </button>
                </div>
              ))}
              {teacherRequests.length === 0 && (
                <p className="text-sm text-slate-500 py-4">O'qituvchi arizalari hozircha yo'q.</p>
              )}
            </div>
          </section>

          {/* Complaints / Reports */}
          <section className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Flag className="w-5 h-5 text-rose-500" />
              Shikoyatlar ({reports.length})
            </h2>
            {reports.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-3">Shikoyatlar mavjud emas.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {reports.map((r) => (
                  <div key={r.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {r.targetType} · {r.targetName || r.targetId} · Yuboruvchi: {r.reporterName}
                      </p>
                      <p className="text-sm text-slate-900 dark:text-white">{r.reason}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {r.targetType === 'chat' && (
                        <button
                          type="button"
                          onClick={() => handleInspectReportedChat(r)}
                          className="min-h-[38px] px-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Suhbatni ko'rish
                        </button>
                      )}
                      {r.targetType === 'comment' && (
                        <button
                          type="button"
                          onClick={() => onDeleteComment(r.targetId)}
                          className="min-h-[38px] px-3.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Izohni o'chirish
                        </button>
                      )}
                      {r.status === 'resolved' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                          <CheckCircle2 className="w-4 h-4" />
                          Hal qilindi
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onResolveReport(r.id)}
                          className="min-h-[38px] px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                        >
                          Hal qilindi deb belgilash
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Block / Unblock Users */}
          <section className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Ban className="w-5 h-5 text-rose-500" />
              Foydalanuvchilarni boshqarish (bloklash)
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {manageableUsers.map((u) => (
                <div key={u.uid} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={u.displayName} src={u.photoURL} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{u.displayName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {u.role === 'teacher' ? "O'qituvchi" : `${u.grade}-sinf o'quvchi`}
                        {u.blocked ? ' · Bloklangan' : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleBlockUser(u.uid, !u.blocked)}
                    className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer shrink-0 ${
                      u.blocked
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/50'
                    }`}
                  >
                    {u.blocked ? 'Blokdan ochish' : 'Bloklash'}
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Comment Moderation */}
          <section className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-[#2563EB]" />
              Dars izohlarini boshqarish ({comments.length})
            </h2>
            {comments.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-3">Izohlar yo'q.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
                {comments.map((c) => (
                  <div key={c.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-bold text-slate-900 dark:text-white">{c.authorName}</span> · {c.lessonId}
                      </p>
                      <p className="text-sm text-slate-700 dark:text-slate-300 break-words">{c.body}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteComment(c.id)}
                      className="min-h-[36px] px-3 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      O'chirish
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Content Moderation */}
          <section className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">Darslarni boshqarish</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {lessons.map((l) => (
                <div key={l.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{l.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {l.grade}-sinf · {l.topic} · {l.teacherName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteLesson(l.id)}
                    className="min-h-[38px] px-3 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                    O'chirish
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: FEATURES & FREE PERIOD */}
      {tab === 'features' && overview && (
        <div className="space-y-5">
          <section className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Gift className="w-5 h-5 text-[#2563EB]" />
                  Tekin davr rejimi
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Yoqiq bo'lsa, quyidagi barcha funksiyalar hamma foydalanuvchilar uchun bepul ishlaydi.
                </p>
              </div>
              <button
                type="button"
                disabled={savingConfig}
                onClick={handleToggleFreePeriod}
                className={`min-h-[44px] px-5 rounded-xl text-sm font-bold cursor-pointer shrink-0 ${
                  overview.platformConfig.freePeriodEnabled
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100'
                }`}
              >
                {overview.platformConfig.freePeriodEnabled ? "Yoqiq (O'chirish)" : "O'chiq (Yoqish)"}
              </button>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={freePeriodLabel}
                onChange={(e) => setFreePeriodLabel(e.target.value)}
                placeholder="Tekin davr xabari..."
                className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
              />
              <button
                type="button"
                disabled={savingConfig}
                onClick={handleSaveFreeLabel}
                className="min-h-[42px] px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer"
              >
                Matnni saqlash
              </button>
            </div>
          </section>

          <section className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Har bir funksiyani "Bepul" yoki "Premium" qilish
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {FEATURE_LIST.map((f) => {
                const mode = overview.platformConfig.featureAccess[f.key] || 'free';
                return (
                  <div key={f.key} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{f.label}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{f.description}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={savingConfig}
                        onClick={() => handleToggleFeature(f.key, 'free')}
                        className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold cursor-pointer ${
                          mode === 'free'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Bepul
                      </button>
                      <button
                        type="button"
                        disabled={savingConfig}
                        onClick={() => handleToggleFeature(f.key, 'premium')}
                        className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold cursor-pointer ${
                          mode === 'premium'
                            ? 'bg-amber-500 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Premium
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: PLANS & PROMO CODES */}
      {tab === 'plans' && overview && (
        <div className="space-y-6">
          {/* Plans */}
          <section className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Crown className="w-5 h-5 text-amber-500" />
              Tariflar
            </h2>
            <form onSubmit={handleCreatePlan} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5 bg-slate-50 dark:bg-slate-900 p-3.5 rounded-xl">
              <input
                type="text"
                required
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                placeholder="Tarif nomi"
                className="min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <input
                type="number"
                required
                min={0}
                value={planPrice}
                onChange={(e) => setPlanPrice(e.target.value)}
                placeholder="Narxi (so'm)"
                className="min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <input
                type="number"
                required
                min={1}
                value={planDays}
                onChange={(e) => setPlanDays(e.target.value)}
                placeholder="Muddat (kun)"
                className="min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <input
                type="number"
                min={0}
                max={90}
                value={planDiscount}
                onChange={(e) => setPlanDiscount(e.target.value)}
                placeholder="Chegirma (%)"
                className="min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-lg bg-[#2563EB] text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Qo'shish
              </button>
              <input
                type="text"
                value={planDesc}
                onChange={(e) => setPlanDesc(e.target.value)}
                placeholder="Qisqa tavsif (ixtiyoriy)"
                className="sm:col-span-2 lg:col-span-5 min-h-[38px] px-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </form>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {overview.plans.map((p) => (
                <div key={p.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {p.name} · <span className="text-[#2563EB]">{formatUzs(p.priceUzs)}</span>
                      {p.discountPercent > 0 && <span className="text-emerald-600 ml-1.5">(-{p.discountPercent}%)</span>}
                    </p>
                    <p className="text-xs text-slate-500">
                      {p.durationDays} kun · {p.active ? 'Faol' : 'Nofaol'} {p.description ? `· ${p.description}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await updatePlan(p.id, { active: !p.active });
                        await loadOverview();
                        onNotify('Tarif holati yangilandi');
                      }}
                      className="min-h-[34px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer"
                    >
                      {p.active ? "To'xtatish" : 'Faollashtirish'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deletePlan(p.id);
                        await loadOverview();
                        onNotify("Tarif o'chirildi");
                      }}
                      className="min-h-[34px] px-2.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Promo Codes */}
          <section className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Tag className="w-5 h-5 text-emerald-600" />
              Promokodlar
            </h2>
            <form onSubmit={handleCreatePromo} className="grid sm:grid-cols-4 gap-2.5 bg-slate-50 dark:bg-slate-900 p-3.5 rounded-xl">
              <input
                type="text"
                required
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                placeholder="Kod (masalan: MAKTAB20)"
                className="min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
              />
              <input
                type="number"
                required
                min={1}
                max={90}
                value={promoDiscount}
                onChange={(e) => setPromoDiscount(e.target.value)}
                placeholder="Chegirma (%)"
                className="min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <input
                type="number"
                required
                min={0}
                value={promoMaxUses}
                onChange={(e) => setPromoMaxUses(e.target.value)}
                placeholder="Limit (0 = cheksiz)"
                className="min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Yaratish
              </button>
            </form>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {overview.promoCodes.map((pr) => (
                <div key={pr.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-mono font-bold text-slate-900 dark:text-white">
                      {pr.code} · <span className="text-emerald-600">-{pr.discountPercent}%</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      Ishlatilgan: {pr.usedCount} / {pr.maxUses === 0 ? 'cheksiz' : pr.maxUses} · {pr.active ? 'Faol' : 'Nofaol'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await updatePromoCode(pr.id, { active: !pr.active });
                        await loadOverview();
                        onNotify('Promokod holati yangilandi');
                      }}
                      className="min-h-[34px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer"
                    >
                      {pr.active ? "O'chirish" : 'Yoqish'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deletePromoCode(pr.id);
                        await loadOverview();
                        onNotify("Promokod o'chirildi");
                      }}
                      className="min-h-[34px] px-2.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
              {overview.promoCodes.length === 0 && (
                <p className="text-sm text-slate-500 py-3">Hozircha promokodlar yo'q.</p>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: PREMIUM GRANTS, PAYMENTS & REVENUE */}
      {tab === 'payments' && overview && (
        <div className="space-y-6">
          {/* Payment Integration Status (NO secret values ever shown) */}
          <section className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#2563EB]" />
              To'lov tizimlari holati (server sozlamalari)
            </h2>
            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3.5 border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500">Rejim</p>
                <p className="font-bold text-amber-600 uppercase mt-0.5">{overview.paymentConfigStatus.paymentMode}</p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3.5 border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500">Payme (server kalitlari)</p>
                <p className={`font-bold mt-0.5 ${overview.paymentConfigStatus.paymeConfigured ? 'text-emerald-600' : 'text-slate-600 dark:text-slate-300'}`}>
                  {overview.paymentConfigStatus.paymeConfigured ? 'Sozlangan' : 'Test rejimida'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3.5 border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500">Click (server kalitlari)</p>
                <p className={`font-bold mt-0.5 ${overview.paymentConfigStatus.clickConfigured ? 'text-emerald-600' : 'text-slate-600 dark:text-slate-300'}`}>
                  {overview.paymentConfigStatus.clickConfigured ? 'Sozlangan' : 'Test rejimida'}
                </p>
              </div>
            </div>
          </section>

          {/* Manual Grant / Revoke Premium */}
          <section className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Crown className="w-5 h-5 text-amber-500" />
              Premiumni qo'lda berish va bekor qilish
            </h2>
            <form onSubmit={handleGrantPremium} className="grid sm:grid-cols-4 gap-2.5 bg-slate-50 dark:bg-slate-900 p-3.5 rounded-xl">
              <select
                required
                value={grantUid}
                onChange={(e) => setGrantUid(e.target.value)}
                className="sm:col-span-2 min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              >
                <option value="">Foydalanuvchini tanlang...</option>
                {users.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.displayName} ({u.role})
                  </option>
                ))}
              </select>
              <input
                type="number"
                required
                min={1}
                max={1825}
                value={grantDays}
                onChange={(e) => setGrantDays(e.target.value)}
                placeholder="Kun soni"
                className="min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
              >
                Premium berish
              </button>
            </form>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {overview.subscriptions.length === 0 ? (
                <p className="text-sm text-slate-500 py-3">Hozircha obunalar mavjud emas.</p>
              ) : (
                overview.subscriptions.map((s) => (
                  <div key={s.uid} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {s.displayName || s.uid} · {s.planName}
                      </p>
                      <p className="text-xs text-slate-500">
                        Holat: {s.status === 'active' ? 'Faol' : s.status === 'expired' ? 'Muddati tugagan' : 'Bekor qilingan'} ·
                        Tugash: {new Date(s.expiresAt).toLocaleDateString('uz-UZ')} · Manba: {s.grantedBy === 'admin' ? 'Admin' : "To'lov"}
                      </p>
                    </div>
                    {s.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => handleRevokePremium(s.uid)}
                        className="min-h-[34px] px-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-xs font-bold cursor-pointer shrink-0"
                      >
                        Bekor qilish
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Monthly Revenue */}
          <section className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-emerald-600" />
                Oylik tushum
              </h2>
              <span className="text-xs font-bold text-slate-500">
                Jami: {formatUzs(overview.totalRevenueUzs)}
              </span>
            </div>
            {overview.monthlyRevenueHistory.length === 0 ? (
              <p className="text-sm text-slate-500 py-2">Hali tasdiqlangan to'lovlar yo'q.</p>
            ) : (
              <div className="grid sm:grid-cols-3 gap-3">
                {overview.monthlyRevenueHistory.map((m) => (
                  <div key={m.month} className="rounded-xl bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800 p-3.5">
                    <p className="text-xs text-slate-600 dark:text-slate-300 font-semibold">{m.month}</p>
                    <p className="font-display text-lg font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      {formatUzs(m.amountUzs)}
                    </p>
                    <p className="text-[11px] text-slate-500">{m.count} ta to'lov</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Payments History Table */}
          <section className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[#2563EB]" />
              To'lovlar tarixi ({overview.payments.length})
            </h2>
            {overview.payments.length === 0 ? (
              <p className="text-sm text-slate-500 py-3">To'lovlar tarixi bo'sh.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2 pr-3">Buyurtma</th>
                      <th className="py-2 pr-3">Foydalanuvchi</th>
                      <th className="py-2 pr-3">Tarif</th>
                      <th className="py-2 pr-3">Tizim</th>
                      <th className="py-2 pr-3">Summa</th>
                      <th className="py-2 pr-3">Holat</th>
                      <th className="py-2">Sana</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {overview.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3 font-mono font-semibold">{p.orderId}</td>
                        <td className="py-2.5 pr-3">{p.userName}</td>
                        <td className="py-2.5 pr-3">{p.planName}</td>
                        <td className="py-2.5 pr-3 uppercase font-bold">{p.provider} ({p.mode})</td>
                        <td className="py-2.5 pr-3 tabular-nums font-bold">{formatUzs(p.finalAmountUzs)}</td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`font-bold ${
                              p.status === 'paid'
                                ? 'text-emerald-600'
                                : p.status === 'pending'
                                  ? 'text-amber-600'
                                  : 'text-rose-600'
                            }`}
                          >
                            {p.status === 'paid'
                              ? "To'langan"
                              : p.status === 'pending'
                                ? 'Kutilmoqda'
                                : p.status === 'cancelled'
                                  ? 'Bekor'
                                  : 'Xato'}
                          </span>
                        </td>
                        <td className="py-2.5 text-slate-500">
                          {new Date(p.createdAt).toLocaleString('uz-UZ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 5: SERVER ADMINS & AUDIT LOG */}
      {tab === 'logs' && overview && (
        <div className="space-y-6">
          <section className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Shield className="w-5 h-5 text-indigo-600" />
              Admin huquqlari (faqat server beradi)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Admin huquqini brauzer tomonidan o'zgartirib bo'lmaydi. Faqat asosiy server administratori qo'shimcha admin qo'shishi yoki olishi mumkin.
            </p>
            {isRootAdmin && (
              <div className="flex flex-col sm:flex-row gap-2.5">
                <select
                  value={newAdminUid}
                  onChange={(e) => setNewAdminUid(e.target.value)}
                  className="flex-1 min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  <option value="">Foydalanuvchini tanlang...</option>
                  {users
                    .filter((u) => !overview.adminUids.includes(u.uid))
                    .map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.displayName} ({u.uid})
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  disabled={!newAdminUid}
                  onClick={() => handleAdminAction(newAdminUid, 'add')}
                  className="min-h-[42px] px-4 rounded-xl bg-indigo-600 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  Admin qo'shish
                </button>
              </div>
            )}
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {overview.adminUids.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">Qo'shimcha adminlar tayinlanmagan (faqat asosiy admin faol).</p>
              ) : (
                overview.adminUids.map((uid) => {
                  const u = users.find((x) => x.uid === uid);
                  return (
                    <div key={uid} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {u?.displayName || uid} <span className="text-slate-400 font-mono">({uid})</span>
                      </span>
                      {isRootAdmin && (
                        <button
                          type="button"
                          onClick={() => handleAdminAction(uid, 'remove')}
                          className="text-rose-600 font-bold cursor-pointer"
                        >
                          Olib tashlash
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <History className="w-5 h-5 text-[#2563EB]" />
              Amallar va to'lovlar jurnali ({overview.auditLogs.length})
            </h2>
            {overview.auditLogs.length === 0 ? (
              <p className="text-sm text-slate-500 py-3">Jurnal hozircha bo'sh.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[480px] overflow-y-auto">
                {overview.auditLogs.map((log) => (
                  <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white">{log.action}</p>
                      <p className="text-slate-500 dark:text-slate-400 break-words">
                        {log.actorName} ({log.actorRole}) · {log.details}
                      </p>
                    </div>
                    <span className="text-slate-400 shrink-0">
                      {new Date(log.createdAt).toLocaleString('uz-UZ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Reported Chat Review Modal */}
      {inspectingReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-lg max-h-[85vh] flex flex-col rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Shikoyat qilingan suhbat
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sabab: {inspectingReport.reason}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingReport(null)}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {loadingChat ? (
                <p className="text-sm text-slate-500 py-6 text-center">Yuklanmoqda...</p>
              ) : chatReadErr ? (
                <p className="text-sm text-rose-600 py-6 text-center">{chatReadErr}</p>
              ) : reportedMsgs.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">Bu suhbatda xabarlar topilmadi.</p>
              ) : (
                reportedMsgs.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-1 text-sm"
                  >
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-300">{m.senderName}</p>
                    <p className="text-slate-900 dark:text-white whitespace-pre-line break-words">{m.text}</p>
                  </div>
                ))
              )}
            </div>
            <button
              type="button"
              onClick={() => setInspectingReport(null)}
              className="w-full min-h-[42px] rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold cursor-pointer"
            >
              Yopish
            </button>
          </div>
        </div>
      )}

      {/* Clear Demo Data Inline Confirmation Modal */}
      {confirmClearOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Test ma'lumotlarni o'chirish
              </h3>
              <button
                type="button"
                disabled={clearingDemo}
                onClick={() => setConfirmClearOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Barcha namunaviy darslar, vazifalar, 1–11-sinf test va bellashuvlar (NAM01–NAM11), izohlar, savol-javoblar va test foydalanuvchi profillari bazadan o'chiriladi. Haqiqiy foydalanuvchilar va ularning darslari saqlanib qoladi. Keyin xohlasangiz «Namunaviy ma'lumotlar» tugmasi bilan qayta tiklashingiz mumkin.
            </p>
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                disabled={clearingDemo}
                onClick={() => setConfirmClearOpen(false)}
                className="flex-1 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={clearingDemo}
                onClick={handleClearDemoConfirmed}
                className="flex-1 min-h-[42px] rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                {clearingDemo ? "O'chirilmoqda..." : "Ha, o'chirish"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
