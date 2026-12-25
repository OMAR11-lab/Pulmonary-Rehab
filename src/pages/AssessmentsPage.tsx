import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Activity, ClipboardList, Eye, FileText, Plus, Save, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'

type Patient = { id: string; full_name: string; date_of_birth: string | null; sex: string | null; phone: string | null }
type JsonObj = Record<string, unknown>
type Assessment = {
  id: string
  patient_id: string
  assessment_type: string
  assessment_date: string
  mmrc_score: number | null
  act_score: number | null
  hads_anxiety: number | null
  hads_depression: number | null
  clinical_history: JsonObj
  clinical_examination: JsonObj
  six_mwt: JsonObj
  spirometry: JsonObj
  anthropometry: JsonObj
  clinical_notes: string | null
}

const displayMetric = (value: unknown): string | number => (typeof value === 'string' && value.trim() !== '') || typeof value === 'number' ? value : '—'

function getNested(obj: unknown, ...keys: string[]): unknown {
  let cur: unknown = obj
  for (const key of keys) {
    if (!cur || typeof cur !== 'object') return undefined
    cur = (cur as Record<string, unknown>)[key]
  }
  return cur
}

function calcAge(dob: string | null | undefined): string {
  if (!dob) return '—'
  const birth = new Date(`${dob}T00:00:00`)
  if (Number.isNaN(birth.getTime())) return '—'
  const today = new Date()
  let age = today.getFullYear() - birth.getFullYear()
  const m = today.getMonth() - birth.getMonth()
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age -= 1
  return `${age} yrs`
}

const eq5dOptions = [
  { value: '', label: 'Not recorded' },
  { value: '1', label: '1 – No problems' },
  { value: '2', label: '2 – Slight problems' },
  { value: '3', label: '3 – Moderate problems' },
  { value: '4', label: '4 – Severe problems' },
  { value: '5', label: '5 – Unable to perform / extreme problems' },
]

const empty = {
  patient_id: '', assessment_type: 'baseline', assessment_date: new Date().toISOString().slice(0, 10), file_no: '',
  history: '', smoking_history: '', comorbidities: '', medications: '', exacerbations: '', examination: '',
  eligibility: 'pending', eligibility_notes: '', eligibility_age: 'not_assessed', eligibility_controlled: 'not_assessed', eligibility_no_exacerbation: 'not_assessed', eligibility_symptoms: 'not_assessed', eligibility_willing: 'not_assessed', eligibility_alternative_resp: 'not_assessed', eligibility_cardiovascular_msk: 'not_assessed', eligibility_cognitive: 'not_assessed', eligibility_recent_rehab: 'not_assessed', eligibility_pregnancy: 'not_assessed', mmrc_score: '', act_score: '',
  // 1. Functional capacity: 6MWD + Sit-to-stand
  walk_distance_m: '', walk_hr_pre: '', walk_hr_post: '', walk_spo2_pre: '', walk_spo2_post: '', walk_borg_pre: '', walk_borg_post: '', walk_observations: '',
  sts_performed: false, sts_reps_1min: '', sts_spo2_pre: '', sts_spo2_post: '',
  // 2. Spirometry & pulmonary function
  fev1_l: '', fev1_percent: '', fvc_l: '', fvc_percent: '', fev1_fvc: '', mef_25_75: '', pef: '', rv: '', tlc: '',
  dlco_percent: '', kco: '', feno: '',
  // 3. Incremental Shuttle Walk Test (ISWT)
  iswt_distance_m: '', iswt_hr_pre: '', iswt_hr_post: '', iswt_spo2_pre: '', iswt_spo2_post: '', iswt_spo2_nadir: '',
  iswt_borg_dyspnea: '', iswt_borg_leg_fatigue: '', iswt_final_level: '', iswt_reason_to_stop: '',
  // 4. Health-related quality of life (EQ-5D-5L & EQ VAS)
  eq_mobility: '', eq_self_care: '', eq_usual_activities: '', eq_pain_discomfort: '', eq_anxiety_depression: '', eq_vas: '',
  // Anthropometry & HADS
  height_cm: '', weight_kg: '', bmi: '', hads_anxiety: '', hads_depression: '',
  education_asthma: false, education_medication: false, education_inhaler: false, education_triggers: false, education_smoking: false, education_self_management: false, education_psychological: false,
  notes: '',
}
type FormState = typeof empty

const FORM_PDF_URL = '/assets/aistudio/Chest_Unit_Form_1_Resident_Assessment_EQ5D5L_897ba4f3.pdf'

export function AssessmentsPage() {
  const { user } = useAuth()
  const [patients, setPatients] = useState<Patient[]>([])
  const [records, setRecords] = useState<Assessment[]>([])
  const [form, setForm] = useState<FormState>(empty)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [viewing, setViewing] = useState<Assessment | null>(null)

  async function load() {
    if (!supabase) return
    setLoading(true)
    const [p, a] = await Promise.all([
      supabase.from('patients').select('id,full_name,date_of_birth,sex,phone').order('full_name'),
      supabase.from('clinical_assessments').select('id,patient_id,assessment_type,assessment_date,mmrc_score,act_score,hads_anxiety,hads_depression,clinical_history,clinical_examination,six_mwt,spirometry,anthropometry,clinical_notes').order('assessment_date', { ascending: false }).limit(150),
    ])
    if (p.error) setError(p.error.message); else setPatients((p.data ?? []) as Patient[])
    if (a.error) setError(a.error.message); else setRecords((a.data ?? []) as Assessment[])
    setLoading(false)
  }
  useEffect(() => { void load() }, [])

  const selectedPatient = useMemo(() => patients.find(p => p.id === form.patient_id), [patients, form.patient_id])
  const patientMap = useMemo(() => new Map(patients.map(p => [p.id, p])), [patients])
  const patientName = (id: string) => patientMap.get(id)?.full_name ?? 'Patient'

  const fiveDigitProfile = useMemo(() => {
    const dims = [form.eq_mobility, form.eq_self_care, form.eq_usual_activities, form.eq_pain_discomfort, form.eq_anxiety_depression]
    return dims.every(Boolean) ? dims.join('') : ''
  }, [form.eq_mobility, form.eq_self_care, form.eq_usual_activities, form.eq_pain_discomfort, form.eq_anxiety_depression])

  function update<K extends keyof FormState>(key: K, value: FormState[K]) { setForm(prev => ({ ...prev, [key]: value })) }
  function numberOrNull(value: string) { return value.trim() === '' ? null : Number(value) }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !user) return
    setSaving(true); setError(''); setNotice('')
    const calculatedBmi = form.height_cm && form.weight_kg ? Number((Number(form.weight_kg) / ((Number(form.height_cm) / 100) ** 2)).toFixed(1)) : null
    const payload = {
      patient_id: form.patient_id,
      assessment_type: form.assessment_type,
      assessment_date: form.assessment_date,
      assessor_id: user.id,
      clinical_history: {
        file_no: form.file_no.trim() || null,
        history: form.history,
        smoking_history: form.smoking_history,
        comorbidities: form.comorbidities,
        medications: form.medications,
        exacerbations: form.exacerbations,
      },
      clinical_examination: {
        findings: form.examination,
        eq5d5l: {
          mobility: numberOrNull(form.eq_mobility),
          self_care: numberOrNull(form.eq_self_care),
          usual_activities: numberOrNull(form.eq_usual_activities),
          pain_discomfort: numberOrNull(form.eq_pain_discomfort),
          anxiety_depression: numberOrNull(form.eq_anxiety_depression),
          five_digit_profile: fiveDigitProfile || null,
          eq_vas: numberOrNull(form.eq_vas),
        },
      },
      eligibility_review: {
        clinician_status: form.eligibility,
        notes: form.eligibility_notes,
        criteria: {
          age_18_or_older: form.eligibility_age,
          controlled_asthma: form.eligibility_controlled,
          no_exacerbation_in_preceding_4_weeks: form.eligibility_no_exacerbation,
          persistent_symptoms: form.eligibility_symptoms,
          willing_to_participate: form.eligibility_willing,
          significant_alternative_respiratory_disease: form.eligibility_alternative_resp,
          unstable_cardiovascular_or_musculoskeletal_condition: form.eligibility_cardiovascular_msk,
          severe_cognitive_impairment: form.eligibility_cognitive,
          recent_structured_rehabilitation: form.eligibility_recent_rehab,
          pregnancy: form.eligibility_pregnancy,
        },
      },
      mmrc_score: numberOrNull(form.mmrc_score),
      act_score: numberOrNull(form.act_score),
      six_mwt: {
        distance_m: numberOrNull(form.walk_distance_m),
        heart_rate_pre_bpm: numberOrNull(form.walk_hr_pre),
        heart_rate_post_bpm: numberOrNull(form.walk_hr_post),
        spo2_pre_percent: numberOrNull(form.walk_spo2_pre),
        spo2_post_percent: numberOrNull(form.walk_spo2_post),
        borg_dyspnea: numberOrNull(form.walk_borg_post) ?? numberOrNull(form.walk_borg_pre),
        borg_dyspnea_pre: numberOrNull(form.walk_borg_pre),
        borg_dyspnea_post: numberOrNull(form.walk_borg_post),
        observations: form.walk_observations,
        sit_to_stand: {
          performed: form.sts_performed || form.sts_reps_1min.trim() !== '',
          reps_1min: numberOrNull(form.sts_reps_1min),
          spo2_pre_percent: numberOrNull(form.sts_spo2_pre),
          spo2_post_percent: numberOrNull(form.sts_spo2_post),
        },
        iswt: {
          distance_m: numberOrNull(form.iswt_distance_m),
          heart_rate_pre_bpm: numberOrNull(form.iswt_hr_pre),
          heart_rate_post_bpm: numberOrNull(form.iswt_hr_post),
          spo2_pre_percent: numberOrNull(form.iswt_spo2_pre),
          spo2_post_percent: numberOrNull(form.iswt_spo2_post),
          spo2_nadir_percent: numberOrNull(form.iswt_spo2_nadir),
          borg_dyspnea: numberOrNull(form.iswt_borg_dyspnea),
          borg_leg_fatigue: numberOrNull(form.iswt_borg_leg_fatigue),
          final_level: numberOrNull(form.iswt_final_level),
          reason_to_stop: form.iswt_reason_to_stop.trim() || null,
        },
      },
      spirometry: {
        fev1_l: numberOrNull(form.fev1_l),
        fev1_percent_predicted: numberOrNull(form.fev1_percent),
        fvc_l: numberOrNull(form.fvc_l),
        fvc_percent_predicted: numberOrNull(form.fvc_percent),
        fev1_fvc_percent: numberOrNull(form.fev1_fvc),
        mef_25_75_l_s: numberOrNull(form.mef_25_75),
        pef: numberOrNull(form.pef),
        rv: numberOrNull(form.rv),
        tlc: numberOrNull(form.tlc),
        dlco_percent_predicted: numberOrNull(form.dlco_percent),
        kco: numberOrNull(form.kco),
        feno: numberOrNull(form.feno),
      },
      anthropometry: { height_cm: numberOrNull(form.height_cm), weight_kg: numberOrNull(form.weight_kg), bmi: numberOrNull(form.bmi) ?? calculatedBmi },
      hads_anxiety: numberOrNull(form.hads_anxiety),
      hads_depression: numberOrNull(form.hads_depression),
      education_delivered: {
        asthma: form.education_asthma,
        medication_adherence: form.education_medication,
        inhaler_technique: form.education_inhaler,
        trigger_avoidance: form.education_triggers,
        smoking_cessation: form.education_smoking,
        symptom_self_management: form.education_self_management,
        psychological_support: form.education_psychological,
      },
      clinical_notes: form.notes.trim() || null,
    }
    const { error: saveError } = await supabase.from('clinical_assessments').insert(payload)
    if (saveError) setError(saveError.message)
    else {
      setNotice('Assessment saved. Review the recorded findings clinically; no automated eligibility decision has been made.')
      setForm({ ...empty, patient_id: form.patient_id, file_no: form.file_no, assessment_type: form.assessment_type === 'baseline' ? 'interim' : form.assessment_type })
      setShowForm(false)
      await load()
    }
    setSaving(false)
  }

  return <div className="content-page">
    <div className="page-intro-row">
      <div>
        <h2>Clinical assessments</h2>
        <p>Asthma Unit patient assessment: functional capacity, pulmonary function, ISWT, and EQ-5D-5L quality of life.</p>
      </div>
      <div className="report-actions">
        <a className="secondary-button" href={FORM_PDF_URL} target="_blank" rel="noreferrer"><FileText size={16} /> Printable PDF form</a>
        <button className="primary-button" onClick={() => setShowForm(true)} disabled={!patients.length}><Plus size={17} /> New assessment</button>
      </div>
    </div>

    <div className="clinical-note"><Activity size={17} /><div><strong>Clinical record only</strong><span>Eligibility, interpretation and exercise clearance remain decisions for the treating clinician. The app does not diagnose, prescribe or automatically clear a patient for exercise.</span></div></div>
    {notice && <div className="success-banner">{notice}</div>}{error && <div className="form-error page-error">{error}</div>}

    <div className="assessment-list">
      {loading ? <div className="table-empty">Loading assessments…</div>
        : records.length === 0 ? <div className="empty-state"><ClipboardList size={30} /><strong>No assessments recorded yet</strong><span>Create a baseline assessment after registering an asthma patient.</span></div>
          : records.map(record => {
            const fileNo = getNested(record.clinical_history, 'file_no')
            const stsReps = getNested(record.six_mwt, 'sit_to_stand', 'reps_1min')
            const iswtDist = getNested(record.six_mwt, 'iswt', 'distance_m')
            const eqProfile = getNested(record.clinical_examination, 'eq5d5l', 'five_digit_profile')
            const eqVas = getNested(record.clinical_examination, 'eq5d5l', 'eq_vas')
            return <article className="assessment-card" key={record.id}>
              <div className="assessment-card-head">
                <div>
                  <span className="form-kicker">{record.assessment_type.replaceAll('_', ' ')}{fileNo ? ` · File No. ${String(fileNo)}` : ''}</span>
                  <h3>{patientName(record.patient_id)}</h3>
                  <span className="assessment-date">{new Date(record.assessment_date).toLocaleDateString()}</span>
                </div>
                <div className="table-link-cell">
                  <span className="role-tag">Bronchial asthma</span>
                  <button type="button" className="table-link-button" onClick={() => setViewing(record)}><Eye size={14} /> View details</button>
                </div>
              </div>
              <div className="assessment-metrics">
                {([
                  ['6MWD', record.six_mwt?.distance_m == null ? '—' : `${displayMetric(record.six_mwt.distance_m)} m`],
                  ['1-min STS', stsReps == null ? '—' : `${displayMetric(stsReps)} reps`],
                  ['ISWT', iswtDist == null ? '—' : `${displayMetric(iswtDist)} m`],
                  ['FEV₁ (% pred)', record.spirometry?.fev1_percent_predicted == null ? '—' : `${displayMetric(record.spirometry.fev1_percent_predicted)}%`],
                  ['EQ-5D-5L', eqProfile],
                  ['EQ VAS', eqVas == null ? '—' : `${displayMetric(eqVas)} / 100`],
                  ['mMRC', record.mmrc_score],
                  ['ACT', record.act_score],
                  ['BMI', record.anthropometry?.bmi],
                ] as [string, unknown][]).map(([label, value]) => <div key={label}><span>{label}</span><strong>{displayMetric(value)}</strong></div>)}
              </div>
            </article>
          })}
    </div>

    {viewing && (() => {
      const p = patientMap.get(viewing.patient_id)
      const fileNo = getNested(viewing.clinical_history, 'file_no')
      const sts = getNested(viewing.six_mwt, 'sit_to_stand') as JsonObj | undefined
      const iswt = getNested(viewing.six_mwt, 'iswt') as JsonObj | undefined
      const eq = getNested(viewing.clinical_examination, 'eq5d5l') as JsonObj | undefined
      return <div className="modal-backdrop" onClick={() => setViewing(null)}>
        <section className="modal-card assessment-modal" onClick={e => e.stopPropagation()}>
          <div className="modal-header">
            <div>
              <span className="form-kicker">ASTHMA UNIT — PATIENT ASSESSMENT · {viewing.assessment_type.replaceAll('_', ' ')}</span>
              <h3>{p?.full_name || 'Patient'}</h3>
            </div>
            <button type="button" className="icon-button" onClick={() => setViewing(null)} aria-label="Close"><X size={18} /></button>
          </div>
          <div className="patient-detail-grid">
            <div><span>File No.</span><strong>{displayMetric(fileNo)}</strong></div>
            <div><span>Age / Sex</span><strong>{calcAge(p?.date_of_birth)} / {p?.sex ? p.sex.replace('_', ' ') : 'Not recorded'}</strong></div>
            <div><span>Assessment Date</span><strong>{new Date(viewing.assessment_date).toLocaleDateString()}</strong></div>
            <div><span>mMRC / ACT</span><strong>mMRC {displayMetric(viewing.mmrc_score)} · ACT {displayMetric(viewing.act_score)}</strong></div>
          </div>

          <div className="assessment-detail-section">
            <h4>1. Functional capacity</h4>
            <div className="patient-detail-grid">
              <div><span>6MWD Distance</span><strong>{displayMetric(viewing.six_mwt?.distance_m)} m</strong></div>
              <div><span>6MWD HR (pre / post)</span><strong>{displayMetric(viewing.six_mwt?.heart_rate_pre_bpm)} / {displayMetric(viewing.six_mwt?.heart_rate_post_bpm)} bpm</strong></div>
              <div><span>6MWD SpO₂ (pre / post)</span><strong>{displayMetric(viewing.six_mwt?.spo2_pre_percent)}% / {displayMetric(viewing.six_mwt?.spo2_post_percent)}%</strong></div>
              <div><span>6MWD Borg Dyspnea (pre / post)</span><strong>{displayMetric(viewing.six_mwt?.borg_dyspnea_pre ?? viewing.six_mwt?.borg_dyspnea)} / {displayMetric(viewing.six_mwt?.borg_dyspnea_post ?? viewing.six_mwt?.borg_dyspnea)}</strong></div>
              <div><span>1-min Sit-to-stand</span><strong>{displayMetric(sts?.reps_1min)} reps</strong></div>
              <div><span>Sit-to-stand SpO₂ (pre → post)</span><strong>{displayMetric(sts?.spo2_pre_percent)}% → {displayMetric(sts?.spo2_post_percent)}%</strong></div>
            </div>
          </div>

          <div className="assessment-detail-section">
            <h4>2. Spirometry &amp; pulmonary function</h4>
            <div className="patient-detail-grid">
              <div><span>FEV₁ (% predicted / L)</span><strong>{displayMetric(viewing.spirometry?.fev1_percent_predicted)}% ({displayMetric(viewing.spirometry?.fev1_l)} L)</strong></div>
              <div><span>FVC (% predicted / L)</span><strong>{displayMetric(viewing.spirometry?.fvc_percent_predicted)}% ({displayMetric(viewing.spirometry?.fvc_l)} L)</strong></div>
              <div><span>FEV₁/FVC (%)</span><strong>{displayMetric(viewing.spirometry?.fev1_fvc_percent)}%</strong></div>
              <div><span>PEF</span><strong>{displayMetric(viewing.spirometry?.pef)}</strong></div>
              <div><span>RV / TLC</span><strong>{displayMetric(viewing.spirometry?.rv)} / {displayMetric(viewing.spirometry?.tlc)}</strong></div>
              <div><span>DLCO (% pred) / KCO / FeNO</span><strong>{displayMetric(viewing.spirometry?.dlco_percent_predicted)}% / {displayMetric(viewing.spirometry?.kco)} / {displayMetric(viewing.spirometry?.feno)}</strong></div>
            </div>
          </div>

          <div className="assessment-detail-section">
            <h4>3. Incremental shuttle walk test (ISWT)</h4>
            <div className="patient-detail-grid">
              <div><span>Distance</span><strong>{displayMetric(iswt?.distance_m)} m</strong></div>
              <div><span>HR (pre / post)</span><strong>{displayMetric(iswt?.heart_rate_pre_bpm)} / {displayMetric(iswt?.heart_rate_post_bpm)} bpm</strong></div>
              <div><span>SpO₂ (pre / post / nadir)</span><strong>{displayMetric(iswt?.spo2_pre_percent)}% / {displayMetric(iswt?.spo2_post_percent)}% / {displayMetric(iswt?.spo2_nadir_percent)}%</strong></div>
              <div><span>Borg dyspnea / leg fatigue</span><strong>{displayMetric(iswt?.borg_dyspnea)} / {displayMetric(iswt?.borg_leg_fatigue)}</strong></div>
              <div><span>Final level</span><strong>{displayMetric(iswt?.final_level)} / 12</strong></div>
              <div><span>Reason to stop</span><strong>{displayMetric(iswt?.reason_to_stop)}</strong></div>
            </div>
          </div>

          <div className="assessment-detail-section">
            <h4>4. Health-related quality of life (EQ-5D-5L)</h4>
            <div className="patient-detail-grid">
              <div><span>Mobility</span><strong>Level {displayMetric(eq?.mobility)}</strong></div>
              <div><span>Self-care</span><strong>Level {displayMetric(eq?.self_care)}</strong></div>
              <div><span>Usual activities</span><strong>Level {displayMetric(eq?.usual_activities)}</strong></div>
              <div><span>Pain/discomfort</span><strong>Level {displayMetric(eq?.pain_discomfort)}</strong></div>
              <div><span>Anxiety/depression</span><strong>Level {displayMetric(eq?.anxiety_depression)}</strong></div>
              <div><span>Five-digit profile / EQ VAS</span><strong>{displayMetric(eq?.five_digit_profile)} · {displayMetric(eq?.eq_vas)} / 100</strong></div>
            </div>
          </div>

          {viewing.clinical_notes && <div className="assessment-detail-section"><h4>Clinical notes</h4><p className="field-note">{viewing.clinical_notes}</p></div>}
          <div className="modal-actions"><button type="button" className="primary-button" onClick={() => setViewing(null)}>Close</button></div>
        </section>
      </div>
    })()}

    {showForm && <div className="modal-backdrop" onClick={() => setShowForm(false)}><section className="modal-card assessment-modal" onClick={e => e.stopPropagation()}><div className="modal-header"><div><span className="form-kicker">ASTHMA UNIT — PATIENT ASSESSMENT</span><h3>New clinical assessment</h3></div><button type="button" className="icon-button" onClick={() => setShowForm(false)} aria-label="Close"><X size={18} /></button></div>
      <form className="modal-form assessment-form" onSubmit={save}>
        <div className="form-section-label">Patient &amp; assessment details</div>
        <label>Patient<select required value={form.patient_id} onChange={e => update('patient_id', e.target.value)}><option value="">Select assigned patient</option>{patients.map(p => <option key={p.id} value={p.id}>{p.full_name} · DOB {p.date_of_birth ?? '—'}</option>)}</select></label>
        <label>File No.<input value={form.file_no} onChange={e => update('file_no', e.target.value)} placeholder="Chest Unit File No." /></label>
        {selectedPatient && <p className="field-note span-two">Age / Sex: {calcAge(selectedPatient.date_of_birth)} / {selectedPatient.sex ? selectedPatient.sex.replace('_', ' ') : 'Not recorded'} · Diagnosis: Bronchial asthma</p>}
        <label>Assessment stage<select value={form.assessment_type} onChange={e => update('assessment_type', e.target.value)}><option value="baseline">Baseline</option><option value="interim">Interim</option><option value="post_program">Post-program</option><option value="follow_up">Follow-up</option></select></label>
        <label>Assessment date<input type="date" required value={form.assessment_date} onChange={e => update('assessment_date', e.target.value)} /></label>

        <div className="form-section-label">1. Functional capacity — 6MWD &amp; Sit-to-stand</div>
        <label>6MWD Distance (m)<input type="number" min="0" step="0.1" value={form.walk_distance_m} onChange={e => update('walk_distance_m', e.target.value)} /></label>
        <label className="check-inline-label"><input type="checkbox" checked={form.sts_performed} onChange={e => update('sts_performed', e.target.checked)} /> 1-min Sit-to-stand performed</label>
        <label>6MWD HR pre (bpm)<input type="number" min="0" value={form.walk_hr_pre} onChange={e => update('walk_hr_pre', e.target.value)} /></label>
        <label>6MWD HR post (bpm)<input type="number" min="0" value={form.walk_hr_post} onChange={e => update('walk_hr_post', e.target.value)} /></label>
        <label>6MWD SpO₂ pre (%)<input type="number" min="0" max="100" step="0.1" value={form.walk_spo2_pre} onChange={e => update('walk_spo2_pre', e.target.value)} /></label>
        <label>6MWD SpO₂ post (%)<input type="number" min="0" max="100" step="0.1" value={form.walk_spo2_post} onChange={e => update('walk_spo2_post', e.target.value)} /></label>
        <label>6MWD Borg dyspnea pre (0–10)<input type="number" min="0" max="10" step="0.5" value={form.walk_borg_pre} onChange={e => update('walk_borg_pre', e.target.value)} /></label>
        <label>6MWD Borg dyspnea post (0–10)<input type="number" min="0" max="10" step="0.5" value={form.walk_borg_post} onChange={e => update('walk_borg_post', e.target.value)} /></label>
        <label>Sit-to-stand 1-min (repetitions)<input type="number" min="0" value={form.sts_reps_1min} onChange={e => update('sts_reps_1min', e.target.value)} /></label>
        <div className="inline-pair">
          <label>STS SpO₂ pre (%)<input type="number" min="0" max="100" step="0.1" value={form.sts_spo2_pre} onChange={e => update('sts_spo2_pre', e.target.value)} /></label>
          <label>STS SpO₂ post (%)<input type="number" min="0" max="100" step="0.1" value={form.sts_spo2_post} onChange={e => update('sts_spo2_post', e.target.value)} /></label>
        </div>
        <label className="span-two">6MWD / Functional capacity observations<textarea rows={2} value={form.walk_observations} onChange={e => update('walk_observations', e.target.value)} /></label>

        <div className="form-section-label">2. Spirometry &amp; pulmonary function (record values from report)</div>
        <label>FEV₁ (% predicted)<input type="number" min="0" step="0.1" value={form.fev1_percent} onChange={e => update('fev1_percent', e.target.value)} /></label>
        <label>FVC (% predicted)<input type="number" min="0" step="0.1" value={form.fvc_percent} onChange={e => update('fvc_percent', e.target.value)} /></label>
        <label>FEV₁/FVC (%)<input type="number" min="0" max="100" step="0.1" value={form.fev1_fvc} onChange={e => update('fev1_fvc', e.target.value)} /></label>
        <label>PEF<input type="number" min="0" step="0.1" value={form.pef} onChange={e => update('pef', e.target.value)} /></label>
        <label>RV<input type="number" min="0" step="0.01" value={form.rv} onChange={e => update('rv', e.target.value)} /></label>
        <label>TLC<input type="number" min="0" step="0.01" value={form.tlc} onChange={e => update('tlc', e.target.value)} /></label>
        <label>FEV₁ (L)<input type="number" min="0" step="0.01" value={form.fev1_l} onChange={e => update('fev1_l', e.target.value)} /></label>
        <label>FVC (L)<input type="number" min="0" step="0.01" value={form.fvc_l} onChange={e => update('fvc_l', e.target.value)} /></label>
        <label>MEF₂₅–₇₅ (L/s)<input type="number" min="0" step="0.01" value={form.mef_25_75} onChange={e => update('mef_25_75', e.target.value)} /></label>
        <label>DLCO (% predicted)<input type="number" min="0" step="0.1" value={form.dlco_percent} onChange={e => update('dlco_percent', e.target.value)} /></label>
        <label>KCO<input type="number" min="0" step="0.01" value={form.kco} onChange={e => update('kco', e.target.value)} /></label>
        <label>FeNO (ppb)<input type="number" min="0" step="0.1" value={form.feno} onChange={e => update('feno', e.target.value)} /></label>

        <div className="form-section-label">3. Incremental shuttle walk test (ISWT)</div>
        <label>ISWT Distance (m)<input type="number" min="0" step="0.1" value={form.iswt_distance_m} onChange={e => update('iswt_distance_m', e.target.value)} /></label>
        <label>Final level (1–12, highest speed in 12 min)<input type="number" min="1" max="12" value={form.iswt_final_level} onChange={e => update('iswt_final_level', e.target.value)} /></label>
        <label>ISWT HR pre (bpm)<input type="number" min="0" value={form.iswt_hr_pre} onChange={e => update('iswt_hr_pre', e.target.value)} /></label>
        <label>ISWT HR post (bpm)<input type="number" min="0" value={form.iswt_hr_post} onChange={e => update('iswt_hr_post', e.target.value)} /></label>
        <label>ISWT SpO₂ pre (%)<input type="number" min="0" max="100" step="0.1" value={form.iswt_spo2_pre} onChange={e => update('iswt_spo2_pre', e.target.value)} /></label>
        <label>ISWT SpO₂ post (%)<input type="number" min="0" max="100" step="0.1" value={form.iswt_spo2_post} onChange={e => update('iswt_spo2_post', e.target.value)} /></label>
        <label>ISWT SpO₂ nadir (%)<input type="number" min="0" max="100" step="0.1" value={form.iswt_spo2_nadir} onChange={e => update('iswt_spo2_nadir', e.target.value)} /></label>
        <label>ISWT Borg dyspnea (0–10)<input type="number" min="0" max="10" step="0.5" value={form.iswt_borg_dyspnea} onChange={e => update('iswt_borg_dyspnea', e.target.value)} /></label>
        <label>ISWT Borg leg fatigue (0–10)<input type="number" min="0" max="10" step="0.5" value={form.iswt_borg_leg_fatigue} onChange={e => update('iswt_borg_leg_fatigue', e.target.value)} /></label>
        <label>Reason to stop<input value={form.iswt_reason_to_stop} onChange={e => update('iswt_reason_to_stop', e.target.value)} placeholder="e.g. dyspnea, leg fatigue, completed level 12" /></label>

        <div className="form-section-label">4. Health-related quality of life / symptom impact (EQ-5D-5L &amp; EQ VAS)</div>
        <p className="field-note span-two">Scale: 1 – No problems · 2 – Slight problems · 3 – Moderate problems · 4 – Severe problems · 5 – Unable to perform / extreme problems</p>
        <label>Mobility (walking or moving around)<select value={form.eq_mobility} onChange={e => update('eq_mobility', e.target.value)}>{eq5dOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <label>Self-care (washing or dressing)<select value={form.eq_self_care} onChange={e => update('eq_self_care', e.target.value)}>{eq5dOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <label>Usual activities (work, study, housework, leisure)<select value={form.eq_usual_activities} onChange={e => update('eq_usual_activities', e.target.value)}>{eq5dOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <label>Pain/discomfort (severity of pain or discomfort)<select value={form.eq_pain_discomfort} onChange={e => update('eq_pain_discomfort', e.target.value)}>{eq5dOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <label>Anxiety/depression (anxiety, sadness, depression)<select value={form.eq_anxiety_depression} onChange={e => update('eq_anxiety_depression', e.target.value)}>{eq5dOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <label>Five-digit profile<input readOnly value={fiveDigitProfile || 'Complete all 5 dimensions'} aria-label="EQ-5D-5L five-digit profile" /></label>
        <label className="span-two">EQ VAS (0–100, patient&apos;s own overall assessment of their health today)<input type="number" min="0" max="100" step="1" value={form.eq_vas} onChange={e => update('eq_vas', e.target.value)} placeholder="0 to 100" /></label>

        <div className="form-section-label">Asthma control, dyspnea, anthropometry &amp; HADS</div>
        <label>mMRC grade (0–4)<input type="number" min="0" max="4" value={form.mmrc_score} onChange={e => update('mmrc_score', e.target.value)} /></label>
        <label>ACT total score (5–25)<input type="number" min="5" max="25" value={form.act_score} onChange={e => update('act_score', e.target.value)} /></label>
        <label>Height (cm)<input type="number" min="0" step="0.1" value={form.height_cm} onChange={e => update('height_cm', e.target.value)} /></label>
        <label>Weight (kg)<input type="number" min="0" step="0.1" value={form.weight_kg} onChange={e => update('weight_kg', e.target.value)} /></label>
        <label>BMI (kg/m²)<input type="number" min="0" step="0.1" value={form.bmi} onChange={e => update('bmi', e.target.value)} /></label>
        <label>HADS anxiety (0–21)<input type="number" min="0" max="21" value={form.hads_anxiety} onChange={e => update('hads_anxiety', e.target.value)} /></label>
        <label>HADS depression (0–21)<input type="number" min="0" max="21" value={form.hads_depression} onChange={e => update('hads_depression', e.target.value)} /></label>

        <div className="form-section-label">Eligibility review — clinician recorded</div>
        <label>Review status<select value={form.eligibility} onChange={e => update('eligibility', e.target.value)}><option value="pending">Not reviewed</option><option value="eligible">Clinician considers eligible</option><option value="deferred">Deferred for clinical review</option><option value="not_eligible">Clinician considers not eligible</option></select></label>
        <label>Review notes<input value={form.eligibility_notes} onChange={e => update('eligibility_notes', e.target.value)} placeholder="Document rationale / limitations" /></label>
        <div className="eligibility-grid span-two">{([['eligibility_age','Age 18 years or older'],['eligibility_controlled','Asthma controlled'],['eligibility_no_exacerbation','No exacerbation in preceding 4 weeks'],['eligibility_symptoms','Persistent symptoms (dyspnea / reduced exercise tolerance)'],['eligibility_willing','Willing to participate'],['eligibility_alternative_resp','Significant alternative respiratory disease present'],['eligibility_cardiovascular_msk','Unstable cardiovascular / musculoskeletal condition present'],['eligibility_cognitive','Severe cognitive impairment present'],['eligibility_recent_rehab','Recent structured rehabilitation present'],['eligibility_pregnancy','Pregnancy present']] as const).map(([key,label])=><label key={key}>{label}<select value={form[key]} onChange={e=>update(key,e.target.value)}><option value="not_assessed">Not assessed</option><option value="yes">Yes</option><option value="no">No</option></select></label>)}</div><p className="field-note span-two">For exclusion criteria, “Yes” means the condition is present. This checklist records clinician findings only and does not calculate eligibility or exercise clearance.</p>

        <div className="form-section-label">History and examination</div>
        <label className="span-two">Medical / asthma history<textarea rows={2} value={form.history} onChange={e => update('history', e.target.value)} /></label>
        <label>Smoking history<input value={form.smoking_history} onChange={e => update('smoking_history', e.target.value)} /></label><label>Comorbidities<input value={form.comorbidities} onChange={e => update('comorbidities', e.target.value)} /></label>
        <label className="span-two">Current asthma medications<textarea rows={2} value={form.medications} onChange={e => update('medications', e.target.value)} /></label>
        <label className="span-two">Exacerbations / recent events<textarea rows={2} value={form.exacerbations} onChange={e => update('exacerbations', e.target.value)} /></label>
        <label className="span-two">Clinical examination<textarea rows={3} value={form.examination} onChange={e => update('examination', e.target.value)} /></label>

        <div className="form-section-label">Education delivered</div>
        <div className="education-checks span-two">{([['education_asthma','Asthma education'],['education_medication','Medication adherence'],['education_inhaler','Inhaler technique'],['education_triggers','Trigger avoidance'],['education_smoking','Smoking cessation'],['education_self_management','Symptom recognition and self-management'],['education_psychological','Psychological support']] as const).map(([key,label]) => <label className="check-label" key={key}><input type="checkbox" checked={form[key]} onChange={e => update(key, e.target.checked)} />{label}</label>)}</div>
        <label className="span-two">Clinical notes<textarea rows={3} value={form.notes} onChange={e => update('notes', e.target.value)} /></label>
        <div className="modal-actions span-two"><button type="button" className="secondary-button" onClick={() => setShowForm(false)}>Cancel</button><button className="primary-button" disabled={saving || !patients.length}><Save size={16} />{saving ? 'Saving…' : 'Save assessment'}</button></div>
      </form></section></div>}
  </div>
}
