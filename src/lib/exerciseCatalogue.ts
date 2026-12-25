export type ExerciseCategory =
  | 'aerobic'
  | 'resistance'
  | 'breathing'
  | 'flexibility'
  | 'education'
  | 'specialist_airway_clearance'

export type ConditionGroup = 'Asthma' | 'COPD' | 'ILD' | 'PH' | 'Bronchiectasis'

export interface UploadedExercise {
  slug: string
  condition: ConditionGroup
  title: string
  arabicTitle: string
  category: ExerciseCategory
  summary: string
  instructions: string
  suggested_dose: string
  safety_note: string
  evidence_note: string
  clinician_supervision_required: boolean
  image_url: string
  media_label: string
}

export const DIAGNOSIS_PRESETS = [
  'Bronchial asthma',
  'COPD',
  'Interstitial lung disease (ILD)',
  'Pulmonary hypertension (PH)',
  'Bronchiectasis',
] as const

export function formatDiagnosisLabel(value: string | null | undefined): string {
  if (!value) return 'Not recorded'
  if (value === 'bronchial_asthma') return 'Bronchial asthma'
  return value
}

export const CONDITION_GROUPS: ConditionGroup[] = ['Asthma', 'COPD', 'ILD', 'PH', 'Bronchiectasis']

export const CONDITION_LABELS: Record<ConditionGroup, string> = {
  Asthma: 'Bronchial Asthma (الربو)',
  COPD: 'COPD (الانسداد الرئوي المزمن)',
  ILD: 'ILD (أمراض الرئة الخلالية)',
  PH: 'PH (ارتفاع ضغط الدم الرئوي)',
  Bronchiectasis: 'Bronchiectasis (توسع الشعب)',
}

export const UPLOADED_EXERCISES: UploadedExercise[] = [
  {
    slug: 'asthma-1-treadmill-walking',
    condition: 'Asthma',
    title: 'Asthma 1: Treadmill Walking',
    arabicTitle: 'تمارين الربو ١: المشي على المشاية',
    category: 'aerobic',
    summary: 'Structured warm-up, aerobic walking phase, and cool-down with Borg dyspnea guidance (3–5/10).',
    instructions:
      '1) الإحماء (5 دقائق): مشي بطيء بسرعة خفيفة ومريحة مع تنفس طبيعي.\n' +
      '2) التمرين (20 دقيقة): مشي أسرع بإيقاع مريح مع الحفاظ على مقياس ضيق النفس Borg بين 3 و5 (من 0 إلى 10).\n' +
      '3) التهدئة (5 دقائق): خفّف السرعة تدريجياً حتى يعود التنفس طبيعياً.\n' +
      'في البيت: مشي 30 دقيقة يومياً (5 دقائق إحماء + 20 دقيقة تمرين + 5 دقائق تهدئة).\n' +
      'تنفس ببطء وانتظام أثناء المشي، واشرب ماءً قبل التمرين وبعده.',
    suggested_dose: '3 sessions/week for 8 weeks (30 min/session: 5 min warm-up + 20 min brisk walk + 5 min cool-down); target Borg 3–5.',
    safety_note: 'توقف واستشر الطبيب إذا شعرت بصفير شديد أو دوخة أو ألم في الصدر.',
    evidence_note: 'Asthma Unit Physiotherapy Poster 1/4.',
    clinician_supervision_required: true,
    image_url: '/assets/aistudio/Asthma1_1b39ebd6.jpeg',
    media_label: 'Asthma 1 Poster — Treadmill Walking',
  },
  {
    slug: 'asthma-2-strength-exercises',
    condition: 'Asthma',
    title: 'Asthma 2: Strength Exercises',
    arabicTitle: 'تمارين الربو ٢: تمارين القوة',
    category: 'resistance',
    summary: 'Seated neck mobility, light upper-limb weights (1–2 kg), sit-to-stand/step-up, and leg extension.',
    instructions:
      '1) الرقبة (جالساً باستقامة وببطء وهدوء): ثني ← مد ← ميل ← دوران مع أخذ نفس طبيعي.\n' +
      '2) الذراعان بأثقال خفيفة (1–2 كجم): دفع الكتف وثني ومد الكوع (ارفع الأثقال مع الزفير وأنزلها مع الشهيق).\n' +
      '3) الجلوس والوقوف وصعود درجة: من الجلوس ← الوقوف ← صعود درجة (استخدم الدرابزين عند الحاجة واصعد ببطء وثبات).\n' +
      '4) الرجلان جالساً: دفع الرجل ومد الركبة مع الحفاظ على ظهرك ملامساً للكرسي ولا تحبس نفسك.',
    suggested_dose: '3–5 sets × 8–12 repetitions, with 1 minute rest between sets.',
    safety_note: 'تنفس بهدوء دون حبس النفس. توقف إذا شعرت بضيق نفس أو دوخة واستشر طبيبك أو أخصائي العلاج الطبيعي.',
    evidence_note: 'Asthma Unit Physiotherapy Poster 2/4.',
    clinician_supervision_required: true,
    image_url: '/assets/aistudio/Asthma2_f9809b24.jpeg',
    media_label: 'Asthma 2 Poster — Strength Exercises',
  },
  {
    slug: 'asthma-3-breathing-exercises',
    condition: 'Asthma',
    title: 'Asthma 3: Breathing Exercises',
    arabicTitle: 'تمارين الربو ٣: تمارين التنفس',
    category: 'breathing',
    summary: 'Diaphragmatic breathing, pursed-lip breathing (2s inhale / 4s exhale), and 3-ball incentive spirometer.',
    instructions:
      '1) تنفس بالحجاب الحاجز: ضع يدك على بطنك، خذ شهيقاً ببطء من الأنف (البطن يرتفع)، ثم ازفر بهدوء من الفم (5 دقائق، 3–5 مرات يومياً).\n' +
      '2) شفاه مضمومة: خذ شهيقاً من الأنف لمدة ثانيتين، ضم شفتيك كأنك تصفر وازفر ببطء لمدة 4 ثوانٍ (5 دقائق، 1–3 مرات يومياً).\n' +
      '3) جهاز التنفس ثلاثي الكرات: ضع الفوهة في فمك وأغلق شفتيك عليها، خذ شهيقاً بطيئاً لرفع الكرات، احبس النفس 3–5 ثوانٍ ثم ازفر (5–10 مرات × 3–5 مجموعات).',
    suggested_dose: 'Diaphragmatic: 5 min (3–5×/day); Pursed-lip: 5 min (1–3×/day); Incentive spirometer: 5–10 reps × 3–5 sets.',
    safety_note: 'توقف إذا شعرت بدوخة، وتمرّن ببطء وبهدوء. استشر أخصائي العلاج الطبيعي إذا استمر ضيق النفس.',
    evidence_note: 'Asthma Unit Physiotherapy Poster 3/4.',
    clinician_supervision_required: false,
    image_url: '/assets/aistudio/Asthma3_92abc574.jpeg',
    media_label: 'Asthma 3 Poster — Breathing Exercises',
  },
  {
    slug: 'asthma-4-chest-stretches',
    condition: 'Asthma',
    title: 'Asthma 4: Chest Stretches',
    arabicTitle: 'تمارين الربو ٤: إطالات الصدر',
    category: 'flexibility',
    summary: 'Five guided thoracic and shoulder-opening stretches to reduce tension and assist breathing.',
    instructions:
      '1) تشبيك اليدين وراء الظهر ورفع الذراعين (الثبات 10–30 ثانية).\n' +
      '2) رفع الذراعين فوق الرأس والميل جانبياً.\n' +
      '3) ميل جانبي بذراع واحدة فوق الرأس.\n' +
      '4) تمرين القطة والبقرة على أربع مع التنفس ببطء (8–10 مرات).\n' +
      '5) ضم لوحي الكتف لبعض (8–10 مرات).',
    suggested_dose: 'Hold static stretches 10–30 seconds; 8–10 repetitions for dynamic movements; 3 sessions/week.',
    safety_note: 'تنفس بهدوء طوال التمرين، وتوقف إذا شعرت بضيق في التنفس.',
    evidence_note: 'Asthma Unit Physiotherapy Poster 4/4.',
    clinician_supervision_required: false,
    image_url: '/assets/aistudio/Asthma4_5cdac0ea.jpeg',
    media_label: 'Asthma 4 Poster — Chest Stretches',
  },
  {
    slug: 'copd-1-breathing-positioning',
    condition: 'COPD',
    title: 'COPD 1: Breathing & Positioning',
    arabicTitle: 'تمارين COPD ١: التنفس والوضعيات',
    category: 'breathing',
    summary: 'Dyspnea-relief positioning (30–45° head-up, forward-leaning), pursed-lip/diaphragmatic breathing, and ACBT huffing.',
    instructions:
      '1) رفع الرأس 30–45 درجة في السرير مع إرخاء الكتفين والرقبة والتنفس ببطء.\n' +
      '2) الانحناء للأمام مستنداً على طاولة أو وسادة مع إبقاء الصدر مفتوحاً والتنفس عبر الأنف.\n' +
      '3) التنفس بشفاه مضمومة: استنشق بلطف عبر الأنف لعدّتين ثم ازفر ببطء لأربع عدّات كأنك تنفخ شمعة (1–2 دقيقة).\n' +
      '4) التنفس بالحجاب الحاجز: يد على الصدر ويد على البطن؛ استنشق من الأنف ليرتفع البطن وازفر ببطء (1–2 دقيقة، 4–6 أنفاس/دقيقة).\n' +
      '5) النفخ القوي / ACBT عند وجود إفرازات فقط: تنفس طبيعي ← شهيق أعمق قليلاً ← نفخة أو نفختان بقوة لإخراج البلغم دون سعال عنيف.',
    suggested_dose: '1–2 minutes per breathing cycle daily; use ACBT/huffing only when sputum is present.',
    safety_note: 'توقف واطلب المشورة عند ضيق تنفس شديد أو ألم في الصدر أو دوخة أو سعال مصحوب بدم.',
    evidence_note: 'COPD Physiotherapy Poster 1/3.',
    clinician_supervision_required: false,
    image_url: '/assets/aistudio/COPD1_d8a1f1a0.jpeg',
    media_label: 'COPD 1 Poster — Breathing & Positioning',
  },
  {
    slug: 'copd-2-ward-exercises',
    condition: 'COPD',
    title: 'COPD 2: Ward Exercises',
    arabicTitle: 'تمارين COPD ٢: تمارين القسم',
    category: 'resistance',
    summary: 'Low-load inpatient exercises (bridging, heel raises, sit-to-stand, marching, arm ROM, corridor walking) on O₂.',
    instructions:
      'استخدم الأكسجين حسب الوصفة، اجلس منتصباً واسترح عند الحاجة:\n' +
      '1) تمرين الجسر في السرير: ارفع الوركين واثبت 3–5 ثوانٍ ثم انزل وازفر (10 تكرارات × 1–2 مجموعة).\n' +
      '2) رفع الكعبين ممسكاً بالكرسي للتوازن (10–12 تكرار × 1–2 مجموعة مع الزفير عند المجهود).\n' +
      '3) الجلوس والوقوف ببطء وتحكم (8–10 تكرارات × 1 مجموعة).\n' +
      '4) المشي في المكان مستنداً على الكرسي 30–60 ثانية (1–2 مجموعة).\n' +
      '5) تمارين الكتف والكوع ببطء وبدون أوزان (8–10 تكرارات).\n' +
      '6) المشي في الممر مع الأكسجين بسرعة مريحة (5–15 دقيقة على فترات عدة مرات يومياً).',
    suggested_dose: '8–12 reps × 1–2 sets; corridor walk 5–15 min intervals; target SpO₂ 88–92% and Borg 3–4/10.',
    safety_note: 'توقف واسترح إذا وصل ضيق النفس Borg ≥ 5 أو انخفض تشبع الأكسجين عن 88% أو ظهر ألم صدر أو دوخة.',
    evidence_note: 'COPD Physiotherapy Poster 2/3.',
    clinician_supervision_required: true,
    image_url: '/assets/aistudio/COPD2_5b434c6b.jpeg',
    media_label: 'COPD 2 Poster — Ward Exercises',
  },
  {
    slug: 'copd-3-pulmonary-rehabilitation',
    condition: 'COPD',
    title: 'COPD 3: Pulmonary Rehabilitation',
    arabicTitle: 'تمارين COPD ٣: التأهيل الرئوي',
    category: 'aerobic',
    summary: 'Post-discharge PR combining endurance (walk, bike, steps, arm ergometry) and light resistance (1–3 kg).',
    instructions:
      'إحماء وتهدئة 5–10 دقائق (مشي خفيف وتنفس وتمدد).\n' +
      'تمارين التحمل (10–20 دقيقة ثم تزداد إلى 20–30 دقيقة، Borg 3–5/10):\n' +
      '1) المشي بإيقاع ثابت  2) ركوب الدراجة الثابتة  3) صعود الدرج (10–20 سم)  4) قياس الذراعين جالساً.\n' +
      'تمارين المقاومة (1–3 مجموعات × 8–15 تكرار، 2–3 أيام أسبوعياً بأوزان خفيفة 1–3 كجم):\n' +
      '5) ضغط الكتف والتجديف مع الزفير عند المجهود  6) حمل أوزان/أكياس خفيفة للحياة اليومية.',
    suggested_dose: '2 supervised sessions/week for 6–8 weeks + home program; goal 150 min/week; Borg 3–5/10.',
    safety_note: 'توقف إذا شعرت بألم في الصدر أو ضيق نفس شديد. التزم بتوجيهات فريق الرعاية.',
    evidence_note: 'COPD Physiotherapy Poster 3/3.',
    clinician_supervision_required: true,
    image_url: '/assets/aistudio/COPD3_cd2bf6ec.jpeg',
    media_label: 'COPD 3 Poster — Pulmonary Rehabilitation',
  },
  {
    slug: 'ild-1-positioning-breathing',
    condition: 'ILD',
    title: 'ILD 1: Positioning & Breathing',
    arabicTitle: 'تمارين ILD ١: الوضعيات والتنفس',
    category: 'breathing',
    summary: 'Safe home positioning, pursed-lip breathing, handheld fan relief, and graded bed-to-walk progression.',
    instructions:
      '1) رفع الرأس 30–45 درجة لتوسيع الرئة وتسهيل التنفس (2–3 دقائق في كل مرة).\n' +
      '2) الانحناء للأمام مستنداً بذراعيك على وسادة أو طاولة.\n' +
      '3) التنفس بشفاه مضمومة وبإيقاع هادئ: شهيق من الأنف 2 ثانية ثم زفير ببطء 4 ثوانٍ.\n' +
      '4) مروحة صغيرة على الوجه لتقليل الإحساس بضيق النفس.\n' +
      'تدرّج الحركة عند الراحة فقط: تمارين سرير ← جلوس على طرف السرير ← وقوف مع دعم ← مشي قصير بسرعة مريحة (جلسات 5–15 دقيقة مع راحة طويلة).',
    suggested_dose: 'Short 5–15 minute sessions with long rest intervals between sessions.',
    safety_note: 'لا تتجاوز قدرتك — توقف واستشر طبيبك إذا شعرت بدوخة أو ألم في الصدر أو نقص شديد في الأكسجين.',
    evidence_note: 'ILD Physiotherapy Poster 1/3.',
    clinician_supervision_required: false,
    image_url: '/assets/aistudio/ILD1_c9476693.jpeg',
    media_label: 'ILD 1 Poster — Positioning & Breathing',
  },
  {
    slug: 'ild-2-ward-exercises',
    condition: 'ILD',
    title: 'ILD 2: Ward Exercises',
    arabicTitle: 'تمارين ILD ٢: تمارين القسم',
    category: 'resistance',
    summary: 'Short walks (1–3 min, 1:1 rest) and chair-supported strengthening with strict SpO₂ monitoring (≥90%, min 88%).',
    instructions:
      'مشي قصير 1–3 دقائق ثم راحة مساوية (1:1)، والمجموع 5–15 دقيقة للجلسة مع استخدام الأكسجين حسب تعليمات طبيبك:\n' +
      '1) الجلوس والوقوف من حافة الكرسي ببطء (8–10 مرات).\n' +
      '2) رفع الكعبين ممسكاً بالكرسي (10–15 مرة).\n' +
      '3) إبعاد الورك للخارج ممسكاً بالكرسي (8–10 مرات لكل ساق).\n' +
      '4) مد الورك للخلف ممسكاً بالكرسي (8–10 مرات لكل ساق).\n' +
      '5) تمارين الذراعين للأمام وللجانب بدون أوزان أو بأوزان خفيفة 0.5–1 كجم (8–10 مرات).',
    suggested_dose: '5–15 min total; SpO₂ target ≥ 90% (minimum 88% with prescribed oxygen).',
    safety_note: 'ضبط الأكسجين حسب الهدف (≥90% وحد أدنى 88%). توقف عند الحاجة للراحة أو تعديل الأكسجين.',
    evidence_note: 'ILD Physiotherapy Poster 2/3.',
    clinician_supervision_required: true,
    image_url: '/assets/aistudio/ILD2_9b3e48b5.jpeg',
    media_label: 'ILD 2 Poster — Ward Exercises',
  },
  {
    slug: 'ild-3-pulmonary-rehabilitation',
    condition: 'ILD',
    title: 'ILD 3: Pulmonary Rehabilitation',
    arabicTitle: 'تمارين ILD ٣: التأهيل الرئوي',
    category: 'aerobic',
    summary: 'Outpatient ILD rehabilitation: warm-up/stretches, endurance (walk/bike/stairs), and resistance (1–3 sets × 8–15).',
    instructions:
      '1) إحماء وتهدئة وإطالات 5–10 دقائق.\n' +
      '2) تمارين التحمل (مشي، دراجة ثابتة، صعود درجة): 10–15 دقيقة ثم تزداد إلى 20–30 دقيقة مع استهداف ضيق النفس Borg 3–5 من 10.\n' +
      '3) تمارين المقاومة (شريط مقاومة، عضلات الساقين والذراعين): 1–3 مجموعات × 8–15 تكرار 2–3 أيام أسبوعياً.\n' +
      'الاستمرارية المستهدفة: 150 دقيقة أسبوعياً (جلستان بإشراف أسبوعياً لمدة 6–8 أسابيع).',
    suggested_dose: '2 supervised sessions/week for 6–8 weeks; 150 min/week target; Borg 3–5/10.',
    safety_note: 'تدرّج حسب التحمل — توقف أو خفّف عند تجاوز Borg 5 أو عند ألم الصدر أو الدوخة الشديدة أو نقص الأكسجين.',
    evidence_note: 'ILD Physiotherapy Poster 3/3.',
    clinician_supervision_required: true,
    image_url: '/assets/aistudio/ILD3_e87b4bb7.jpeg',
    media_label: 'ILD 3 Poster — Pulmonary Rehabilitation',
  },
  {
    slug: 'ph-1-icu-early-mobilization',
    condition: 'PH',
    title: 'PH 1: ICU & Early Mobilization',
    arabicTitle: 'تمارين PH ١: العناية المركزة والبداية',
    category: 'aerobic',
    summary: 'Careful early ICU mobilization avoiding flat lying and strictly forbidding Valsalva breath-holding.',
    instructions:
      '1) رفع الرأس 30–45 درجة وتجنب الاستلقاء المسطح.\n' +
      '2) مضخات الكاحل: ثني ومد القدم للأعلى والأسفل ببطء وانتظام.\n' +
      '3) تمارين سلبية ثم بمساعدة ثم نشطة في السرير حسب القدرة والتحمل.\n' +
      '4) جلوس على طرف السرير ثم وقوف ببطء مع الدعم وبمساعدة الفريق ومراقبة الدوخة.\n' +
      '5) ازفر أثناء المجهود — ممنوع حبس النفس (Valsalva) لأنه يرفع الضغط داخل الصدر ويقلل العائد الوريدي.\n' +
      '6) جلسات 5–10 دقائق مرة أو مرتين يومياً.',
    suggested_dose: '5–10 minutes per session, 1–2 times daily under critical care supervision.',
    safety_note: 'ممنوع حبس النفس (Valsalva). أوقف فوراً عند الألم أو الدوخة أو ضيق النفس وأخبر الفريق الطبي.',
    evidence_note: 'PHTN Physiotherapy Poster 1/3.',
    clinician_supervision_required: true,
    image_url: '/assets/aistudio/PH1_f1a732b5.jpeg',
    media_label: 'PH 1 Poster — ICU & Early Mobilization',
  },
  {
    slug: 'ph-2-ward-stages',
    condition: 'PH',
    title: 'PH 2: Ward Stages',
    arabicTitle: 'تمارين PH ٢: مراحل القسم',
    category: 'aerobic',
    summary: 'Three-stage inpatient progression from bedside stabilization to pre-discharge supervised walking and stairs.',
    instructions:
      '1) مرحلة الاستقرار: تنفس ببطء واسترخاء، مضخات الكاحل، وجلوس خارج السرير 5–10 دقائق (Borg حتى 3).\n' +
      '2) مرحلة النشاط المبكر: أنشطة يومية جالساً (غسل وأكل)، ومشي 50–100 متر مع الراحة عند الحاجة لمدة 5–15 دقيقة (Borg 3–4).\n' +
      '3) مرحلة قبل الخروج: صعود ونزول سلم بمساعدة طاقم التمريض ومشي أطول بوتيرة ثابتة 10–20 دقيقة (Borg 3–4) مع ثبات العلامات الحيوية.',
    suggested_dose: '5–20 min across progressive ward stages; Borg 3–4/10; keep SpO₂ ≥ 90%.',
    safety_note: 'التمارين تحت إشراف الطاقم الطبي مع مراقبة النبض والضغط. توقف أو راجع الطاقم إذا انخفض تشبع الأكسجين عن 90% أو ظهر ضيق شديد أو دوخة أو ألم صدر.',
    evidence_note: 'PHN Physiotherapy Poster 2/3.',
    clinician_supervision_required: true,
    image_url: '/assets/aistudio/PH2_b3f6c6dc.jpeg',
    media_label: 'PH 2 Poster — Ward Stages',
  },
  {
    slug: 'ph-3-outpatient-program',
    condition: 'PH',
    title: 'PH 3: Outpatient Program',
    arabicTitle: 'تمارين PH ٣: برنامج العيادات الخارجية',
    category: 'aerobic',
    summary: 'Supervised 8–12 week outpatient PH rehabilitation with light resistance (no breath-hold) and strict stop criteria.',
    instructions:
      '1) إحماء وتهدئة: إطالات لطيفة قبل البدء، تنفس عميق وبطيء، وتهدئة واسترخاء.\n' +
      '2) مقاومة خفيفة جداً (أوزان خفيفة أو شريط مقاومة): 10–15 تكرار مع تنفس طبيعي دون حبس النفس.\n' +
      '3) مشي أو دراجة ثابتة أو صعود درجة: تحمّل 5–15 دقيقة بشدة خفيفة إلى متوسطة.\n' +
      '4) التدرج تحت إشراف الفريق الطبي: 1–2 جلسة بإشراف أسبوعياً لمدة 8–12 أسبوعاً مع متابعة النبض والأكسجين.',
    suggested_dose: '1–2 supervised sessions/week for 8–12 weeks; 5–15 min aerobic + 10–15 reps very light resistance.',
    safety_note: 'توقف فوراً عند: ضغط انقباضي < 90 ملم زئبق، تشبع < 85% رغم الأكسجين، ألم صدر، أو إغماء.',
    evidence_note: 'PHTN Outpatient Physiotherapy Poster 3/3.',
    clinician_supervision_required: true,
    image_url: '/assets/aistudio/PH3_e35422d2.jpeg',
    media_label: 'PH 3 Poster — Outpatient Program',
  },
  {
    slug: 'bronchiectasis-1-airway-clearance',
    condition: 'Bronchiectasis',
    title: 'Bronchiectasis 1: Airway Clearance',
    arabicTitle: 'توسع الشعب ١: تنظيف الشعب الهوائية',
    category: 'specialist_airway_clearance',
    summary: 'ACBT (quiet breathing, deep breath, huffing), PEP positive expiratory pressure device, effective cough, and guided drainage.',
    instructions:
      '1) دورة التنفس النشطة (ACBT): تنفس هادئ 1–2 دقيقة ← شهيق عميق ببطء ← نفخ قوي Huff من الفم المفتوح (كرر الدورة 3–5 مرات ثم أكمل بالنفخ والكحة).\n' +
      '2) جهاز الضغط الزفيري الإيجابي (PEP): ضع الفوهة وأحكم إغلاق الشفتين، ازفر ببطء ضد المقاومة لمدة 3–5 ثوانٍ (كرر 10–20 مرة ثم نفخ قوي وكحة).\n' +
      '3) كحة فعالة قصيرة ومتكررة بعد النفخ لإخراج البلغم ثم استرح وتنفس بهدوء.\n' +
      '4) وضعيات تصريف حسب مكان الإصابة بتوجيه أخصائي العلاج الطبيعي فقط.',
    suggested_dose: '1–2 times daily (longer sessions when sputum volume increases).',
    safety_note: 'لا تختر وضعية التصريف بنفسك — يحددها الأخصائي حسب الأشعة ومكان تجمع البلغم. لا يغني عن استشارة الطبيب.',
    evidence_note: 'Bronchiectasis Physiotherapy Poster 1/3.',
    clinician_supervision_required: true,
    image_url: '/assets/aistudio/Bronchodilation1_7eaafb39.jpeg',
    media_label: 'Bronchiectasis 1 Poster — Airway Clearance',
  },
  {
    slug: 'bronchiectasis-2-endurance-exercises',
    condition: 'Bronchiectasis',
    title: 'Bronchiectasis 2: Endurance Exercises',
    arabicTitle: 'توسع الشعب ٢: تمارين التحمل',
    category: 'aerobic',
    summary: 'Gradual brisk walking or stationary cycling progressing from 10–15 to 20–30 minutes (150 min/week goal).',
    instructions:
      'إحماء 5 دقائق (مشي بطيء + تمارين تمدد خفيفة) ← مشي سريع أو دراجة ثابتة 10–15 دقيقة في البداية، وزد 5 دقائق كل أسبوع حسب تحملك حتى 20–30 دقيقة ← تهدئة 5 دقائق (تنفس بطيء واسترخاء).\n' +
      'حافظ على مقياس ضيق النفس Borg بين 3 و5 من 10.\n' +
      'الهدف الأسبوعي: 150 دقيقة نشاط موزعة على 5 أيام أو أكثر (مثل 30 دقيقة يومياً).',
    suggested_dose: 'Start 10–15 min, increase +5 min/week up to 20–30 min; target 150 min/week over ≥5 days; Borg 3–5/10.',
    safety_note: 'توقف وخفف التمرين إذا تجاوز ضيق النفس 5 من 10، وأخبر فريقك الطبي إذا لاحظت زيادة في السعال أو البلغم أو ضيق النفس.',
    evidence_note: 'Bronchiectasis Physiotherapy Poster 2/3.',
    clinician_supervision_required: false,
    image_url: '/assets/aistudio/Bronchodilation2_92003d4e.jpeg',
    media_label: 'Bronchiectasis 2 Poster — Endurance Exercises',
  },
  {
    slug: 'bronchiectasis-3-strength-breathing',
    condition: 'Bronchiectasis',
    title: 'Bronchiectasis 3: Strength & Breathing',
    arabicTitle: 'توسع الشعب ٣: تمارين القوة والتنفس',
    category: 'resistance',
    summary: 'Functional lower-limb work, light arm/shoulder weights (1–3 kg), and combined pursed-lip and diaphragmatic breathing.',
    instructions:
      '1) تمارين الجزء السفلي: الجلوس والوقوف، صعود درجة منخفضة بتبادل القدمين، رفع الكعبين ممسكاً بالكرسي، ومشي خفيف اختياري.\n' +
      '2) أثقال خفيفة للذراعين والكتف (1–3 كجم فقط): رفع جانبي للكتف، رفع فوق الكتف، ورفع ثقل للذراع (1–3 مجموعات × 8–15 تكرار، 2–3 أيام أسبوعياً مع راحة 1–2 دقيقة).\n' +
      '3) تنفس بشفاه مضمومة (شهيق 2ث / زفير 4ث) وتنفس بالحجاب الحاجز.',
    suggested_dose: '1–3 sets × 8–15 repetitions, 2–3 days/week (1–2 min rest between sets); light weights 1–3 kg.',
    safety_note: 'توقف وراجع الطبيب فوراً عند زيادة ضيق النفس أو الحرارة أو وجود دم في البلغم، أو عند الشعور بالألم أو الدوخة.',
    evidence_note: 'Bronchiectasis Physiotherapy Poster 3/3.',
    clinician_supervision_required: false,
    image_url: '/assets/aistudio/Bronchodilation3_b3c97d23.jpeg',
    media_label: 'Bronchiectasis 3 Poster — Strength & Breathing',
  },
]

const bySlug = new Map(UPLOADED_EXERCISES.map((ex) => [ex.slug, ex]))
const byTitle = new Map(
  UPLOADED_EXERCISES.flatMap((ex) => [
    [ex.title.toLowerCase(), ex] as const,
    [ex.arabicTitle.toLowerCase(), ex] as const,
  ]),
)

export function findUploadedExercise(slug?: string | null, title?: string | null): UploadedExercise | undefined {
  if (slug && bySlug.has(slug)) return bySlug.get(slug)
  if (title) {
    const normalized = title.trim().toLowerCase()
    if (byTitle.has(normalized)) return byTitle.get(normalized)
  }
  return undefined
}
