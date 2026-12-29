import { ArrowLeft, FileText, Lock, ShieldCheck } from 'lucide-react';

interface LegalViewProps {
  mode: 'privacy' | 'terms';
  onSwitchMode: (next: 'privacy' | 'terms') => void;
  onBack: () => void;
}

export function LegalView({ mode, onSwitchMode, onBack }: LegalViewProps) {
  const isPrivacy = mode === 'privacy';

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-4 rounded-xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Orqaga
        </button>

        <div className="flex items-center gap-2 bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => onSwitchMode('privacy')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              isPrivacy
                ? 'bg-[#2563EB] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            Maxfiylik siyosati
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode('terms')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              !isPrivacy
                ? 'bg-[#2563EB] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Foydalanish shartlari
          </button>
        </div>
      </div>

      <article className="rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 md:p-8 space-y-6">
        <header className="space-y-2 border-b border-slate-100 dark:border-slate-800 pb-5">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[#2563EB] dark:text-blue-400">
            <ShieldCheck className="w-4 h-4" />
            HisobLab · Yangilangan: 2026-yil
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white">
            {isPrivacy ? 'Maxfiylik siyosati' : 'Foydalanish shartlari'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {isPrivacy
              ? "HisobLab platformasi o'quvchilar, o'qituvchilar va ota-onalar xavfsizligi hamda shaxsiy ma'lumotlar daxlsizligini birinchi o'ringa qo'yadi."
              : "HisobLab onlayn matematika platformasidan foydalanish orqali siz quyidagi oddiy va adolatli qoidalarga rozilik bildirasiz."}
          </p>
        </header>

        {isPrivacy ? (
          <div className="space-y-5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                1. Qanday ma'lumotlar saqlanadi?
              </h2>
              <p>
                Google orqali kirganingizda ism-familiya, elektron pochta (email), profil rasmi, tanlangan rol (o'quvchi yoki o'qituvchi), sinf va o'qish natijalari (ko'rilgan darslar, topshirilgan vazifalar, baholar, ballar va ketma-ket kunlar) saqlanadi.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                2. Email va telefon raqamlari maxfiyligi
              </h2>
              <p>
                Sizning email manzilingiz boshqa foydalanuvchilarga ko'rinmaydi — u faqat shaxsiy hisobingiz ichida saqlanadi. Platforma shaxsiy telefon raqamlarini yig'maydi va ochiq ko'rsatmaydi. Izoh, profil va chatlarda telefon raqami yoki manzil kabi shaxsiy ma'lumotlarni yozmaslik so'raladi.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                3. Chat va yuklangan fayllar himoyasi
              </h2>
              <p>
                O'quvchi va o'qituvchi o'rtasidagi chat xabarlarini faqat suhbat ishtirokchilari ko'ra oladi. Shikoyat yuborilgan taqdirda, bolalar xavfsizligini ta'minlash maqsadida faqat administrator ushbu suhbatni ko'rib chiqishi mumkin.
              </p>
              <p>
                Vazifa sifatida yuklangan rasm yoki PDF fayllarni (maksimum 5 MB) faqat topshirgan o'quvchi, tasdiqlangan o'qituvchi va administrator ko'rishi mumkin. Barcha yuklangan fayllar format va xavfsizlik tekshiruvidan o'tadi.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                4. Bolalar xavfsizligi va shikoyatlar
              </h2>
              <p>
                Har bir dars izohi, savol, javob va chatda "Shikoyat qilish" tugmasi mavjud. Administrator nojo'ya kontentni o'chirish va qoidani buzgan hisobni bloklash huquqiga ega.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                5. Sun'iy intellekt (AI) yordamchi
              </h2>
              <p>
                AI yordamchiga yuborilgan matematik savol va rasm faqat javob tayyorlash uchun server orqali qayta ishlanadi. AI kalitlari brauzerda ko'rinmaydi. AI javoblari xato bo'lishi mumkin — har doim "Javobni o'qituvchi bilan tekshiring".
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                6. Ma'lumotlarni o'chirish so'rovi
              </h2>
              <p>
                Hisobingiz va unga bog'liq shaxsiy ma'lumotlarni o'chirishni istasangiz, platforma administratori bilan ilova ichidagi shikoyat/murojaat mexanizmi yoki rasmiy qo'llab-quvvatlash pochtasi orqali bog'lanishingiz mumkin.
              </p>
            </section>
          </div>
        ) : (
          <div className="space-y-5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                1. Hisob va rollar
              </h2>
              <p>
                O'quvchilar ro'yxatdan o'tgandan so'ng darhol darslar, vazifalar va o'yinlardan foydalanishadi. O'qituvchi sifatida ro'yxatdan o'tgan hisoblar administrator tasdiqlaganidan keyin dars va vazifa joylash huquqiga ega bo'ladi.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                2. Halol o'yin va reyting qoidalari
              </h2>
              <p>
                Ballar, o'yin natijalari va 1 ga 1 bellashuv g'oliblari server tomonida tekshiriladi. Ballarni sun'iy oshirish, avtomatlashtirilgan dasturlardan foydalanish yoki test/bellashuv paytida AI yordamchidan foydalanishga urinish qat'iyan man etiladi.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                3. Kontent va xulq-atvor
              </h2>
              <p>
                Izoh, savol-javob va chatlarda hurmatli muloqot saqlanishi shart. Haqorat, reklama, begona havolalar, telefon raqamlarini tarqatish yoki ruxsat etilmagan fayllarni (faqat JPG, PNG, WebP, PDF, 5 MB gacha) yuklash hisobning bloklanishiga olib keladi.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                4. AI yordamchi bo'yicha eslatma
              </h2>
              <p>
                AI yordamchi faqat matematika va o'qishga oid savollarga moslashgan bo'lib, kunlik so'rov limitiga ega. Test va reytingli 1 ga 1 bellashuv paytida AI yordamchi avtomatik o'chiriladi. AI bergan yechimni o'qituvchi bilan tekshiring.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                5. Premium obuna va to'lovlar
              </h2>
              <p>
                Tekin davr yoqilgan paytda barcha funksiyalar bepul ishlaydi. Premium obuna faqat to'lov server tomonidan tasdiqlangandan keyin faollashadi. Hozirgi bosqichda Payme va Click integratsiyasi test rejimida ishlaydi — haqiqiy pul yechilmaydi. Obuna muddati tugagach, hisob avtomatik bepul tarifga o'tadi.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                6. Shartlarga o'zgartirish kiritish
              </h2>
              <p>
                Platforma xavfsizligi va sifatini yaxshilash maqsadida ushbu shartlar yangilanib borilishi mumkin. Yangilanishlar shu sahifada e'lon qilinadi.
              </p>
            </section>
          </div>
        )}
      </article>
    </div>
  );
}
