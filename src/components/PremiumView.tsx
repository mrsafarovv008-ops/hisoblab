import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  Gift,
  Lock,
  Receipt,
  ShieldCheck,
  Sparkles,
  Tag,
  XCircle,
} from 'lucide-react';
import {
  FEATURE_LIST,
  PaymentRecord,
  SubscriptionPlan,
  UserAccessState,
  UserPrivate,
  formatUzs,
} from '../types';
import {
  BillingPlansResponse,
  checkPromoCode,
  confirmTestPayment,
  createPaymentOrder,
  fetchBillingPlans,
  fetchMyPayments,
} from '../lib/api';
import { triggerCelebration } from '../lib/celebration';

interface PremiumViewProps {
  user: UserPrivate | null;
  access: UserAccessState | null;
  onAccessUpdated: (next: UserAccessState) => void;
  onNotify: (title: string, body?: string) => void;
  onRequireAuth: () => void;
}

export function PremiumView({
  user,
  access,
  onAccessUpdated,
  onNotify,
  onRequireAuth,
}: PremiumViewProps) {
  const [billing, setBilling] = useState<BillingPlansResponse | null>(null);
  const [myPayments, setMyPayments] = useState<PaymentRecord[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    promoDiscountPercent: number;
    finalAmountUzs: number;
    discountPercent: number;
  } | null>(null);
  const [promoErr, setPromoErr] = useState('');
  const [checkingPromo, setCheckingPromo] = useState(false);

  const [creatingOrder, setCreatingOrder] = useState<'payme' | 'click' | null>(null);
  const [pendingOrder, setPendingOrder] = useState<{
    payment: PaymentRecord;
    testToken: string;
  } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await fetchBillingPlans();
        if (!active) return;
        setBilling(res);
        if (res.plans.length > 0) {
          setSelectedPlanId((prev) => prev || res.plans[0].id);
        }
        if (user) {
          const hist = await fetchMyPayments();
          if (active) setMyPayments(hist);
        }
      } catch (err) {
        if (active) setErrorMsg(err instanceof Error ? err.message : "Ma'lumotlarni yuklab bo'lmadi.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user]);

  const selectedPlan: SubscriptionPlan | null =
    billing?.plans.find((p) => p.id === selectedPlanId) || billing?.plans[0] || null;

  function calcPlanPrice(plan: SubscriptionPlan) {
    const disc = Math.min(90, Math.max(0, plan.discountPercent || 0));
    return Math.max(0, Math.round(plan.priceUzs * (1 - disc / 100)));
  }

  async function handleCheckPromo() {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!selectedPlan || !promoInput.trim()) return;
    setCheckingPromo(true);
    setPromoErr('');
    setAppliedPromo(null);
    try {
      const res = await checkPromoCode(selectedPlan.id, promoInput.trim());
      setAppliedPromo({
        code: res.code,
        promoDiscountPercent: res.promoDiscountPercent,
        finalAmountUzs: res.finalAmountUzs,
        discountPercent: res.discountPercent,
      });
      onNotify('Promokod qo\'llandi!', `Qo'shimcha -${res.promoDiscountPercent}% chegirma`);
    } catch (err) {
      setPromoErr(err instanceof Error ? err.message : 'Promokod yaroqsiz.');
    } finally {
      setCheckingPromo(false);
    }
  }

  async function handleStartPayment(provider: 'payme' | 'click') {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!selectedPlan) return;
    setCreatingOrder(provider);
    setErrorMsg('');
    try {
      const res = await createPaymentOrder({
        planId: selectedPlan.id,
        provider,
        promoCode: appliedPromo?.code,
      });
      setMyPayments((prev) => [res.payment, ...prev]);
      if (res.providerTestMode && res.testToken) {
        setPendingOrder({ payment: res.payment, testToken: res.testToken });
      } else {
        onNotify(
          "Buyurtma yaratildi",
          `${provider.toUpperCase()} server to'lovi tasdiqlangandan keyin Premium faollashadi.`,
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "To'lovni boshlab bo'lmadi.");
    } finally {
      setCreatingOrder(null);
    }
  }

  async function handleConfirmTest(outcome: 'paid' | 'failed' | 'cancelled') {
    if (!pendingOrder) return;
    setConfirming(true);
    setErrorMsg('');
    try {
      const res = await confirmTestPayment({
        orderId: pendingOrder.payment.orderId,
        testToken: pendingOrder.testToken,
        outcome,
      });
      setMyPayments((prev) =>
        prev.map((p) => (p.orderId === res.payment.orderId ? res.payment : p)),
      );
      onAccessUpdated(res.access);
      setPendingOrder(null);
      setAppliedPromo(null);
      setPromoInput('');
      if (outcome === 'paid') {
        triggerCelebration('big');
        onNotify('Premium faollashtirildi!', "Server to'lovni tasdiqladi.");
      } else {
        onNotify(
          outcome === 'cancelled' ? "To'lov bekor qilindi" : "To'lov amalga oshmadi",
          "Premium yoqilmadi — hisobingiz avvalgi holatda qoldi.",
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "To'lovni tasdiqlashda xatolik.");
    } finally {
      setConfirming(false);
    }
  }

  const displayedPrice = selectedPlan
    ? appliedPromo
      ? appliedPromo.finalAmountUzs
      : calcPlanPrice(selectedPlan)
    : 0;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Crown className="w-7 h-7 text-amber-500" />
            Premium va tariflar
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Payme va Click orqali xavfsiz to'lov (hozircha test rejimida). Premium faqat server tasdiqlaganidan keyin yoqiladi.
          </p>
        </div>
        {billing?.paymentMode === 'test' && (
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3.5 py-2 text-xs font-bold text-amber-800 dark:text-amber-300 self-start">
            <ShieldCheck className="w-4 h-4" />
            To'lov rejimi: Test
          </div>
        )}
      </div>

      {/* Current status card */}
      {access && (
        <div
          className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            access.hasActivePremium
              ? 'bg-emerald-50 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800'
              : access.freePeriodEnabled
                ? 'bg-blue-50 dark:bg-blue-950/25 border-blue-200 dark:border-blue-800'
                : 'bg-white dark:bg-[#131C31] border-slate-200 dark:border-slate-800'
          }`}
        >
          <div className="flex items-start gap-3">
            {access.hasActivePremium ? (
              <Crown className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            ) : access.freePeriodEnabled ? (
              <Gift className="w-6 h-6 text-[#2563EB] shrink-0 mt-0.5" />
            ) : (
              <Sparkles className="w-6 h-6 text-slate-500 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-display font-bold text-slate-900 dark:text-white">
                {access.hasActivePremium
                  ? `Faol obuna: ${access.subscription?.planName || 'Premium'}`
                  : access.freePeriodEnabled
                    ? 'Tekin davr faol!'
                    : 'Bepul tarif'}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                {access.hasActivePremium && access.subscription?.expiresAt
                  ? `Amal qilish muddati: ${new Date(access.subscription.expiresAt).toLocaleDateString('uz-UZ')} gacha`
                  : access.freePeriodEnabled
                    ? access.freePeriodLabel
                    : "Premium funksiyalarni ochish uchun quyidagi tariflardan birini tanlang."}
              </p>
            </div>
          </div>
          {access.expiringSoonDays !== null && (
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-100 dark:bg-amber-900/40 px-3 py-2 text-xs font-bold text-amber-800 dark:text-amber-300 shrink-0">
              <AlertTriangle className="w-4 h-4" />
              {access.expiringSoonDays <= 0
                ? 'Bugun tugaydi!'
                : `${access.expiringSoonDays} kun qoldi`}
            </div>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
          Tariflar yuklanmoqda...
        </div>
      ) : (
        <>
          {/* Plans Grid */}
          <div className="grid md:grid-cols-3 gap-4">
            {(billing?.plans || []).map((plan) => {
              const selected = selectedPlan?.id === plan.id;
              const finalPrice = calcPlanPrice(plan);
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => {
                    setSelectedPlanId(plan.id);
                    setAppliedPromo(null);
                    setPromoErr('');
                  }}
                  className={`text-left rounded-2xl p-5 border-2 transition-all cursor-pointer flex flex-col gap-3 ${
                    selected
                      ? 'bg-white dark:bg-[#131C31] border-[#2563EB] shadow-md'
                      : 'bg-white dark:bg-[#131C31] border-slate-200 dark:border-slate-800 hover:border-blue-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                      {plan.name}
                    </span>
                    {plan.discountPercent > 0 && (
                      <span className="rounded-lg bg-emerald-100 dark:bg-emerald-950/50 px-2 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        -{plan.discountPercent}%
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="font-display text-2xl font-extrabold tabular-nums text-[#2563EB] dark:text-blue-400">
                      {formatUzs(finalPrice)}
                    </p>
                    {plan.discountPercent > 0 && (
                      <p className="text-xs text-slate-400 line-through tabular-nums">
                        {formatUzs(plan.priceUzs)}
                      </p>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    {plan.durationDays} kun
                  </p>
                  {plan.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {plan.description}
                    </p>
                  )}
                  <div className="mt-auto pt-2 flex items-center gap-1.5 text-xs font-bold text-[#2563EB] dark:text-blue-400">
                    {selected ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Tanlangan
                      </>
                    ) : (
                      <span>Tanlash</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Checkout Box */}
          {selectedPlan && (
            <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 md:p-6 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-[#2563EB]" />
                    To'lovni rasmiylashtirish: {selectedPlan.name}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Yakuniy summa server tomonidan hisoblanadi va tasdiqlanadi.
                  </p>
                </div>
                <div className="text-left md:text-right">
                  <p className="text-xs text-slate-500">To'lanadigan summa</p>
                  <p className="font-display text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {formatUzs(displayedPrice)}
                  </p>
                </div>
              </div>

              {/* Promo Code */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Tag className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => {
                      setPromoInput(e.target.value.toUpperCase());
                      setPromoErr('');
                    }}
                    placeholder="Promokod (masalan: HISOB10)"
                    className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
                <button
                  type="button"
                  disabled={checkingPromo || !promoInput.trim()}
                  onClick={handleCheckPromo}
                  className="min-h-[44px] px-5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {checkingPromo ? 'Tekshirilmoqda...' : "Qo'llash"}
                </button>
              </div>
              {promoErr && <p className="text-xs text-rose-600">{promoErr}</p>}
              {appliedPromo && (
                <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  {appliedPromo.code} promokodi qo'llandi (umumiy chegirma -{appliedPromo.discountPercent}%)
                </p>
              )}

              {/* Payme & Click Buttons */}
              <div className="grid sm:grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  disabled={Boolean(creatingOrder) || !billing?.paymeAvailable}
                  onClick={() => handleStartPayment('payme')}
                  className="min-h-[52px] rounded-xl bg-[#00CCCC] hover:bg-[#00b3b3] text-slate-950 font-display font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer transition-colors"
                >
                  <CreditCard className="w-4 h-4" />
                  {creatingOrder === 'payme'
                    ? 'Yaratilmoqda...'
                    : `Payme orqali to'lash${billing?.paymentMode === 'test' ? ' (Test)' : ''}`}
                </button>
                <button
                  type="button"
                  disabled={Boolean(creatingOrder) || !billing?.clickAvailable}
                  onClick={() => handleStartPayment('click')}
                  className="min-h-[52px] rounded-xl bg-[#0066FF] hover:bg-[#0052cc] text-white font-display font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer transition-colors"
                >
                  <CreditCard className="w-4 h-4" />
                  {creatingOrder === 'click'
                    ? 'Yaratilmoqda...'
                    : `Click orqali to'lash${billing?.paymentMode === 'test' ? ' (Test)' : ''}`}
                </button>
              </div>
              {!user && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  To'lov qilish uchun avval tizimga kiring.
                </p>
              )}
            </div>
          )}

          {/* Feature Matrix */}
          <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Funksiyalar va kirish huquqlari
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {FEATURE_LIST.map((f) => {
                const mode = billing?.featureAccess?.[f.key] || 'free';
                const unlocked =
                  Boolean(access?.isAdmin) ||
                  Boolean(billing?.freePeriodEnabled) ||
                  mode === 'free' ||
                  Boolean(access?.hasActivePremium);
                return (
                  <div key={f.key} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{f.label}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{f.description}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                          mode === 'premium'
                            ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                            : 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {mode === 'premium' ? 'Premium' : 'Bepul'}
                      </span>
                      {unlocked ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <Lock className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* My Payments History */}
          {user && (
            <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Receipt className="w-5 h-5 text-[#2563EB]" />
                To'lovlarim tarixi
              </h2>
              {myPayments.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Hozircha to'lovlar mavjud emas.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-2 pr-3">Buyurtma</th>
                        <th className="py-2 pr-3">Tarif</th>
                        <th className="py-2 pr-3">Tizim</th>
                        <th className="py-2 pr-3">Summa</th>
                        <th className="py-2 pr-3">Holat</th>
                        <th className="py-2">Sana</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {myPayments.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2.5 pr-3 font-mono font-semibold">{p.orderId}</td>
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
                                    ? 'Bekor qilingan'
                                    : 'Rad etilgan'}
                            </span>
                          </td>
                          <td className="py-2.5 text-slate-500">
                            {new Date(p.createdAt).toLocaleDateString('uz-UZ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Test Payment Server Confirmation Modal */}
      {pendingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-6 h-6 text-[#2563EB] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                  Test to'lov tasdig'i ({pendingOrder.payment.provider.toUpperCase()})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Haqiqiy pul yechilmaydi. Server faqat to'lov tasdiqlangandan keyin Premiumni yoqadi.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Buyurtma raqami:</span>
                <span className="font-mono font-bold">{pendingOrder.payment.orderId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tarif:</span>
                <span className="font-bold">{pendingOrder.payment.planName}</span>
              </div>
              {pendingOrder.payment.promoCode && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Promokod:</span>
                  <span className="font-bold text-emerald-600">{pendingOrder.payment.promoCode}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                <span className="font-bold">Jami summa:</span>
                <span className="font-display text-lg font-extrabold text-[#2563EB]">
                  {formatUzs(pendingOrder.payment.finalAmountUzs)}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={confirming}
                onClick={() => handleConfirmTest('paid')}
                className="w-full min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                {confirming ? 'Server tekshirmoqda...' : "To'lovni tasdiqlash (Test)"}
              </button>
              <button
                type="button"
                disabled={confirming}
                onClick={() => handleConfirmTest('failed')}
                className="w-full min-h-[42px] rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center justify-center gap-2 hover:bg-rose-100 disabled:opacity-60 cursor-pointer"
              >
                <XCircle className="w-4 h-4" />
                Rad etilgan deb belgilash (Premium yoqilmaydi)
              </button>
              <button
                type="button"
                disabled={confirming}
                onClick={() => handleConfirmTest('cancelled')}
                className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
