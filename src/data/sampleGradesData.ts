import { Assignment, Lesson, MathTopic } from '../types';

export interface SampleTestQuestion {
  id: string;
  prompt: string;
  latex?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface SampleGradeTest {
  id: string;
  grade: number;
  title: string;
  topic: MathTopic;
  isSample: true;
  questions: SampleTestQuestion[];
}

export function getSampleDueDateIso(daysAhead = 7): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

const SAMPLE_COVER = {
  algebra: '/src/assets/images/lesson_algebra_1798554545754.jpg',
  geometry: '/src/assets/images/lesson_geometry_1798554545594.jpg',
  logic: '/src/assets/images/lesson_logic_1798554546511.jpg',
};

const DUE_7_DAYS = getSampleDueDateIso(7);

export const SAMPLE_LESSONS: Lesson[] = [
  {
    id: 'sample_lesson_g1',
    isSample: true,
    title: "Namuna: 20 ichida qo'shish va ayirish",
    grade: 1,
    topic: 'Mantiq',
    durationMinutes: 10,
    summary: "1-sinf uchun barmoqda emas, o'nlikka to'ldirib tez qo'shish va ayirishni o'rganamiz.",
    content: `Namuna dars — 1-sinf

Sonlarni 10 gacha to'ldirib qo'shish juda oson: avval birinchi sonni 10 ga yetkazamiz, keyin qolgan qismini qo'shamiz. Ayirishda ham avval 10 gacha tushib olamiz.

1-yechilgan misol: 8 + 5 ni hisoblang.
• 8 ni 10 ga yetkazish uchun 2 kerak: 8 + 2 = 10.
• 5 dan 2 olsak, 3 qoladi: 5 - 2 = 3.
• 10 + 3 = 13.
Javob: 13.

2-yechilgan misol: 15 - 7 ni hisoblang.
• 15 dan avval 5 ni ayiramiz: 15 - 5 = 10.
• 7 dan 5 ayirdik, yana 2 ayirish kerak: 7 - 5 = 2.
• 10 - 2 = 8.
Javob: 8.`,
    latexFormula: '8 + 5 = (8 + 2) + 3 = 13, \\quad 15 - 7 = (15 - 5) - 2 = 8',
    videoUrl: '',
    coverImage: SAMPLE_COVER.logic,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
    liveAt: '',
    liveLink: '',
    pointsReward: 20,
  },
  {
    id: 'sample_lesson_g2',
    isSample: true,
    title: "Namuna: 100 ichida qo'shish va ko'paytirishga kirish",
    grade: 2,
    topic: 'Algebra',
    durationMinutes: 12,
    summary: "Ikki xonali sonlarni o'nlik va birliklarga ajratib qo'shish hamda bir xil qo'shiluvchilarni ko'paytirish.",
    content: `Namuna dars — 2-sinf

Ikki xonali sonlarni qo'shganda o'nliklarni o'nliklarga, birliklarni birliklarga qo'shamiz. Agar bir xil son bir necha marta qo'shilsa, uni ko'paytirish bilan qisqa yozamiz.

1-yechilgan misol: 34 + 28 ni hisoblang.
• O'nliklar: 30 + 20 = 50.
• Birliklar: 4 + 8 = 12.
• Jami: 50 + 12 = 62.
Javob: 62.

2-yechilgan misol: 4 + 4 + 4 + 4 + 4 yig'indisini ko'paytirish ko'rinishida yozing va hisoblang.
• 4 soni 5 marta takrorlangan: 4 · 5.
• 4 + 4 = 8, 8 + 4 = 12, 12 + 4 = 16, 16 + 4 = 20.
Javob: 4 · 5 = 20.`,
    latexFormula: '34 + 28 = (30 + 20) + (4 + 8) = 62, \\quad 4 \\cdot 5 = 20',
    videoUrl: '',
    coverImage: SAMPLE_COVER.algebra,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
    liveAt: '',
    liveLink: '',
    pointsReward: 25,
  },
  {
    id: 'sample_lesson_g3',
    isSample: true,
    title: "Namuna: Ko'paytirish, bo'lish va perimetr",
    grade: 3,
    topic: 'Geometriya',
    durationMinutes: 12,
    summary: "Amallar tartibi, qoldiqsiz bo'lish va to'g'ri to'rtburchak perimetrini topish qoidasi.",
    content: `Namuna dars — 3-sinf

Ifodada avval qavs ichi, keyin ko'paytirish va bo'lish, oxirida qo'shish va ayirish bajariladi. To'g'ri to'rtburchakning perimetri — barcha to'rt tomon uzunliklarining yig'indisidir.

1-yechilgan misol: 24 + 6 · 7 ni hisoblang.
• Avval ko'paytirish: 6 · 7 = 42.
• Keyin qo'shish: 24 + 42 = 66.
Javob: 66.

2-yechilgan misol: Bo'yi 9 sm, eni 5 sm bo'lgan to'g'ri to'rtburchakning perimetrini toping.
• Formula: P = 2 · (a + b).
• P = 2 · (9 + 5) = 2 · 14 = 28 sm.
Javob: 28 sm.`,
    latexFormula: 'P = 2(a + b) = 2(9 + 5) = 28\\text{ sm}',
    videoUrl: '',
    coverImage: SAMPLE_COVER.geometry,
    teacherId: 'teacher_nilufar',
    teacherName: 'Nilufar Rahimova',
    liveAt: '',
    liveLink: '',
    pointsReward: 25,
  },
  {
    id: 'sample_lesson_g4',
    isSample: true,
    title: 'Namuna: Yuza va harakat masalalari',
    grade: 4,
    topic: 'Geometriya',
    durationMinutes: 14,
    summary: "To'g'ri to'rtburchak yuzasi (S = a · b) hamda tezlik, vaqt va masofa orasidagi bog'liqlik.",
    content: `Namuna dars — 4-sinf

To'g'ri to'rtburchak yuzasi uzunlik va kenglik ko'paytmasiga teng. Harakat masalalarida masofa = tezlik × vaqt formulasidan foydalanamiz.

1-yechilgan misol: Uzunligi 12 m, eni 7 m bo'lgan xonaning yuzasi va perimetrini toping.
• Yuza: S = 12 · 7 = 84 m².
• Perimetr: P = 2 · (12 + 7) = 2 · 19 = 38 m.
Javob: S = 84 m², P = 38 m.

2-yechilgan misol: Avtomobil 65 km/soat tezlik bilan 4 soat yurdi. U necha km yo'l bosdi?
• Masofa: s = v · t = 65 · 4.
• 60 · 4 = 240 va 5 · 4 = 20, jami 240 + 20 = 260 km.
Javob: 260 km.`,
    latexFormula: 'S = a \\cdot b, \\quad s = v \\cdot t',
    videoUrl: '',
    coverImage: SAMPLE_COVER.geometry,
    teacherId: 'teacher_nilufar',
    teacherName: 'Nilufar Rahimova',
    liveAt: '',
    liveLink: '',
    pointsReward: 30,
  },
  {
    id: 'sample_lesson_g5',
    isSample: true,
    title: "Namuna: Oddiy kasrlarni qo'shish va ayirish",
    grade: 5,
    topic: 'Algebra',
    durationMinutes: 15,
    summary: "Maxraji bir xil va har xil bo'lgan oddiy kasrlarni umumiy maxrajga keltirib hisoblash.",
    content: `Namuna dars — 5-sinf

Oddiy kasrlarni qo'shish yoki ayirish uchun avval ularning maxrajlarini bir xil (umumiy maxraj) qilamiz, so'ngra faqat suratlarni qo'shamiz yoki ayiramiz.

1-yechilgan misol: 2/3 + 1/6 ni hisoblang.
• 3 va 6 ning umumiy maxraji 6 ga teng.
• 2/3 = 4/6.
• 4/6 + 1/6 = 5/6.
Javob: 5/6.

2-yechilgan misol: 3/4 - 1/2 ni hisoblang.
• 4 va 2 ning umumiy maxraji 4 ga teng.
• 1/2 = 2/4.
• 3/4 - 2/4 = 1/4.
Javob: 1/4.`,
    latexFormula: '\\frac{2}{3} + \\frac{1}{6} = \\frac{4}{6} + \\frac{1}{6} = \\frac{5}{6}',
    videoUrl: '',
    coverImage: SAMPLE_COVER.algebra,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
    liveAt: '',
    liveLink: '',
    pointsReward: 35,
  },
  {
    id: 'sample_lesson_g6',
    isSample: true,
    title: 'Namuna: Foizlar va proporsiya',
    grade: 6,
    topic: 'Algebra',
    durationMinutes: 15,
    summary: "Sonning foizini topish, chegirma hisoblash va proporsiyadan noma'lum hadni aniqlash.",
    content: `Namuna dars — 6-sinf

1% bu sonning yuzdan bir qismi (0,01). Proporsiyada chetki hadlar ko'paytmasi o'rta hadlar ko'paytmasiga teng: a : b = c : d bo'lsa, a · d = b · c.

1-yechilgan misol: 240 sonining 25% ini toping.
• 25% = 25/100 = 1/4.
• 240 · 1/4 = 240 : 4 = 60.
Javob: 60.

2-yechilgan misol: x : 6 = 5 : 3 proporsiyadan x ni toping.
• 3 · x = 6 · 5 = 30.
• x = 30 : 3 = 10.
Javob: x = 10.`,
    latexFormula: '\\frac{x}{6} = \\frac{5}{3} \\implies 3x = 30 \\implies x = 10',
    videoUrl: '',
    coverImage: SAMPLE_COVER.algebra,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
    liveAt: '',
    liveLink: '',
    pointsReward: 40,
  },
  {
    id: 'sample_lesson_g7',
    isSample: true,
    title: 'Namuna: Chiziqli tenglamalar va qisqa ko‘paytirish',
    grade: 7,
    topic: 'Algebra',
    durationMinutes: 16,
    summary: "Bir noma'lumli chiziqli tenglamalarni yechish va (a ± b)² hamda a² - b² formulalarini qo'llash.",
    content: `Namuna dars — 7-sinf

Chiziqli tenglamada noma'lumli hadlarni bir tomonga, sonlarni ikkinchi tomonga ishorasini o'zgartirib o'tkazamiz. Qisqa ko'paytirish formulalari hisobni tezlashtiradi.

1-yechilgan misol: 5x - 7 = 2x + 11 tenglamani yeching.
• 5x - 2x = 11 + 7.
• 3x = 18.
• x = 18 : 3 = 6.
Tekshirish: 5·6 - 7 = 23 va 2·6 + 11 = 23. Javob: x = 6.

2-yechilgan misol: 103² - 97² ni qisqa ko'paytirish formulasi bilan hisoblang.
• a² - b² = (a - b)(a + b).
• (103 - 97)(103 + 97) = 6 · 200 = 1200.
Javob: 1200.`,
    latexFormula: 'a^2 - b^2 = (a - b)(a + b), \\quad (a + b)^2 = a^2 + 2ab + b^2',
    videoUrl: '',
    coverImage: SAMPLE_COVER.algebra,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
    liveAt: '',
    liveLink: '',
    pointsReward: 45,
  },
  {
    id: 'sample_lesson_g8',
    isSample: true,
    title: 'Namuna: Kvadrat tenglamalar va Viyet teoremasi',
    grade: 8,
    topic: 'Algebra',
    durationMinutes: 18,
    summary: "Diskriminant va Viyet teoremasi orqali kvadrat tenglamaning ildizlarini tez va aniq topish.",
    content: `Namuna dars — 8-sinf

ax² + bx + c = 0 (a ≠ 0) ko'rinishidagi tenglama kvadrat tenglama deyiladi. Keltirilgan x² + px + q = 0 tenglama uchun Viyet teoremasi: x₁ + x₂ = -p va x₁ · x₂ = q.

1-yechilgan misol: x² - 7x + 10 = 0 tenglamani yeching.
• Viyet bo'yicha: x₁ + x₂ = 7 va x₁ · x₂ = 10.
• 2 + 5 = 7 va 2 · 5 = 10.
Tekshirish: 2² - 14 + 10 = 0, 5² - 35 + 10 = 0. Javob: x₁ = 2, x₂ = 5.

2-yechilgan misol: 2x² - 5x - 3 = 0 tenglamani diskriminant bilan yeching.
• D = (-5)² - 4 · 2 · (-3) = 25 + 24 = 49, √D = 7.
• x₁ = (5 + 7)/4 = 3, x₂ = (5 - 7)/4 = -0,5.
Javob: x₁ = 3, x₂ = -0,5.`,
    latexFormula: 'D = b^2 - 4ac, \\quad x_{1,2} = \\frac{-b \\pm \\sqrt{D}}{2a}',
    videoUrl: '',
    coverImage: SAMPLE_COVER.algebra,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
    liveAt: '',
    liveLink: '',
    pointsReward: 50,
  },
  {
    id: 'sample_lesson_g9',
    isSample: true,
    title: 'Namuna: Arifmetik progressiya',
    grade: 9,
    topic: 'Algebra',
    durationMinutes: 18,
    summary: "Arifmetik progressiyaning n-hadini va dastlabki n ta hadi yig'indisini topish formulalari.",
    content: `Namuna dars — 9-sinf

Har bir keyingi hadi oldingisiga o'zgarmas d sonini qo'shish bilan hosil bo'ladigan ketma-ketlik arifmetik progressiya deyiladi. d — progressiyaning ayirmasi.

1-yechilgan misol: a₁ = 4, d = 3 bo'lsa, a₁₀ ni toping.
• aₙ = a₁ + (n - 1)d.
• a₁₀ = 4 + (10 - 1) · 3 = 4 + 27 = 31.
Javob: 31.

2-yechilgan misol: 2, 5, 8, ..., 29 (10 ta had) yig'indisini toping.
• Sₙ = (a₁ + aₙ) / 2 · n.
• S₁₀ = (2 + 29) / 2 · 10 = 31 · 5 = 155.
Javob: 155.`,
    latexFormula: 'a_n = a_1 + (n-1)d, \\quad S_n = \\frac{a_1 + a_n}{2} \\cdot n',
    videoUrl: '',
    coverImage: SAMPLE_COVER.algebra,
    teacherId: 'teacher_nilufar',
    teacherName: 'Nilufar Rahimova',
    liveAt: '',
    liveLink: '',
    pointsReward: 55,
  },
  {
    id: 'sample_lesson_g10',
    isSample: true,
    title: 'Namuna: Asosiy trigonometrik ayniyat',
    grade: 10,
    topic: 'Trigonometriya',
    durationMinutes: 20,
    summary: "sin²α + cos²α = 1 ayniyati va 30°, 45°, 60° burchaklar qiymatlaridan foydalanish.",
    content: `Namuna dars — 10-sinf

Birlik aylanada har bir burchak uchun sin²α + cos²α = 1 tenglik bajariladi. Bu formula orqali sinus ma'lum bo'lganda kosinusni (va aksincha) topish mumkin.

1-yechilgan misol: 0° < α < 90° va sin α = 3/5 bo'lsa, cos α ni toping.
• cos²α = 1 - sin²α = 1 - 9/25 = 16/25.
• I chorakda cos α > 0, demak cos α = 4/5 = 0,8.
Javob: 4/5.

2-yechilgan misol: 2sin 30° + 4cos 60° - tg 45° qiymatini toping.
• sin 30° = 1/2, cos 60° = 1/2, tg 45° = 1.
• 2 · (1/2) + 4 · (1/2) - 1 = 1 + 2 - 1 = 2.
Javob: 2.`,
    latexFormula: '\\sin^2\\alpha + \\cos^2\\alpha = 1, \\quad \\tan\\alpha = \\frac{\\sin\\alpha}{\\cos\\alpha}',
    videoUrl: '',
    coverImage: SAMPLE_COVER.geometry,
    teacherId: 'teacher_nilufar',
    teacherName: 'Nilufar Rahimova',
    liveAt: '',
    liveLink: '',
    pointsReward: 60,
  },
  {
    id: 'sample_lesson_g11',
    isSample: true,
    title: 'Namuna: Hosila va logarifmlar asoslari',
    grade: 11,
    topic: 'Algebra',
    durationMinutes: 20,
    summary: "Darajali funksiyaning hosilasi va asosiy logarifm xossalarini misollarda qo'llash.",
    content: `Namuna dars — 11-sinf

Darajali funksiyaning hosilasi (xⁿ)' = n · xⁿ⁻¹. Logarifm esa daraja ko'rsatkichini topadi: logₐ(b) = c bu aᶜ = b degani (a > 0, a ≠ 1, b > 0).

1-yechilgan misol: f(x) = x³ - 4x² + 5x funksiyaning x = 2 nuqtadagi hosilasini toping.
• f'(x) = 3x² - 8x + 5.
• f'(2) = 3 · 4 - 8 · 2 + 5 = 12 - 16 + 5 = 1.
Javob: 1.

2-yechilgan misol: log₂(8) + log₃(27) - log₅(25) ni hisoblang.
• 2³ = 8 → log₂(8) = 3.
• 3³ = 27 → log₃(27) = 3.
• 5² = 25 → log₅(25) = 2.
• 3 + 3 - 2 = 4.
Javob: 4.`,
    latexFormula: "(x^n)' = n x^{n-1}, \\quad \\log_a b = c \\iff a^c = b",
    videoUrl: '',
    coverImage: SAMPLE_COVER.algebra,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
    liveAt: '',
    liveLink: '',
    pointsReward: 65,
  },
];

export const SAMPLE_ASSIGNMENTS: Assignment[] = [
  {
    id: 'sample_assign_g1',
    isSample: true,
    title: "Namuna vazifa (1-sinf): 20 ichida qo'shish va ayirish",
    description: "Quyidagi misollarni yechib, javoblarini yozing: 1) 7 + 6; 2) 9 + 4; 3) 14 - 6; 4) 17 - 9. Daftar rasmini yuklashingiz ham mumkin.",
    latexFormula: '7 + 6 = ?, \\quad 9 + 4 = ?, \\quad 14 - 6 = ?, \\quad 17 - 9 = ?',
    grade: 1,
    topic: 'Mantiq',
    dueDate: DUE_7_DAYS,
    maxPoints: 40,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
  },
  {
    id: 'sample_assign_g2',
    isSample: true,
    title: "Namuna vazifa (2-sinf): Ikki xonali sonlar va ko'paytirish",
    description: "Hisoblang va yechimini yozing: 1) 46 + 27; 2) 83 - 38; 3) 3 · 6; 4) Savatda 4 qator olma bor, har qatorda 5 ta. Jami nechta olma bor?",
    latexFormula: '46 + 27, \\quad 83 - 38, \\quad 3 \\cdot 6, \\quad 4 \\cdot 5',
    grade: 2,
    topic: 'Algebra',
    dueDate: DUE_7_DAYS,
    maxPoints: 50,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
  },
  {
    id: 'sample_assign_g3',
    isSample: true,
    title: 'Namuna vazifa (3-sinf): Amallar tartibi va perimetr',
    description: "1) 18 + 5 · 6 ni hisoblang. 2) 56 : 8 + 19 ni toping. 3) Tomonlari 7 sm va 4 sm bo'lgan to'g'ri to'rtburchakning perimetrini toping.",
    latexFormula: '18 + 5 \\cdot 6, \\quad 56 : 8 + 19, \\quad P = 2(7 + 4)',
    grade: 3,
    topic: 'Geometriya',
    dueDate: DUE_7_DAYS,
    maxPoints: 50,
    teacherId: 'teacher_nilufar',
    teacherName: 'Nilufar Rahimova',
  },
  {
    id: 'sample_assign_g4',
    isSample: true,
    title: 'Namuna vazifa (4-sinf): Yuza va tezlik masalalari',
    description: "1) Uzunligi 15 sm, eni 6 sm bo'lgan to'g'ri to'rtburchak yuzasini toping. 2) Velosipedchi 14 km/soat tezlik bilan 3 soat yurdi. Qancha masofa bosdi? 3) Poyezd 240 km yo'lni 4 soatda o'tdi. Uning tezligini toping.",
    latexFormula: 'S = 15 \\cdot 6, \\quad s = 14 \\cdot 3, \\quad v = \\frac{240}{4}',
    grade: 4,
    topic: 'Geometriya',
    dueDate: DUE_7_DAYS,
    maxPoints: 60,
    teacherId: 'teacher_nilufar',
    teacherName: 'Nilufar Rahimova',
  },
  {
    id: 'sample_assign_g5',
    isSample: true,
    title: 'Namuna vazifa (5-sinf): Oddiy kasrlar bilan amallar',
    description: "Hisoblang va imkon bo'lsa qisqartiring: 1) 1/2 + 1/4; 2) 5/6 - 1/3; 3) 2/5 + 3/10; 4) 0,4 + 1,75.",
    latexFormula: '\\frac{1}{2} + \\frac{1}{4}, \\quad \\frac{5}{6} - \\frac{1}{3}, \\quad \\frac{2}{5} + \\frac{3}{10}',
    grade: 5,
    topic: 'Algebra',
    dueDate: DUE_7_DAYS,
    maxPoints: 60,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
  },
  {
    id: 'sample_assign_g6',
    isSample: true,
    title: 'Namuna vazifa (6-sinf): Foizlar va proporsiya',
    description: "1) 300 sonining 15% ini toping. 2) Narxi 80 000 so'm bo'lgan kitobga 20% chegirma berildi. Yangi narx qancha? 3) x : 8 = 9 : 4 proporsiyadan x ni toping.",
    latexFormula: '300 \\cdot 0.15, \\quad \\frac{x}{8} = \\frac{9}{4}',
    grade: 6,
    topic: 'Algebra',
    dueDate: DUE_7_DAYS,
    maxPoints: 70,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
  },
  {
    id: 'sample_assign_g7',
    isSample: true,
    title: "Namuna vazifa (7-sinf): Chiziqli tenglama va formulalar",
    description: "1) 4x + 5 = 2x + 19 tenglamani yeching. 2) (x + 3)² ni yoyib yozing. 3) 52² - 48² ifodaning qiymatini qulay usulda hisoblang.",
    latexFormula: '4x + 5 = 2x + 19, \\quad 52^2 - 48^2',
    grade: 7,
    topic: 'Algebra',
    dueDate: DUE_7_DAYS,
    maxPoints: 70,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
  },
  {
    id: 'sample_assign_g8',
    isSample: true,
    title: 'Namuna vazifa (8-sinf): Kvadrat tenglamalar',
    description: "1) x² - 9x + 14 = 0 tenglamani Viyet teoremasi bilan yeching. 2) 3x² - 5x - 2 = 0 tenglamani diskriminant bilan yeching.",
    latexFormula: 'x^2 - 9x + 14 = 0, \\quad 3x^2 - 5x - 2 = 0',
    grade: 8,
    topic: 'Algebra',
    dueDate: DUE_7_DAYS,
    maxPoints: 80,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
  },
  {
    id: 'sample_assign_g9',
    isSample: true,
    title: 'Namuna vazifa (9-sinf): Arifmetik progressiya',
    description: "1) a₁ = 3, d = 4 bo'lgan arifmetik progressiyaning 12-hadini toping. 2) Dastlabki 12 ta had yig'indisini hisoblang.",
    latexFormula: 'a_{12} = a_1 + 11d, \\quad S_{12} = \\frac{a_1 + a_{12}}{2} \\cdot 12',
    grade: 9,
    topic: 'Algebra',
    dueDate: DUE_7_DAYS,
    maxPoints: 80,
    teacherId: 'teacher_nilufar',
    teacherName: 'Nilufar Rahimova',
  },
  {
    id: 'sample_assign_g10',
    isSample: true,
    title: 'Namuna vazifa (10-sinf): Trigonometrik ifodalar',
    description: "1) 0° < α < 90° va cos α = 12/13 bo'lsa, sin α ni toping. 2) 4sin 30° + 2cos 60° + 3tg 45° qiymatini hisoblang.",
    latexFormula: '\\sin\\alpha = \\sqrt{1 - \\cos^2\\alpha}, \\quad 4\\sin 30^\\circ + 2\\cos 60^\\circ + 3\\tan 45^\\circ',
    grade: 10,
    topic: 'Trigonometriya',
    dueDate: DUE_7_DAYS,
    maxPoints: 90,
    teacherId: 'teacher_nilufar',
    teacherName: 'Nilufar Rahimova',
  },
  {
    id: 'sample_assign_g11',
    isSample: true,
    title: 'Namuna vazifa (11-sinf): Hosila va logarifmlar',
    description: "1) f(x) = 2x³ - 3x² + 4x funksiyaning f'(1) va f'(2) qiymatlarini toping. 2) log₂(16) + log₃(9) - log₁₀(100) ni hisoblang.",
    latexFormula: "f(x) = 2x^3 - 3x^2 + 4x, \\quad \\log_2 16 + \\log_3 9 - \\log_{10} 100",
    grade: 11,
    topic: 'Algebra',
    dueDate: DUE_7_DAYS,
    maxPoints: 100,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
  },
];

export const SAMPLE_TESTS: SampleGradeTest[] = [
  {
    id: 'sample_test_g1',
    grade: 1,
    title: "Namuna test: 1-sinf (5 savol)",
    topic: 'Mantiq',
    isSample: true,
    questions: [
      { id: 't1_q1', prompt: '7 + 5 = ?', options: ['11', '12', '13', '14'], correctIndex: 1, explanation: '7 + 3 = 10, 10 + 2 = 12.' },
      { id: 't1_q2', prompt: '14 - 6 = ?', options: ['6', '7', '8', '9'], correctIndex: 2, explanation: '14 - 4 = 10, 10 - 2 = 8.' },
      { id: 't1_q3', prompt: '9 + 8 = ?', options: ['15', '16', '17', '18'], correctIndex: 2, explanation: '9 + 1 = 10, 10 + 7 = 17.' },
      { id: 't1_q4', prompt: "Anvarda 12 ta konfet bor edi. 5 tasini do'stiga berdi. Nechtasi qoldi?", options: ['6', '7', '8', '9'], correctIndex: 1, explanation: '12 - 5 = 7 ta konfet qoldi.' },
      { id: 't1_q5', prompt: 'Qaysi son 15 dan 3 ta katta?', options: ['12', '17', '18', '19'], correctIndex: 2, explanation: '15 + 3 = 18.' },
    ],
  },
  {
    id: 'sample_test_g2',
    grade: 2,
    title: 'Namuna test: 2-sinf (5 savol)',
    topic: 'Algebra',
    isSample: true,
    questions: [
      { id: 't2_q1', prompt: '26 + 17 = ?', options: ['41', '42', '43', '44'], correctIndex: 2, explanation: '20 + 10 = 30, 6 + 7 = 13, 30 + 13 = 43.' },
      { id: 't2_q2', prompt: '54 - 28 = ?', options: ['24', '25', '26', '28'], correctIndex: 2, explanation: '54 - 20 = 34, 34 - 8 = 26.' },
      { id: 't2_q3', prompt: '4 · 7 = ?', options: ['24', '26', '28', '32'], correctIndex: 2, explanation: '7 + 7 + 7 + 7 = 28.' },
      { id: 't2_q4', prompt: '5 · 9 = ?', options: ['40', '45', '50', '54'], correctIndex: 1, explanation: '5 · 9 = 45.' },
      { id: 't2_q5', prompt: '3 ta qutida 6 tadan qalam bor. Jami nechta qalam bor?', options: ['15', '18', '21', '24'], correctIndex: 1, explanation: '3 · 6 = 18 ta qalam.' },
    ],
  },
  {
    id: 'sample_test_g3',
    grade: 3,
    title: 'Namuna test: 3-sinf (5 savol)',
    topic: 'Geometriya',
    isSample: true,
    questions: [
      { id: 't3_q1', prompt: '8 · 7 = ?', options: ['54', '56', '58', '64'], correctIndex: 1, explanation: '8 · 7 = 56.' },
      { id: 't3_q2', prompt: '72 : 9 = ?', options: ['6', '7', '8', '9'], correctIndex: 2, explanation: '9 · 8 = 72, demak 72 : 9 = 8.' },
      { id: 't3_q3', prompt: '15 + 4 · 6 = ?', options: ['39', '40', '94', '114'], correctIndex: 0, explanation: 'Avval 4 · 6 = 24, keyin 15 + 24 = 39.' },
      { id: 't3_q4', prompt: "Tomoni 7 sm bo'lgan kvadratning perimetri qancha?", options: ['14 sm', '21 sm', '28 sm', '49 sm'], correctIndex: 2, explanation: 'Kvadrat perimetri P = 4 · 7 = 28 sm.' },
      { id: 't3_q5', prompt: "Bo'yi 8 sm, eni 3 sm to'g'ri to'rtburchakning perimetri?", options: ['11 sm', '20 sm', '22 sm', '24 sm'], correctIndex: 2, explanation: 'P = 2 · (8 + 3) = 2 · 11 = 22 sm.' },
    ],
  },
  {
    id: 'sample_test_g4',
    grade: 4,
    title: 'Namuna test: 4-sinf (5 savol)',
    topic: 'Geometriya',
    isSample: true,
    questions: [
      { id: 't4_q1', prompt: "Uzunligi 11 sm, eni 5 sm to'g'ri to'rtburchak yuzasi qancha?", options: ['32 sm²', '44 sm²', '55 sm²', '66 sm²'], correctIndex: 2, explanation: 'S = 11 · 5 = 55 sm².' },
      { id: 't4_q2', prompt: "Avtomobil 70 km/soat tezlik bilan 3 soat yurdi. Qancha yo'l bosdi?", options: ['140 km', '200 km', '210 km', '240 km'], correctIndex: 2, explanation: 's = 70 · 3 = 210 km.' },
      { id: 't4_q3', prompt: '360 : 9 = ?', options: ['30', '40', '45', '50'], correctIndex: 1, explanation: '36 : 9 = 4, demak 360 : 9 = 40.' },
      { id: 't4_q4', prompt: '125 · 4 = ?', options: ['400', '450', '500', '520'], correctIndex: 2, explanation: '125 · 2 = 250, 250 · 2 = 500.' },
      { id: 't4_q5', prompt: "3 soat necha daqiqaga teng?", options: ['120', '150', '180', '210'], correctIndex: 2, explanation: '1 soat = 60 daqiqa, 3 · 60 = 180 daqiqa.' },
    ],
  },
  {
    id: 'sample_test_g5',
    grade: 5,
    title: 'Namuna test: 5-sinf (5 savol)',
    topic: 'Algebra',
    isSample: true,
    questions: [
      { id: 't5_q1', prompt: 'Hisoblang:', latex: '\\frac{1}{4} + \\frac{2}{4}', options: ['3/8', '1/2', '3/4', '1'], correctIndex: 2, explanation: 'Maxrajlar bir xil: (1 + 2)/4 = 3/4.' },
      { id: 't5_q2', prompt: 'Hisoblang:', latex: '\\frac{2}{3} + \\frac{1}{6}', options: ['3/9', '1/2', '5/6', '1'], correctIndex: 2, explanation: '2/3 = 4/6, demak 4/6 + 1/6 = 5/6.' },
      { id: 't5_q3', prompt: '2,5 + 1,75 = ?', options: ['3,25', '4,15', '4,25', '4,35'], correctIndex: 2, explanation: '2,50 + 1,75 = 4,25.' },
      { id: 't5_q4', prompt: '60 sonining 3/5 qismini toping.', options: ['24', '30', '36', '40'], correctIndex: 2, explanation: '(60 : 5) · 3 = 12 · 3 = 36.' },
      { id: 't5_q5', prompt: "Hisoblang:", latex: '\\frac{5}{6} - \\frac{1}{2}', options: ['1/6', '1/3', '1/2', '2/3'], correctIndex: 1, explanation: '1/2 = 3/6, demak 5/6 - 3/6 = 2/6 = 1/3.' },
    ],
  },
  {
    id: 'sample_test_g6',
    grade: 6,
    title: 'Namuna test: 6-sinf (5 savol)',
    topic: 'Algebra',
    isSample: true,
    questions: [
      { id: 't6_q1', prompt: '200 sonining 15% ini toping.', options: ['25', '30', '35', '40'], correctIndex: 1, explanation: '200 · 15 / 100 = 2 · 15 = 30.' },
      { id: 't6_q2', prompt: 'x : 6 = 4 : 3 proporsiyadan x ni toping.', options: ['6', '7', '8', '9'], correctIndex: 2, explanation: '3x = 24 → x = 8.' },
      { id: 't6_q3', prompt: '-8 + 13 = ?', options: ['-21', '-5', '5', '21'], correctIndex: 2, explanation: '13 - 8 = 5.' },
      { id: 't6_q4', prompt: '(-4) · (-6) = ?', options: ['-24', '-10', '10', '24'], correctIndex: 3, explanation: 'Ikki manfiy son ko‘paytmasi musbat: 24.' },
      { id: 't6_q5', prompt: '50 000 so‘mga 10% chegirma berilsa, yangi narx qancha?', options: ['40 000', '45 000', '48 000', '49 000'], correctIndex: 1, explanation: '10% = 5 000 so‘m. 50 000 - 5 000 = 45 000 so‘m.' },
    ],
  },
  {
    id: 'sample_test_g7',
    grade: 7,
    title: 'Namuna test: 7-sinf (5 savol)',
    topic: 'Algebra',
    isSample: true,
    questions: [
      { id: 't7_q1', prompt: 'Tenglamani yeching:', latex: '3x - 5 = 16', options: ['5', '6', '7', '8'], correctIndex: 2, explanation: '3x = 21 → x = 7.' },
      { id: 't7_q2', prompt: 'Hisoblang:', latex: '25^2 - 15^2', options: ['200', '300', '400', '500'], correctIndex: 2, explanation: '(25 - 15)(25 + 15) = 10 · 40 = 400.' },
      { id: 't7_q3', prompt: 'Tenglamani yeching:', latex: '5x - 2 = 3x + 10', options: ['4', '5', '6', '7'], correctIndex: 2, explanation: '2x = 12 → x = 6.' },
      { id: 't7_q4', prompt: '2³ · 2² ning qiymatini toping.', options: ['16', '24', '32', '64'], correctIndex: 2, explanation: '2³⁺² = 2⁵ = 32.' },
      { id: 't7_q5', prompt: "Uchburchakning ikki burchagi 50° va 60°. Uchinchi burchagini toping.", options: ['60°', '70°', '80°', '90°'], correctIndex: 1, explanation: '180° - (50° + 60°) = 70°.' },
    ],
  },
  {
    id: 'sample_test_g8',
    grade: 8,
    title: 'Namuna test: 8-sinf (5 savol)',
    topic: 'Algebra',
    isSample: true,
    questions: [
      { id: 't8_q1', prompt: 'Tenglama ildizlari yig‘indisini toping:', latex: 'x^2 - 8x + 15 = 0', options: ['-8', '5', '8', '15'], correctIndex: 2, explanation: 'Viyet teoremasi: x₁ + x₂ = -(-8) = 8.' },
      { id: 't8_q2', prompt: 'Diskriminantni toping:', latex: 'x^2 - 6x + 5 = 0', options: ['12', '16', '20', '36'], correctIndex: 1, explanation: 'D = (-6)² - 4 · 1 · 5 = 36 - 20 = 16.' },
      { id: 't8_q3', prompt: 'Hisoblang:', latex: '\\sqrt{144} - \\sqrt{49}', options: ['5', '6', '7', '8'], correctIndex: 0, explanation: '12 - 7 = 5.' },
      { id: 't8_q4', prompt: "Katetlari 6 sm va 8 sm bo'lgan to'g'ri burchakli uchburchak gipotenuzasi?", options: ['9 sm', '10 sm', '12 sm', '14 sm'], correctIndex: 1, explanation: 'c = √(36 + 64) = √100 = 10 sm.' },
      { id: 't8_q5', prompt: 'Tenglama ildizlari ko‘paytmasini toping:', latex: 'x^2 + 3x - 10 = 0', options: ['-10', '-3', '3', '10'], correctIndex: 0, explanation: 'Viyet bo‘yicha x₁ · x₂ = -10.' },
    ],
  },
  {
    id: 'sample_test_g9',
    grade: 9,
    title: 'Namuna test: 9-sinf (5 savol)',
    topic: 'Algebra',
    isSample: true,
    questions: [
      { id: 't9_q1', prompt: 'a₁ = 2, d = 5 bo‘lsa, a₆ ni toping.', options: ['22', '25', '27', '30'], correctIndex: 2, explanation: 'a₆ = 2 + 5 · 5 = 27.' },
      { id: 't9_q2', prompt: '1 + 2 + 3 + ... + 10 yig‘indisi qancha?', options: ['45', '50', '55', '60'], correctIndex: 2, explanation: '(1 + 10) · 10 / 2 = 55.' },
      { id: 't9_q3', prompt: 'Kubik tashlanganda 5 dan katta son tushish ehtimolligi?', options: ['1/6', '1/3', '1/2', '2/3'], correctIndex: 0, explanation: 'Faqat 6 soni qulay (1 ta), jami 6 ta: 1/6.' },
      { id: 't9_q4', prompt: 'Geometrik progressiyada b₁ = 3, q = 2. b₄ ni toping.', options: ['12', '18', '24', '48'], correctIndex: 2, explanation: 'b₄ = 3 · 2³ = 3 · 8 = 24.' },
      { id: 't9_q5', prompt: 'f(x) = x² - 4x + 3 parabolaning uchi qaysi x da?', options: ['-2', '1', '2', '4'], correctIndex: 2, explanation: 'x₀ = -b / (2a) = 4 / 2 = 2.' },
    ],
  },
  {
    id: 'sample_test_g10',
    grade: 10,
    title: 'Namuna test: 10-sinf (5 savol)',
    topic: 'Trigonometriya',
    isSample: true,
    questions: [
      { id: 't10_q1', prompt: '2sin 30° + cos 60° qiymati?', options: ['1', '1,5', '2', '2,5'], correctIndex: 1, explanation: '2 · 0,5 + 0,5 = 1 + 0,5 = 1,5.' },
      { id: 't10_q2', prompt: 'tg 45° + sin²α + cos²α = ?', options: ['1', '2', '3', '0'], correctIndex: 1, explanation: 'tg 45° = 1 va sin²α + cos²α = 1, jami 1 + 1 = 2.' },
      { id: 't10_q3', prompt: '0° < α < 90° va sin α = 3/5 bo‘lsa, cos α ni toping.', options: ['2/5', '3/4', '4/5', '1'], correctIndex: 2, explanation: 'cos α = √(1 - 9/25) = √(16/25) = 4/5.' },
      { id: 't10_q4', prompt: 'π/3 radian necha gradusga teng?', options: ['30°', '45°', '60°', '90°'], correctIndex: 2, explanation: '180° / 3 = 60°.' },
      { id: 't10_q5', prompt: '4sin 90° - 3cos 0° qiymati?', options: ['0', '1', '2', '7'], correctIndex: 1, explanation: '4 · 1 - 3 · 1 = 1.' },
    ],
  },
  {
    id: 'sample_test_g11',
    grade: 11,
    title: 'Namuna test: 11-sinf (5 savol)',
    topic: 'Algebra',
    isSample: true,
    questions: [
      { id: 't11_q1', prompt: 'Qiymatini toping:', latex: '\\log_2 32', options: ['4', '5', '6', '8'], correctIndex: 1, explanation: '2⁵ = 32, demak log₂(32) = 5.' },
      { id: 't11_q2', prompt: "f(x) = x³ bo'lsa, f'(2) ni toping.", options: ['6', '8', '12', '16'], correctIndex: 2, explanation: "f'(x) = 3x², f'(2) = 3 · 4 = 12." },
      { id: 't11_q3', prompt: 'Hisoblang:', latex: '\\log_3 27 - \\log_5 25', options: ['0', '1', '2', '3'], correctIndex: 1, explanation: '3 - 2 = 1.' },
      { id: 't11_q4', prompt: "f(x) = 5x² - 7x + 3 bo'lsa, f'(1) ni toping.", options: ['2', '3', '4', '5'], correctIndex: 1, explanation: "f'(x) = 10x - 7, f'(1) = 10 - 7 = 3." },
      { id: 't11_q5', prompt: 'Aniq integralni toping:', latex: '\\int_0^2 2x\\,dx', options: ['2', '3', '4', '6'], correctIndex: 2, explanation: 'Boshlang‘ich funksiya x²: 2² - 0² = 4.' },
    ],
  },
];

export const SAMPLE_LESSON_IDS = new Set(SAMPLE_LESSONS.map((l) => l.id));
export const SAMPLE_ASSIGNMENT_IDS = new Set(SAMPLE_ASSIGNMENTS.map((a) => a.id));
export const SAMPLE_DUEL_CODES = Array.from({ length: 11 }, (_, i) => `NAM${String(i + 1).padStart(2, '0')}`);
