import { Assignment, Lesson, Question, Answer, UserPublic, LessonComment } from '../types';

export const IMAGES = {
  hero: '/src/assets/images/hero_math_platform_1798554545078.jpg',
  algebra: '/src/assets/images/lesson_algebra_1798554545754.jpg',
  geometry: '/src/assets/images/lesson_geometry_1798554545594.jpg',
  logic: '/src/assets/images/lesson_logic_1798554546511.jpg',
  teacherUz: '/src/assets/images/teacher_portrait_uz_1798554547304.jpg',
};

export const SEED_USERS_PUBLIC: UserPublic[] = [
  {
    uid: 'teacher_jamshid',
    displayName: 'Jamshid Karimov',
    role: 'teacher',
    teacherApproved: true,
    grade: 9,
    specialty: 'Algebra va Olimpiada matematikasi',
    bio: '9 yillik tajribaga ega matematika o\'qituvchisi. 40 dan ortiq o\'quvchi respublika olimpiadasi g\'olibi bo\'lgan.',
    photoURL: IMAGES.teacherUz,
    points: 4120,
    weeklyPoints: 580,
    streak: 24,
    tier: 'Olmos',
    completedLessonsCount: 42,
    helpfulAnswersCount: 87,
    badges: ['Ustoz', 'Olimpiada Murabbiyi', '30 kunlik intizom'],
  },
  {
    uid: 'teacher_nilufar',
    displayName: 'Nilufar Rahimova',
    role: 'teacher',
    teacherApproved: true,
    grade: 8,
    specialty: 'Geometriya va Trigonometriya',
    bio: 'Vizual va amaliy geometriya darslari muallifi. Har bir teoremani chizma va oddiy misollar bilan tushuntiradi.',
    photoURL: '',
    points: 3680,
    weeklyPoints: 410,
    streak: 18,
    tier: 'Olmos',
    completedLessonsCount: 35,
    helpfulAnswersCount: 64,
    badges: ['Geometriya Ustasi', 'Yordamchi'],
  },
  {
    uid: 'student_aziza',
    displayName: 'Aziza Toshmatova',
    role: 'student',
    teacherApproved: false,
    grade: 9,
    bio: 'Matematika olimpiadasiga tayyorlanmoqdaman.',
    photoURL: '',
    points: 2840,
    weeklyPoints: 460,
    streak: 14,
    tier: 'Oltin',
    completedLessonsCount: 28,
    helpfulAnswersCount: 19,
    badges: ['Tezkor aql', '7 kunlik seriya', 'Bellashuv g\'olibi'],
  },
  {
    uid: 'student_bekzod',
    displayName: 'Bekzod Alimov',
    role: 'student',
    teacherApproved: false,
    grade: 8,
    bio: 'Tenglamalar va mantiqiy jumboqlarni yaxshi ko\'raman.',
    photoURL: '',
    points: 1920,
    weeklyPoints: 340,
    streak: 9,
    tier: 'Oltin',
    completedLessonsCount: 21,
    helpfulAnswersCount: 11,
    badges: ['Tenglama ustasi', 'Faol o\'quvchi'],
  },
  {
    uid: 'student_malika',
    displayName: 'Malika Qodirova',
    role: 'student',
    teacherApproved: false,
    grade: 7,
    bio: 'Algebra asoslarini o\'rganmoqdaman.',
    photoURL: '',
    points: 1180,
    weeklyPoints: 295,
    streak: 6,
    tier: 'Kumush',
    completedLessonsCount: 14,
    helpfulAnswersCount: 7,
    badges: ['Ilk qadam', 'Mantiqchi'],
  },
  {
    uid: 'student_sardor',
    displayName: 'Sardor Nurmatov',
    role: 'student',
    teacherApproved: false,
    grade: 10,
    bio: 'Trigonometriya va ehtimollik nazariyasiga qiziqaman.',
    photoURL: '',
    points: 860,
    weeklyPoints: 210,
    streak: 4,
    tier: 'Kumush',
    completedLessonsCount: 10,
    helpfulAnswersCount: 5,
    badges: ['Ilk qadam'],
  },
];

export const SEED_LESSONS: Lesson[] = [
  {
    id: 'lesson_kvadrat_tenglama',
    title: 'Kvadrat tenglamalar va Diskriminant usuli',
    grade: 8,
    topic: 'Algebra',
    durationMinutes: 18,
    summary: 'Kvadrat tenglamaning umumiy ko\'rinishi, diskriminantni hisoblash va ildizlar sonini aniqlashni sodda misollar bilan o\'rganing.',
    content: `Kvadrat tenglama — bu noma'lumning eng katta darajasi 2 ga teng bo'lgan algebraik tenglamadir.

1-qadam: Tenglamani standart ko'rinishga keltiring: a, b, c koeffitsientlarini to'g'ri aniqlang (a ≠ 0).

2-qadam: Diskriminant D ni hisoblang.
• Agar D > 0 bo'lsa — tenglamaning 2 ta turli haqiqiy ildizi bor.
• Agar D = 0 bo'lsa — tenglamaning bitta takroriy ildizi bor.
• Agar D < 0 bo'lsa — haqiqiy ildizlar mavjud emas.

Masalan: x² - 5x + 6 = 0 tenglamada a = 1, b = -5, c = 6.
D = (-5)² - 4·1·6 = 25 - 24 = 1.
Demak x₁ = (5 + 1)/2 = 3 va x₂ = (5 - 1)/2 = 2.`,
    latexFormula: 'ax^2 + bx + c = 0, \\quad D = b^2 - 4ac, \\quad x_{1,2} = \\frac{-b \\pm \\sqrt{D}}{2a}',
    videoUrl: 'https://www.youtube.com/embed/i7idZfS8t8w',
    coverImage: IMAGES.algebra,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
    liveAt: 'Ertaga, 18:00',
    liveLink: 'https://meet.google.com',
    pointsReward: 60,
  },
  {
    id: 'lesson_pifagor_teoremasi',
    title: 'Pifagor teoremasi va to\'g\'ri burchakli uchburchak',
    grade: 8,
    topic: 'Geometriya',
    durationMinutes: 15,
    summary: 'To\'g\'ri burchakli uchburchakning gipotenuzasi va katetlari orasidagi eng muhim bog\'liqlik hamda amaliy masalalar.',
    content: `Pifagor teoremasi geometriya tarixidagi eng mashhur va ko'p qo'llaniladigan teoremadir.

Ta'rif: To'g'ri burchakli uchburchakda gipotenuzaning kvadrati katetlar kvadratlarining yig'indisiga teng.

Amaliy qo'llanilishi:
• Qurilishda burchaklarning to'g'ri ekanini tekshirish (3-4-5 uchburchagi).
• Ikki nuqta orasidagi eng qisqa masofani topish.
• Ekran diagonallari va zinapoya uzunligini hisoblash.

Misol: Katetlari 6 sm va 8 sm bo'lsa, c² = 36 + 64 = 100, demak gipotenuza c = 10 sm.`,
    latexFormula: 'a^2 + b^2 = c^2 \\implies c = \\sqrt{a^2 + b^2}',
    videoUrl: 'https://www.youtube.com/embed/YompsDlEdtc',
    coverImage: IMAGES.geometry,
    teacherId: 'teacher_nilufar',
    teacherName: 'Nilufar Rahimova',
    liveAt: 'Payshanba, 17:30',
    liveLink: 'https://meet.google.com',
    pointsReward: 50,
  },
  {
    id: 'lesson_mantiqiy_ketmaketlik',
    title: 'Sonlar ketma-ketligi va mantiqiy qonuniyatlar',
    grade: 7,
    topic: 'Mantiq',
    durationMinutes: 12,
    summary: 'Arifmetik, geometrik va Fibonachchi ketma-ketliklarida yashiringan qonuniyatlarni tez topish strategiyalari.',
    content: `Mantiqiy masalalarda sonlar qatorining keyingi hadini topish uchun quyidagi usullarni sinab ko'ring:

1. Qo'shni hadlar orasidagi farqni tekshiring (arifmetik progressiya).
2. Qo'shni hadlar nisbatini tekshiring (geometrik progressiya).
3. Oldingi ikki hadning yig'indisi bilan solishtiring (Fibonachchi qatori).
4. Juft va toq o'rindagi sonlarni alohida tahlil qiling.

Misol: 2, 6, 12, 20, 30, ?
Farqlar: +4, +6, +8, +10 — demak keyingi farq +12 va javob 42!`,
    latexFormula: 'a_n = a_1 + (n - 1)d, \\quad S_n = \\frac{a_1 + a_n}{2} \\cdot n',
    videoUrl: '',
    coverImage: IMAGES.logic,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
    liveAt: 'Shanba, 11:00',
    liveLink: 'https://meet.google.com',
    pointsReward: 45,
  },
  {
    id: 'lesson_trigonometriya_asoslari',
    title: 'Sinus, kosinus va asosiy trigonometrik ayniyat',
    grade: 10,
    topic: 'Trigonometriya',
    durationMinutes: 22,
    summary: 'Birlik aylana yordamida trigonometrik funksiyalarni tushunish va asosiy ayniyatlarni yechimda qo\'llash.',
    content: `Birlik aylanada har bir α burchak nuqtaning (cos α, sin α) koordinatalarini beradi.

Eng muhim ayniyatlar:
• sin²α + cos²α = 1
• tg α = sin α / cos α
• 1 + tg²α = 1 / cos²α

30°, 45°, 60° burchaklar qiymatlarini yodda saqlash orqali ko'plab misollarni tez yechish mumkin:
sin 30° = 1/2, sin 45° = √2/2, sin 60° = √3/2.`,
    latexFormula: '\\sin^2\\alpha + \\cos^2\\alpha = 1, \\quad \\tan\\alpha = \\frac{\\sin\\alpha}{\\cos\\alpha}',
    videoUrl: '',
    coverImage: IMAGES.geometry,
    teacherId: 'teacher_nilufar',
    teacherName: 'Nilufar Rahimova',
    liveAt: 'Juma, 19:00',
    liveLink: 'https://meet.google.com',
    pointsReward: 70,
  },
  {
    id: 'lesson_ehtimollik_kirish',
    title: 'Ehtimollik nazariyasi: tanga va kubik misollari',
    grade: 9,
    topic: 'Ehtimollik',
    durationMinutes: 14,
    summary: 'Hodisa ehtimolligini hisoblash, qulay va barcha natijalar sonini topish hamda kombinatorika asoslari.',
    content: `Hodisaning klassik ehtimolligi qulay natijalar sonining barcha teng ehtimolli natijalar soniga nisbatiga teng.

Muhim xossalar:
• 0 ≤ P(A) ≤ 1
• Ishonchli hodisa: P(A) = 1
• Mumkin bo'lmagan hodisa: P(A) = 0
• Qarama-qarshi hodisa: P(Ā) = 1 - P(A)

Misol: Kubik tashlanganda juft son tushish ehtimolligi: qulay natijalar {2, 4, 6} (3 ta), jami 6 ta. P = 3/6 = 0.5.`,
    latexFormula: 'P(A) = \\frac{m}{n}, \\quad P(\\bar{A}) = 1 - P(A)',
    videoUrl: '',
    coverImage: IMAGES.logic,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
    liveAt: '',
    liveLink: '',
    pointsReward: 50,
  },
];

export const SEED_ASSIGNMENTS: Assignment[] = [
  {
    id: 'assign_kvadrat_1',
    title: 'Kvadrat tenglamalar bo\'yicha amaliy topshiriq',
    description: 'Quyidagi uchta tenglamani diskriminant va Viyet teoremasi yordamida yeching. Har bir qadamni daftar yoki matnda aniq yozib yuklang.',
    latexFormula: '1)\\; x^2 - 7x + 12 = 0 \\quad 2)\\; 2x^2 + 3x - 2 = 0 \\quad 3)\\; x^2 - 6x + 9 = 0',
    grade: 8,
    topic: 'Algebra',
    dueDate: '2027-01-05',
    maxPoints: 100,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
  },
  {
    id: 'assign_pifagor_2',
    title: 'To\'g\'ri burchakli uchburchak masalalari',
    description: 'Tomonlari 9 sm va 12 sm bo\'lgan to\'g\'ri to\'rtburchakning diagonalini toping hamda balandligi 12 sm, asosi 10 sm bo\'lgan teng yonli uchburchakning yon tomonini hisoblang. Chizmani rasm yoki PDF shaklida ilova qiling.',
    latexFormula: 'd = \\sqrt{a^2 + b^2}',
    grade: 8,
    topic: 'Geometriya',
    dueDate: '2027-01-08',
    maxPoints: 80,
    teacherId: 'teacher_nilufar',
    teacherName: 'Nilufar Rahimova',
  },
  {
    id: 'assign_mantiq_3',
    title: 'Mantiqiy qator va yig\'indi topish',
    description: '1 dan 100 gacha bo\'lgan barcha toq sonlar yig\'indisini Gauss usuli yordamida hisoblang va 3, 7, 15, 31, ? ketma-ketligining keyingi 2 ta hadini asoslab bering.',
    latexFormula: 'S = 1 + 3 + 5 + \\dots + 99',
    grade: 7,
    topic: 'Mantiq',
    dueDate: '2027-01-10',
    maxPoints: 60,
    teacherId: 'teacher_jamshid',
    teacherName: 'Jamshid Karimov',
  },
];

export const SEED_COMMENTS: LessonComment[] = [
  {
    id: 'comm_1',
    lessonId: 'lesson_kvadrat_tenglama',
    authorId: 'student_aziza',
    authorName: 'Aziza Toshmatova',
    authorRole: 'student',
    body: 'Juda tushunarli dars bo\'libdi! Viyet teoremasini qachon ishlatish qulayligini ham qisqacha qo\'shib bersangiz zo\'r bo\'lardi.',
    createdAt: '2026-12-27T14:20:00Z',
  },
  {
    id: 'comm_2',
    lessonId: 'lesson_kvadrat_tenglama',
    authorId: 'teacher_jamshid',
    authorName: 'Jamshid Karimov',
    authorRole: 'teacher',
    body: 'Rahmat, Aziza! Keyingi jonli darsda a = 1 bo\'lgan holatda Viyet usulini 5 ta tezkor misolda ko\'rib chiqamiz.',
    createdAt: '2026-12-27T15:05:00Z',
  },
];

export const SEED_QUESTIONS: Question[] = [
  {
    id: 'q_viyet_1',
    title: 'Viyet teoremasidan qaysi holatda foydalanish osonroq?',
    body: 'Har doim diskriminant bilan hisoblagan ma\'qulmi yoki og\'zaki ildiz topish uchun Viyet teoremasini qachon tanlash kerak?',
    latexFormula: 'x_1 + x_2 = -p, \\quad x_1 \\cdot x_2 = q',
    topic: 'Algebra',
    grade: 8,
    authorId: 'student_bekzod',
    authorName: 'Bekzod Alimov',
    bestAnswerId: 'ans_viyet_1',
    answersCount: 1,
    createdAt: '2026-12-26T10:15:00Z',
  },
  {
    id: 'q_sin_2',
    title: 'sin²α + cos²α = 1 ayniyatini qanday isbotlash mumkin?',
    body: 'Bu formula qayerdan kelib chiqqanini oddiy usulda tushuntirib bera olasizmi?',
    latexFormula: '\\sin^2\\alpha + \\cos^2\\alpha = 1',
    topic: 'Trigonometriya',
    grade: 10,
    authorId: 'student_sardor',
    authorName: 'Sardor Nurmatov',
    answersCount: 1,
    createdAt: '2026-12-27T18:30:00Z',
  },
];

export const SEED_ANSWERS: Record<string, Answer[]> = {
  q_viyet_1: [
    {
      id: 'ans_viyet_1',
      questionId: 'q_viyet_1',
      body: 'Agar a = 1 bo\'lib, ozod had q kichik butun son bo\'lsa (masalan 6, 12, -15), Viyet teoremasi orqali 3 soniyada ildizlarni topasiz. Koeffitsientlar katta yoki kasr bo\'lsa, diskriminant ishonchliroq.',
      latexFormula: 'x^2 - 5x + 6 = 0 \\implies x_1 = 2, \\; x_2 = 3',
      authorId: 'teacher_jamshid',
      authorName: 'Jamshid Karimov',
      authorRole: 'teacher',
      isBest: true,
      createdAt: '2026-12-26T11:02:00Z',
    },
  ],
  q_sin_2: [
    {
      id: 'ans_sin_2',
      questionId: 'q_sin_2',
      body: 'Bu to\'g\'ridan-to\'g\'ri Pifagor teoremasidan kelib chiqadi! Katetlar a va b, gipotenuza c bo\'lsa, (a/c)² + (b/c)² = (a²+b²)/c² = c²/c² = 1.',
      latexFormula: '\\left(\\frac{a}{c}\\right)^2 + \\left(\\frac{b}{c}\\right)^2 = 1',
      authorId: 'teacher_nilufar',
      authorName: 'Nilufar Rahimova',
      authorRole: 'teacher',
      isBest: false,
      createdAt: '2026-12-27T19:10:00Z',
    },
  ],
};
