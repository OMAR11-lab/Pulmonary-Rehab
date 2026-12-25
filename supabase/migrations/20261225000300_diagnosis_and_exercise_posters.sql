-- Allow clinicians to enter any pulmonary diagnosis when registering/updating patients,
-- allow local poster asset paths in rehab_library_items.media_url,
-- and replace the exercise library with the 16 uploaded condition-specific exercise posters.

-- 1. Drop RLS policies that reference patients.diagnosis before altering column type
drop policy if exists "patients_clinician_insert_own" on public.patients;
drop policy if exists "patients_update_scoped" on public.patients;
drop policy if exists "assessments_insert_assigned" on public.clinical_assessments;

-- 2. Convert patients.diagnosis from single-value enum to validated free text
alter table public.patients
  alter column diagnosis drop default,
  alter column diagnosis type text using case
    when diagnosis::text = 'bronchial_asthma' then 'Bronchial asthma'
    else diagnosis::text
  end,
  alter column diagnosis set default 'Bronchial asthma';

update public.patients
set diagnosis = 'Bronchial asthma'
where diagnosis = 'bronchial_asthma';

alter table public.patients drop constraint if exists patients_diagnosis_non_empty;
alter table public.patients
  add constraint patients_diagnosis_non_empty check (char_length(trim(diagnosis)) > 0);

create policy "patients_clinician_insert_own" on public.patients
for insert to authenticated
with check (
  public.is_active_admin()
  or (
    public.is_active_pulmonologist()
    and assigned_clinician_id = auth.uid()
    and created_by = auth.uid()
    and char_length(trim(diagnosis)) > 0
  )
);

create policy "patients_update_scoped" on public.patients
for update to authenticated
using (public.is_active_admin() or (public.is_active_pulmonologist() and assigned_clinician_id = auth.uid()))
with check (
  public.is_active_admin()
  or (
    public.is_active_pulmonologist()
    and assigned_clinician_id = auth.uid()
    and char_length(trim(diagnosis)) > 0
  )
);

create policy "assessments_insert_assigned" on public.clinical_assessments
for insert to authenticated with check (
  public.is_active_admin()
  or (
    public.is_active_pulmonologist()
    and assessor_id = auth.uid()
    and exists (
      select 1 from public.patients p
      where p.id = patient_id and p.assigned_clinician_id = auth.uid()
    )
  )
);

create or replace function public.audit_patient_row_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_action text;
  v_id text;
  v_diag text;
begin
  if tg_op = 'INSERT' then v_action := 'patient.created'; v_id := new.id::text; v_diag := new.diagnosis;
  elsif tg_op = 'UPDATE' then v_action := 'patient.updated'; v_id := new.id::text; v_diag := new.diagnosis;
  else v_action := 'patient.deleted'; v_id := old.id::text; v_diag := old.diagnosis;
  end if;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), v_action, 'patient', v_id, jsonb_build_object('diagnosis', v_diag));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end; $$;

-- 2. Allow local /assets/ paths in rehab_library_items.media_url and sync the 16 uploaded exercise posters
alter table public.rehab_library_items drop constraint if exists rehab_library_items_media_url_check;
alter table public.rehab_library_items
  add constraint rehab_library_items_media_url_check
  check (media_url is null or media_url ~ '^(https://|/assets/)');

update public.rehab_library_items
set active = false
where slug not in (
  'asthma-1-treadmill-walking',
  'asthma-2-strength-exercises',
  'asthma-3-breathing-exercises',
  'asthma-4-chest-stretches',
  'copd-1-breathing-positioning',
  'copd-2-ward-exercises',
  'copd-3-pulmonary-rehabilitation',
  'ild-1-positioning-breathing',
  'ild-2-ward-exercises',
  'ild-3-pulmonary-rehabilitation',
  'ph-1-icu-early-mobilization',
  'ph-2-ward-stages',
  'ph-3-outpatient-program',
  'bronchiectasis-1-airway-clearance',
  'bronchiectasis-2-endurance-exercises',
  'bronchiectasis-3-strength-breathing'
);

insert into public.rehab_library_items (
  slug, title, category, summary, instructions, media_url, media_label,
  suggested_dose, safety_note, evidence_note, clinician_supervision_required, active, approved
)
values
(
  'asthma-1-treadmill-walking',
  'Asthma 1: Treadmill Walking',
  'aerobic',
  'Structured warm-up, aerobic walking phase, and cool-down with Borg dyspnea guidance (3–5/10).',
  E'1) الإحماء (5 دقائق): مشي بطيء بسرعة خفيفة ومريحة مع تنفس طبيعي.\n2) التمرين (20 دقيقة): مشي أسرع بإيقاع مريح مع الحفاظ على مقياس ضيق النفس Borg بين 3 و5 (من 0 إلى 10).\n3) التهدئة (5 دقائق): خفّف السرعة تدريجياً حتى يعود التنفس طبيعياً.\nفي البيت: مشي 30 دقيقة يومياً (5 دقائق إحماء + 20 دقيقة تمرين + 5 دقائق تهدئة).\nتنفس ببطء وانتظام أثناء المشي، واشرب ماءً قبل التمرين وبعده.',
  '/assets/aistudio/Asthma1_1b39ebd6.jpeg',
  'Asthma 1 Poster — Treadmill Walking',
  '3 sessions/week for 8 weeks (30 min/session: 5 min warm-up + 20 min brisk walk + 5 min cool-down); target Borg 3–5.',
  'توقف واستشر الطبيب إذا شعرت بصفير شديد أو دوخة أو ألم في الصدر.',
  'Asthma Unit Physiotherapy Poster 1/4.',
  true, true, true
),
(
  'asthma-2-strength-exercises',
  'Asthma 2: Strength Exercises',
  'resistance',
  'Seated neck mobility, light upper-limb weights (1–2 kg), sit-to-stand/step-up, and leg extension.',
  E'1) الرقبة (جالساً باستقامة وببطء وهدوء): ثني ← مد ← ميل ← دوران مع أخذ نفس طبيعي.\n2) الذراعان بأثقال خفيفة (1–2 كجم): دفع الكتف وثني ومد الكوع (ارفع الأثقال مع الزفير وأنزلها مع الشهيق).\n3) الجلوس والوقوف وصعود درجة: من الجلوس ← الوقوف ← صعود درجة (استخدم الدرابزين عند الحاجة واصعد ببطء وثبات).\n4) الرجلان جالساً: دفع الرجل ومد الركبة مع الحفاظ على ظهرك ملامساً للكرسي ولا تحبس نفسك.',
  '/assets/aistudio/Asthma2_f9809b24.jpeg',
  'Asthma 2 Poster — Strength Exercises',
  '3–5 sets × 8–12 repetitions, with 1 minute rest between sets.',
  'تنفس بهدوء دون حبس النفس. توقف إذا شعرت بضيق نفس أو دوخة واستشر طبيبك أو أخصائي العلاج الطبيعي.',
  'Asthma Unit Physiotherapy Poster 2/4.',
  true, true, true
),
(
  'asthma-3-breathing-exercises',
  'Asthma 3: Breathing Exercises',
  'breathing',
  'Diaphragmatic breathing, pursed-lip breathing (2s inhale / 4s exhale), and 3-ball incentive spirometer.',
  E'1) تنفس بالحجاب الحاجز: ضع يدك على بطنك، خذ شهيقاً ببطء من الأنف (البطن يرتفع)، ثم ازفر بهدوء من الفم (5 دقائق، 3–5 مرات يومياً).\n2) شفاه مضمومة: خذ شهيقاً من الأنف لمدة ثانيتين، ضم شفتيك كأنك تصفر وازفر ببطء لمدة 4 ثوانٍ (5 دقائق، 1–3 مرات يومياً).\n3) جهاز التنفس ثلاثي الكرات: ضع الفوهة في فمك وأغلق شفتيك عليها، خذ شهيقاً بطيئاً لرفع الكرات، احبس النفس 3–5 ثوانٍ ثم ازفر (5–10 مرات × 3–5 مجموعات).',
  '/assets/aistudio/Asthma3_92abc574.jpeg',
  'Asthma 3 Poster — Breathing Exercises',
  'Diaphragmatic: 5 min (3–5×/day); Pursed-lip: 5 min (1–3×/day); Incentive spirometer: 5–10 reps × 3–5 sets.',
  'توقف إذا شعرت بدوخة، وتمرّن ببطء وبهدوء. استشر أخصائي العلاج الطبيعي إذا استمر ضيق النفس.',
  'Asthma Unit Physiotherapy Poster 3/4.',
  false, true, true
),
(
  'asthma-4-chest-stretches',
  'Asthma 4: Chest Stretches',
  'flexibility',
  'Five guided thoracic and shoulder-opening stretches to reduce tension and assist breathing.',
  E'1) تشبيك اليدين وراء الظهر ورفع الذراعين (الثبات 10–30 ثانية).\n2) رفع الذراعين فوق الرأس والميل جانبياً.\n3) ميل جانبي بذراع واحدة فوق الرأس.\n4) تمرين القطة والبقرة على أربع مع التنفس ببطء (8–10 مرات).\n5) ضم لوحي الكتف لبعض (8–10 مرات).',
  '/assets/aistudio/Asthma4_5cdac0ea.jpeg',
  'Asthma 4 Poster — Chest Stretches',
  'Hold static stretches 10–30 seconds; 8–10 repetitions for dynamic movements; 3 sessions/week.',
  'تنفس بهدوء طوال التمرين، وتوقف إذا شعرت بضيق في التنفس.',
  'Asthma Unit Physiotherapy Poster 4/4.',
  false, true, true
),
(
  'copd-1-breathing-positioning',
  'COPD 1: Breathing & Positioning',
  'breathing',
  'Dyspnea-relief positioning (30–45° head-up, forward-leaning), pursed-lip/diaphragmatic breathing, and ACBT huffing.',
  E'1) رفع الرأس 30–45 درجة في السرير مع إرخاء الكتفين والرقبة والتنفس ببطء.\n2) الانحناء للأمام مستنداً على طاولة أو وسادة مع إبقاء الصدر مفتوحاً والتنفس عبر الأنف.\n3) التنفس بشفاه مضمومة: استنشق بلطف عبر الأنف لعدّتين ثم ازفر ببطء لأربع عدّات كأنك تنفخ شمعة (1–2 دقيقة).\n4) التنفس بالحجاب الحاجز: يد على الصدر ويد على البطن؛ استنشق من الأنف ليرتفع البطن وازفر ببطء (1–2 دقيقة، 4–6 أنفاس/دقيقة).\n5) النفخ القوي / ACBT عند وجود إفرازات فقط: تنفس طبيعي ← شهيق أعمق قليلاً ← نفخة أو نفختان بقوة لإخراج البلغم دون سعال عنيف.',
  '/assets/aistudio/COPD1_d8a1f1a0.jpeg',
  'COPD 1 Poster — Breathing & Positioning',
  '1–2 minutes per breathing cycle daily; use ACBT/huffing only when sputum is present.',
  'توقف واطلب المشورة عند ضيق تنفس شديد أو ألم في الصدر أو دوخة أو سعال مصحوب بدم.',
  'COPD Physiotherapy Poster 1/3.',
  false, true, true
),
(
  'copd-2-ward-exercises',
  'COPD 2: Ward Exercises',
  'resistance',
  'Low-load inpatient exercises (bridging, heel raises, sit-to-stand, marching, arm ROM, corridor walking) on O₂.',
  E'استخدم الأكسجين حسب الوصفة، اجلس منتصباً واسترح عند الحاجة:\n1) تمرين الجسر في السرير: ارفع الوركين واثبت 3–5 ثوانٍ ثم انزل وازفر (10 تكرارات × 1–2 مجموعة).\n2) رفع الكعبين ممسكاً بالكرسي للتوازن (10–12 تكرار × 1–2 مجموعة مع الزفير عند المجهود).\n3) الجلوس والوقوف ببطء وتحكم (8–10 تكرارات × 1 مجموعة).\n4) المشي في المكان مستنداً على الكرسي 30–60 ثانية (1–2 مجموعة).\n5) تمارين الكتف والكوع ببطء وبدون أوزان (8–10 تكرارات).\n6) المشي في الممر مع الأكسجين بسرعة مريحة (5–15 دقيقة على فترات عدة مرات يومياً).',
  '/assets/aistudio/COPD2_5b434c6b.jpeg',
  'COPD 2 Poster — Ward Exercises',
  '8–12 reps × 1–2 sets; corridor walk 5–15 min intervals; target SpO₂ 88–92% and Borg 3–4/10.',
  'توقف واسترح إذا وصل ضيق النفس Borg ≥ 5 أو انخفض تشبع الأكسجين عن 88% أو ظهر ألم صدر أو دوخة.',
  'COPD Physiotherapy Poster 2/3.',
  true, true, true
),
(
  'copd-3-pulmonary-rehabilitation',
  'COPD 3: Pulmonary Rehabilitation',
  'aerobic',
  'Post-discharge PR combining endurance (walk, bike, steps, arm ergometry) and light resistance (1–3 kg).',
  E'إحماء وتهدئة 5–10 دقائق (مشي خفيف وتنفس وتمدد).\nتمارين التحمل (10–20 دقيقة ثم تزداد إلى 20–30 دقيقة، Borg 3–5/10):\n1) المشي بإيقاع ثابت  2) ركوب الدراجة الثابتة  3) صعود الدرج (10–20 سم)  4) قياس الذراعين جالساً.\nتمارين المقاومة (1–3 مجموعات × 8–15 تكرار، 2–3 أيام أسبوعياً بأوزان خفيفة 1–3 كجم):\n5) ضغط الكتف والتجديف مع الزفير عند المجهود  6) حمل أوزان/أكياس خفيفة للحياة اليومية.',
  '/assets/aistudio/COPD3_cd2bf6ec.jpeg',
  'COPD 3 Poster — Pulmonary Rehabilitation',
  '2 supervised sessions/week for 6–8 weeks + home program; goal 150 min/week; Borg 3–5/10.',
  'توقف إذا شعرت بألم في الصدر أو ضيق نفس شديد. التزم بتوجيهات فريق الرعاية.',
  'COPD Physiotherapy Poster 3/3.',
  true, true, true
),
(
  'ild-1-positioning-breathing',
  'ILD 1: Positioning & Breathing',
  'breathing',
  'Safe home positioning, pursed-lip breathing, handheld fan relief, and graded bed-to-walk progression.',
  E'1) رفع الرأس 30–45 درجة لتوسيع الرئة وتسهيل التنفس (2–3 دقائق في كل مرة).\n2) الانحناء للأمام مستنداً بذراعيك على وسادة أو طاولة.\n3) التنفس بشفاه مضمومة وبإيقاع هادئ: شهيق من الأنف 2 ثانية ثم زفير ببطء 4 ثوانٍ.\n4) مروحة صغيرة على الوجه لتقليل الإحساس بضيق النفس.\nتدرّج الحركة عند الراحة فقط: تمارين سرير ← جلوس على طرف السرير ← وقوف مع دعم ← مشي قصير بسرعة مريحة (جلسات 5–15 دقيقة مع راحة طويلة).',
  '/assets/aistudio/ILD1_c9476693.jpeg',
  'ILD 1 Poster — Positioning & Breathing',
  'Short 5–15 minute sessions with long rest intervals between sessions.',
  'لا تتجاوز قدرتك — توقف واستشر طبيبك إذا شعرت بدوخة أو ألم في الصدر أو نقص شديد في الأكسجين.',
  'ILD Physiotherapy Poster 1/3.',
  false, true, true
),
(
  'ild-2-ward-exercises',
  'ILD 2: Ward Exercises',
  'resistance',
  'Short walks (1–3 min, 1:1 rest) and chair-supported strengthening with strict SpO₂ monitoring (≥90%, min 88%).',
  E'مشي قصير 1–3 دقائق ثم راحة مساوية (1:1)، والمجموع 5–15 دقيقة للجلسة مع استخدام الأكسجين حسب تعليمات طبيبك:\n1) الجلوس والوقوف من حافة الكرسي ببطء (8–10 مرات).\n2) رفع الكعبين ممسكاً بالكرسي (10–15 مرة).\n3) إبعاد الورك للخارج ممسكاً بالكرسي (8–10 مرات لكل ساق).\n4) مد الورك للخلف ممسكاً بالكرسي (8–10 مرات لكل ساق).\n5) تمارين الذراعين للأمام وللجانب بدون أوزان أو بأوزان خفيفة 0.5–1 كجم (8–10 مرات).',
  '/assets/aistudio/ILD2_9b3e48b5.jpeg',
  'ILD 2 Poster — Ward Exercises',
  '5–15 min total; SpO₂ target ≥ 90% (minimum 88% with prescribed oxygen).',
  'ضبط الأكسجين حسب الهدف (≥90% وحد أدنى 88%). توقف عند الحاجة للراحة أو تعديل الأكسجين.',
  'ILD Physiotherapy Poster 2/3.',
  true, true, true
),
(
  'ild-3-pulmonary-rehabilitation',
  'ILD 3: Pulmonary Rehabilitation',
  'aerobic',
  'Outpatient ILD rehabilitation: warm-up/stretches, endurance (walk/bike/stairs), and resistance (1–3 sets × 8–15).',
  E'1) إحماء وتهدئة وإطالات 5–10 دقائق.\n2) تمارين التحمل (مشي، دراجة ثابتة، صعود درجة): 10–15 دقيقة ثم تزداد إلى 20–30 دقيقة مع استهداف ضيق النفس Borg 3–5 من 10.\n3) تمارين المقاومة (شريط مقاومة، عضلات الساقين والذراعين): 1–3 مجموعات × 8–15 تكرار 2–3 أيام أسبوعياً.\nالاستمرارية المستهدفة: 150 دقيقة أسبوعياً (جلستان بإشراف أسبوعياً لمدة 6–8 أسابيع).',
  '/assets/aistudio/ILD3_e87b4bb7.jpeg',
  'ILD 3 Poster — Pulmonary Rehabilitation',
  '2 supervised sessions/week for 6–8 weeks; 150 min/week target; Borg 3–5/10.',
  'تدرّج حسب التحمل — توقف أو خفّف عند تجاوز Borg 5 أو عند ألم الصدر أو الدوخة الشديدة أو نقص الأكسجين.',
  'ILD Physiotherapy Poster 3/3.',
  true, true, true
),
(
  'ph-1-icu-early-mobilization',
  'PH 1: ICU & Early Mobilization',
  'aerobic',
  'Careful early ICU mobilization avoiding flat lying and strictly forbidding Valsalva breath-holding.',
  E'1) رفع الرأس 30–45 درجة وتجنب الاستلقاء المسطح.\n2) مضخات الكاحل: ثني ومد القدم للأعلى والأسفل ببطء وانتظام.\n3) تمارين سلبية ثم بمساعدة ثم نشطة في السرير حسب القدرة والتحمل.\n4) جلوس على طرف السرير ثم وقوف ببطء مع الدعم وبمساعدة الفريق ومراقبة الدوخة.\n5) ازفر أثناء المجهود — ممنوع حبس النفس (Valsalva) لأنه يرفع الضغط داخل الصدر ويقلل العائد الوريدي.\n6) جلسات 5–10 دقائق مرة أو مرتين يومياً.',
  '/assets/aistudio/PH1_f1a732b5.jpeg',
  'PH 1 Poster — ICU & Early Mobilization',
  '5–10 minutes per session, 1–2 times daily under critical care supervision.',
  'ممنوع حبس النفس (Valsalva). أوقف فوراً عند الألم أو الدوخة أو ضيق النفس وأخبر الفريق الطبي.',
  'PHTN Physiotherapy Poster 1/3.',
  true, true, true
),
(
  'ph-2-ward-stages',
  'PH 2: Ward Stages',
  'aerobic',
  'Three-stage inpatient progression from bedside stabilization to pre-discharge supervised walking and stairs.',
  E'1) مرحلة الاستقرار: تنفس ببطء واسترخاء، مضخات الكاحل، وجلوس خارج السرير 5–10 دقائق (Borg حتى 3).\n2) مرحلة النشاط المبكر: أنشطة يومية جالساً (غسل وأكل)، ومشي 50–100 متر مع الراحة عند الحاجة لمدة 5–15 دقيقة (Borg 3–4).\n3) مرحلة قبل الخروج: صعود ونزول سلم بمساعدة طاقم التمريض ومشي أطول بوتيرة ثابتة 10–20 دقيقة (Borg 3–4) مع ثبات العلامات الحيوية.',
  '/assets/aistudio/PH2_b3f6c6dc.jpeg',
  'PH 2 Poster — Ward Stages',
  '5–20 min across progressive ward stages; Borg 3–4/10; keep SpO₂ ≥ 90%.',
  'التمارين تحت إشراف الطاقم الطبي مع مراقبة النبض والضغط. توقف أو راجع الطاقم إذا انخفض تشبع الأكسجين عن 90% أو ظهر ضيق شديد أو دوخة أو ألم صدر.',
  'PHN Physiotherapy Poster 2/3.',
  true, true, true
),
(
  'ph-3-outpatient-program',
  'PH 3: Outpatient Program',
  'aerobic',
  'Supervised 8–12 week outpatient PH rehabilitation with light resistance (no breath-hold) and strict stop criteria.',
  E'1) إحماء وتهدئة: إطالات لطيفة قبل البدء، تنفس عميق وبطيء، وتهدئة واسترخاء.\n2) مقاومة خفيفة جداً (أوزان خفيفة أو شريط مقاومة): 10–15 تكرار مع تنفس طبيعي دون حبس النفس.\n3) مشي أو دراجة ثابتة أو صعود درجة: تحمّل 5–15 دقيقة بشدة خفيفة إلى متوسطة.\n4) التدرج تحت إشراف الفريق الطبي: 1–2 جلسة بإشراف أسبوعياً لمدة 8–12 أسبوعاً مع متابعة النبض والأكسجين.',
  '/assets/aistudio/PH3_e35422d2.jpeg',
  'PH 3 Poster — Outpatient Program',
  '1–2 supervised sessions/week for 8–12 weeks; 5–15 min aerobic + 10–15 reps very light resistance.',
  'توقف فوراً عند: ضغط انقباضي < 90 ملم زئبق، تشبع < 85% رغم الأكسجين، ألم صدر، أو إغماء.',
  'PHTN Outpatient Physiotherapy Poster 3/3.',
  true, true, true
),
(
  'bronchiectasis-1-airway-clearance',
  'Bronchiectasis 1: Airway Clearance',
  'specialist_airway_clearance',
  'ACBT (quiet breathing, deep breath, huffing), PEP positive expiratory pressure device, effective cough, and guided drainage.',
  E'1) دورة التنفس النشطة (ACBT): تنفس هادئ 1–2 دقيقة ← شهيق عميق ببطء ← نفخ قوي Huff من الفم المفتوح (كرر الدورة 3–5 مرات ثم أكمل بالنفخ والكحة).\n2) جهاز الضغط الزفيري الإيجابي (PEP): ضع الفوهة وأحكم إغلاق الشفتين، ازفر ببطء ضد المقاومة لمدة 3–5 ثوانٍ (كرر 10–20 مرة ثم نفخ قوي وكحة).\n3) كحة فعالة قصيرة ومتكررة بعد النفخ لإخراج البلغم ثم استرح وتنفس بهدوء.\n4) وضعيات تصريف حسب مكان الإصابة بتوجيه أخصائي العلاج الطبيعي فقط.',
  '/assets/aistudio/Bronchodilation1_7eaafb39.jpeg',
  'Bronchiectasis 1 Poster — Airway Clearance',
  '1–2 times daily (longer sessions when sputum volume increases).',
  'لا تختر وضعية التصريف بنفسك — يحددها الأخصائي حسب الأشعة ومكان تجمع البلغم. لا يغني عن استشارة الطبيب.',
  'Bronchiectasis Physiotherapy Poster 1/3.',
  true, true, true
),
(
  'bronchiectasis-2-endurance-exercises',
  'Bronchiectasis 2: Endurance Exercises',
  'aerobic',
  'Gradual brisk walking or stationary cycling progressing from 10–15 to 20–30 minutes (150 min/week goal).',
  E'إحماء 5 دقائق (مشي بطيء + تمارين تمدد خفيفة) ← مشي سريع أو دراجة ثابتة 10–15 دقيقة في البداية، وزد 5 دقائق كل أسبوع حسب تحملك حتى 20–30 دقيقة ← تهدئة 5 دقائق (تنفس بطيء واسترخاء).\nحافظ على مقياس ضيق النفس Borg بين 3 و5 من 10.\nالهدف الأسبوعي: 150 دقيقة نشاط موزعة على 5 أيام أو أكثر (مثل 30 دقيقة يومياً).',
  '/assets/aistudio/Bronchodilation2_92003d4e.jpeg',
  'Bronchiectasis 2 Poster — Endurance Exercises',
  'Start 10–15 min, increase +5 min/week up to 20–30 min; target 150 min/week over ≥5 days; Borg 3–5/10.',
  'توقف وخفف التمرين إذا تجاوز ضيق النفس 5 من 10، وأخبر فريقك الطبي إذا لاحظت زيادة في السعال أو البلغم أو ضيق النفس.',
  'Bronchiectasis Physiotherapy Poster 2/3.',
  false, true, true
),
(
  'bronchiectasis-3-strength-breathing',
  'Bronchiectasis 3: Strength & Breathing',
  'resistance',
  'Functional lower-limb work, light arm/shoulder weights (1–3 kg), and combined pursed-lip and diaphragmatic breathing.',
  E'1) تمارين الجزء السفلي: الجلوس والوقوف، صعود درجة منخفضة بتبادل القدمين، رفع الكعبين ممسكاً بالكرسي، ومشي خفيف اختياري.\n2) أثقال خفيفة للذراعين والكتف (1–3 كجم فقط): رفع جانبي للكتف، رفع فوق الكتف، ورفع ثقل للذراع (1–3 مجموعات × 8–15 تكرار، 2–3 أيام أسبوعياً مع راحة 1–2 دقيقة).\n3) تنفس بشفاه مضمومة (شهيق 2ث / زفير 4ث) وتنفس بالحجاب الحاجز.',
  '/assets/aistudio/Bronchodilation3_b3c97d23.jpeg',
  'Bronchiectasis 3 Poster — Strength & Breathing',
  '1–3 sets × 8–15 repetitions, 2–3 days/week (1–2 min rest between sets); light weights 1–3 kg.',
  'توقف وراجع الطبيب فوراً عند زيادة ضيق النفس أو الحرارة أو وجود دم في البلغم، أو عند الشعور بالألم أو الدوخة.',
  'Bronchiectasis Physiotherapy Poster 3/3.',
  false, true, true
)
on conflict (slug) do update set
  title = excluded.title,
  category = excluded.category,
  summary = excluded.summary,
  instructions = excluded.instructions,
  media_url = excluded.media_url,
  media_label = excluded.media_label,
  suggested_dose = excluded.suggested_dose,
  safety_note = excluded.safety_note,
  evidence_note = excluded.evidence_note,
  clinician_supervision_required = excluded.clinician_supervision_required,
  active = true,
  approved = true;
