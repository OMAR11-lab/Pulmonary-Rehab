import { useEffect, useMemo, useState } from 'react'
import { Download, FileText, Printer } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'

type Patient = { id: string; full_name: string }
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
  clinical_examination: JsonObj
  six_mwt: JsonObj
  spirometry: JsonObj
  anthropometry: JsonObj
}
type Program = { id: string; patient_id: string; status: string }
type Log = { id: string; program_id: string; completion_status: string }
type Row = { patient: Patient; baseline: Assessment | null; final: Assessment | null; program: Program | null; logs: Log[] }

const safeValue = (value: unknown): string | number => (typeof value === 'string' && value.trim() !== '') || typeof value === 'number' ? value : '—'
const val = (a: Assessment | null, key: string): string | number => safeValue(a?.six_mwt?.[key])
const nested = (obj: unknown, ...keys: string[]): string | number => {
  let cur: unknown = obj
  for (const key of keys) {
    if (!cur || typeof cur !== 'object') return '—'
    cur = (cur as Record<string, unknown>)[key]
  }
  return safeValue(cur)
}
const lung = (a: Assessment | null, key: string): string | number => safeValue(a?.spirometry?.[key])
const body = (a: Assessment | null, key: string): string | number => safeValue(a?.anthropometry?.[key])
const delta = (a: unknown, b: unknown) => typeof a === 'number' && typeof b === 'number' ? Number((b - a).toFixed(2)) : '—'

export function ReportsPage() {
  const { profile } = useAuth()
  const [patients, setPatients] = useState<Patient[]>([])
  const [assessments, setAssessments] = useState<Assessment[]>([])
  const [programs, setPrograms] = useState<Program[]>([])
  const [logs, setLogs] = useState<Log[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!supabase) return
    void Promise.all([
      supabase.from('patients').select('id,full_name').order('full_name'),
      supabase.from('clinical_assessments').select('*').order('assessment_date'),
      supabase.from('rehab_programs').select('id,patient_id,status'),
      supabase.from('rehab_session_logs').select('id,program_id,completion_status'),
    ]).then(([p, a, r, l]) => {
      if (p.error) setError(p.error.message); else setPatients((p.data ?? []) as Patient[])
      if (a.error) setError(a.error.message); else setAssessments((a.data ?? []) as Assessment[])
      if (r.error) setError(r.error.message); else setPrograms((r.data ?? []) as Program[])
      if (l.error) setError(l.error.message); else setLogs((l.data ?? []) as Log[])
      setLoading(false)
    })
  }, [profile?.id])

  const rows: Row[] = useMemo(() => patients.map(patient => {
    const list = assessments.filter(a => a.patient_id === patient.id).sort((a, b) => a.assessment_date.localeCompare(b.assessment_date))
    const baseline = list.find(a => a.assessment_type === 'baseline') ?? null
    const final = [...list].reverse().find(a => a.assessment_type === 'post_program' || a.assessment_type === 'follow_up') ?? null
    const program = programs.find(p => p.patient_id === patient.id) ?? null
    const patientLogs = program ? logs.filter(l => l.program_id === program.id) : []
    return { patient, baseline, final, program, logs: patientLogs }
  }), [patients, assessments, programs, logs]).filter(r => r.patient.full_name.toLowerCase().includes(query.toLowerCase()))

  function exportCsv() {
    const headers = [
      'Patient', 'Baseline date', 'Final date',
      'Baseline 6MWD m', 'Final 6MWD m',
      'Baseline 1-min STS', 'Final 1-min STS',
      'Baseline ISWT m', 'Final ISWT m',
      'Baseline FEV1 % pred', 'Final FEV1 % pred',
      'Baseline FEV1 L', 'Final FEV1 L',
      'Baseline FEV1/FVC %', 'Final FEV1/FVC %',
      'Baseline PEF', 'Final PEF',
      'Baseline DLCO % pred', 'Final DLCO % pred',
      'Baseline FeNO', 'Final FeNO',
      'Baseline EQ-5D-5L profile', 'Final EQ-5D-5L profile',
      'Baseline EQ VAS', 'Final EQ VAS',
      'Baseline ACT', 'Final ACT',
      'Baseline mMRC', 'Final mMRC',
      'Baseline HADS-A', 'Final HADS-A',
      'Baseline HADS-D', 'Final HADS-D',
      'Self-reported sessions', 'Completed sessions',
    ]
    const lines = rows.map(r => [
      r.patient.full_name, r.baseline?.assessment_date ?? '', r.final?.assessment_date ?? '',
      val(r.baseline, 'distance_m'), val(r.final, 'distance_m'),
      nested(r.baseline?.six_mwt, 'sit_to_stand', 'reps_1min'), nested(r.final?.six_mwt, 'sit_to_stand', 'reps_1min'),
      nested(r.baseline?.six_mwt, 'iswt', 'distance_m'), nested(r.final?.six_mwt, 'iswt', 'distance_m'),
      lung(r.baseline, 'fev1_percent_predicted'), lung(r.final, 'fev1_percent_predicted'),
      lung(r.baseline, 'fev1_l'), lung(r.final, 'fev1_l'),
      lung(r.baseline, 'fev1_fvc_percent'), lung(r.final, 'fev1_fvc_percent'),
      lung(r.baseline, 'pef'), lung(r.final, 'pef'),
      lung(r.baseline, 'dlco_percent_predicted'), lung(r.final, 'dlco_percent_predicted'),
      lung(r.baseline, 'feno'), lung(r.final, 'feno'),
      nested(r.baseline?.clinical_examination, 'eq5d5l', 'five_digit_profile'), nested(r.final?.clinical_examination, 'eq5d5l', 'five_digit_profile'),
      nested(r.baseline?.clinical_examination, 'eq5d5l', 'eq_vas'), nested(r.final?.clinical_examination, 'eq5d5l', 'eq_vas'),
      r.baseline?.act_score ?? '', r.final?.act_score ?? '',
      r.baseline?.mmrc_score ?? '', r.final?.mmrc_score ?? '',
      r.baseline?.hads_anxiety ?? '', r.final?.hads_anxiety ?? '',
      r.baseline?.hads_depression ?? '', r.final?.hads_depression ?? '',
      r.logs.length, r.logs.filter(l => l.completion_status === 'completed').length,
    ])
    const csv = [headers, ...lines].map(row => row.map(v => `"${String(v === '—' ? '' : (v ?? '')).replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'respira-asthma-rehabilitation-outcomes.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return <div className="content-page">
    <div className="page-intro-row">
      <div><h2>{profile?.role === 'patient' ? 'My progress' : 'Outcomes and reports'}</h2><p>Compare recorded baseline with post-program or follow-up measures.</p></div>
      <div className="report-actions"><button className="secondary-button" onClick={() => window.print()}><Printer size={15} /> Print</button><button className="primary-button" onClick={exportCsv} disabled={!rows.length}><Download size={15} /> Export CSV</button></div>
    </div>
    <div className="clinical-note"><FileText size={17} /><div><strong>Descriptive outcome summary</strong><span>Only recorded values are displayed. Missing measurements remain blank; differences are descriptive and are not a clinical interpretation or evidence of treatment effect.</span></div></div>
    {error && <div className="form-error page-error">{error}</div>}
    {profile?.role !== 'patient' && <div className="toolbar"><div className="search-box"><FileText size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Filter by patient name" /></div><span className="result-count">{rows.length} patient records</span></div>}
    {loading ? <div className="table-empty">Preparing outcome report…</div> : rows.length === 0 ? <div className="empty-state"><FileText size={28} /><strong>No outcome data available</strong><span>Baseline and follow-up assessments will appear here after they are recorded.</span></div> : <div className="report-table-wrap"><table className="report-table"><thead><tr><th>Patient</th><th>Measure</th><th>Baseline</th><th>Post / follow-up</th><th>Difference</th></tr></thead><tbody>{rows.map(r => {
      const metrics: [string, string | number, string | number][] = [
        ['6MWD distance (m)', val(r.baseline, 'distance_m'), val(r.final, 'distance_m')],
        ['1-min Sit-to-stand (reps)', nested(r.baseline?.six_mwt, 'sit_to_stand', 'reps_1min'), nested(r.final?.six_mwt, 'sit_to_stand', 'reps_1min')],
        ['ISWT distance (m)', nested(r.baseline?.six_mwt, 'iswt', 'distance_m'), nested(r.final?.six_mwt, 'iswt', 'distance_m')],
        ['FEV₁ (% predicted)', lung(r.baseline, 'fev1_percent_predicted'), lung(r.final, 'fev1_percent_predicted')],
        ['FVC (% predicted)', lung(r.baseline, 'fvc_percent_predicted'), lung(r.final, 'fvc_percent_predicted')],
        ['FEV₁/FVC (%)', lung(r.baseline, 'fev1_fvc_percent'), lung(r.final, 'fev1_fvc_percent')],
        ['PEF', lung(r.baseline, 'pef'), lung(r.final, 'pef')],
        ['DLCO (% predicted)', lung(r.baseline, 'dlco_percent_predicted'), lung(r.final, 'dlco_percent_predicted')],
        ['FeNO (ppb)', lung(r.baseline, 'feno'), lung(r.final, 'feno')],
        ['EQ-5D-5L profile', nested(r.baseline?.clinical_examination, 'eq5d5l', 'five_digit_profile'), nested(r.final?.clinical_examination, 'eq5d5l', 'five_digit_profile')],
        ['EQ VAS (0–100)', nested(r.baseline?.clinical_examination, 'eq5d5l', 'eq_vas'), nested(r.final?.clinical_examination, 'eq5d5l', 'eq_vas')],
        ['ACT', r.baseline?.act_score ?? '—', r.final?.act_score ?? '—'],
        ['mMRC', r.baseline?.mmrc_score ?? '—', r.final?.mmrc_score ?? '—'],
        ['BMI (kg/m²)', body(r.baseline, 'bmi'), body(r.final, 'bmi')],
        ['HADS anxiety', r.baseline?.hads_anxiety ?? '—', r.final?.hads_anxiety ?? '—'],
        ['HADS depression', r.baseline?.hads_depression ?? '—', r.final?.hads_depression ?? '—'],
      ]
      return metrics.map((m, i) => <tr key={`${r.patient.id}-${m[0]}`}>{i === 0 && <td rowSpan={metrics.length}><strong>{r.patient.full_name}</strong><span>{r.baseline?.assessment_date ?? 'No baseline'} → {r.final?.assessment_date ?? 'No final assessment'}</span><small>{r.program ? `${r.program.status} plan · ${r.logs.filter(l => l.completion_status === 'completed').length}/${r.logs.length} self-reported completed sessions` : 'No rehabilitation plan'}</small></td>}<td>{String(m[0])}</td><td>{String(m[1])}</td><td>{String(m[2])}</td><td>{delta(m[1], m[2])}</td></tr>)
    })}</tbody></table></div>}
    <p className="report-footnote">Patient activity completion is self-reported. Clinical assessment interpretation, statistical analysis and decisions about care remain the responsibility of the clinical team.</p>
  </div>
}
