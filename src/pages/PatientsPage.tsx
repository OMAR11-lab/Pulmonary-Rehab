import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Activity, ArrowUpRight, CalendarDays, Check, Copy, Link2, Phone, Search, UserPlus, Users, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { formatPhoneForDisplay, normalizePhoneToE164 } from '../lib/phone'
import { DIAGNOSIS_PRESETS, formatDiagnosisLabel } from '../lib/exerciseCatalogue'

type Patient = {
  id: string; patient_user_id?: string | null; full_name: string; date_of_birth: string | null; sex: string | null; phone: string | null; email: string | null
  residence: string | null; occupation: string | null; chief_complaint: string | null; diagnosis: string
  status: 'active' | 'inactive' | 'completed'; assigned_clinician_id: string; created_at: string
}

type PatientInvitation = {
  id: string
  patient_id: string
  phone: string
  activation_url: string | null
  expires_at: string
  used_at: string | null
  created_at: string
}

const initialForm = {
  full_name: '',
  date_of_birth: '',
  sex: '',
  phone: '',
  email: '',
  residence: '',
  occupation: '',
  diagnosis: '',
  chief_complaint: '',
}

function readCachedInvitations(storageKey: string): PatientInvitation[] {
  try {
    const raw = window.localStorage.getItem(storageKey)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as PatientInvitation[]) : []
  } catch {
    return []
  }
}

function writeCachedInvitations(storageKey: string, list: PatientInvitation[]) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(list))
  } catch {
    /* ignore storage quota errors */
  }
}

function mergeInvitationLists(localList: PatientInvitation[], remoteList: PatientInvitation[]): PatientInvitation[] {
  const merged: PatientInvitation[] = []
  const byKey = new Map<string, number>()

  for (const item of [...remoteList, ...localList]) {
    const key = item.activation_url || item.id
    const existingIndex = byKey.get(key)
    if (existingIndex === undefined) {
      byKey.set(key, merged.length)
      merged.push(item)
    } else {
      const current = merged[existingIndex]
      merged[existingIndex] = {
        ...current,
        ...item,
        activation_url: current.activation_url || item.activation_url,
        used_at: current.used_at || item.used_at,
      }
    }
  }

  return merged.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
}

function getInvitationStatus(inv: PatientInvitation): 'used' | 'expired' | 'active' {
  if (inv.used_at) return 'used'
  if (new Date(inv.expires_at).getTime() <= Date.now()) return 'expired'
  return 'active'
}

export function PatientsPage() {
  const { user } = useAuth()
  const [patients, setPatients] = useState<Patient[]>([])
  const [invitations, setInvitations] = useState<PatientInvitation[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [selected, setSelected] = useState<Patient | null>(null)
  const [form, setForm] = useState(initialForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [inviting, setInviting] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const storageKey = user?.id ? `respira_patient_invitations_${user.id}` : 'respira_patient_invitations'

  const loadPatients = useCallback(async () => {
    if (!supabase) return
    setLoading(true); setError('')
    const localInvites = readCachedInvitations(storageKey)
    setInvitations(localInvites)

    const { data, error: loadError } = await supabase.from('patients').select('*').order('created_at', { ascending: false })
    if (loadError) setError(loadError.message)
    else setPatients((data ?? []) as Patient[])

    try {
      const { data: inviteData, error: inviteError } = await supabase
        .from('patient_invitations')
        .select('id,patient_id,phone,activation_url,expires_at,used_at,created_at')
        .order('created_at', { ascending: false })
      if (!inviteError && inviteData) {
        const merged = mergeInvitationLists(localInvites, inviteData as PatientInvitation[])
        setInvitations(merged)
        writeCachedInvitations(storageKey, merged)
      }
    } catch {
      /* retain locally cached links if the invitation SELECT migration is not yet applied */
    }

    setLoading(false)
  }, [storageKey])

  useEffect(() => {
    void loadPatients()
  }, [loadPatients])

  const invitationsByPatient = useMemo(() => {
    const map = new Map<string, PatientInvitation[]>()
    for (const inv of invitations) {
      const list = map.get(inv.patient_id) ?? []
      list.push(inv)
      map.set(inv.patient_id, list)
    }
    return map
  }, [invitations])

  const filtered = useMemo(
    () =>
      patients.filter(p =>
        `${p.full_name} ${p.phone ?? ''} ${p.email ?? ''} ${formatDiagnosisLabel(p.diagnosis)}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [patients, query],
  )

  const selectedInvitations = useMemo(
    () => (selected ? invitationsByPatient.get(selected.id) ?? [] : []),
    [selected, invitationsByPatient],
  )

  function openPatient(patient: Patient) {
    setError('')
    setNotice('')
    setCopiedId(null)
    setSelected(patient)
  }

  async function copyLink(inv: PatientInvitation) {
    if (!inv.activation_url) return
    try {
      await navigator.clipboard.writeText(inv.activation_url)
      setCopiedId(inv.id)
      window.setTimeout(() => setCopiedId(prev => (prev === inv.id ? null : prev)), 2200)
    } catch {
      setError('Unable to copy automatically. Select the link text and copy manually.')
    }
  }

  async function createInvitation() {
    if (!supabase || !selected) return
    setInviting(true); setError(''); setNotice('')
    const { data, error: inviteError } = await supabase.functions.invoke('create-patient-invitation', { body: { patient_id: selected.id } })
    if (inviteError) {
      let detail = inviteError.message
      try {
        const response = (inviteError as { context?: Response }).context
        if (response) {
          const body = await response.clone().json()
          if (body?.error) detail = body.error
        }
      } catch { /* retain the Supabase error message */ }
      setError(detail)
    } else if (data?.activation_url) {
      const created: PatientInvitation = {
        id: data.id || `local-${Date.now()}`,
        patient_id: selected.id,
        phone: data.phone || selected.phone || '',
        activation_url: data.activation_url,
        expires_at: data.expires_at,
        used_at: null,
        created_at: data.created_at || new Date().toISOString(),
      }
      setInvitations(prev => {
        const next = mergeInvitationLists([created, ...prev], [])
        writeCachedInvitations(storageKey, next)
        return next
      })
      setNotice(`Invitation created for ${formatPhoneForDisplay(created.phone)}. It expires ${new Date(created.expires_at).toLocaleString()}.`)
    } else {
      setError(data?.error || 'Unable to create invitation.')
    }
    setInviting(false)
  }

  async function createPatient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !user) return
    setSaving(true); setError(''); setNotice('')
    if (!form.date_of_birth) { setError('Date of birth is required to confirm adult patient age (18 years or older).'); setSaving(false); return }
    const birthDate = new Date(`${form.date_of_birth}T00:00:00`)
    const today = new Date()
    let age = today.getFullYear() - birthDate.getFullYear()
    const monthDelta = today.getMonth() - birthDate.getMonth()
    if (monthDelta < 0 || (monthDelta === 0 && today.getDate() < birthDate.getDate())) age -= 1
    if (age < 18) { setError('Patient must be 18 years or older.'); setSaving(false); return }
    const diagnosis = form.diagnosis.trim()
    if (!diagnosis) { setError('Please enter the patient diagnosis.'); setSaving(false); return }
    const rawPhone = form.phone.trim()
    const normalizedPhone = rawPhone ? normalizePhoneToE164(rawPhone) : null
    if (rawPhone && !normalizedPhone) {
      setError('Enter a valid phone number (for example 01012345678).')
      setSaving(false)
      return
    }
    const payload = {
      full_name: form.full_name.trim(), date_of_birth: form.date_of_birth || null, sex: form.sex || null,
      phone: normalizedPhone, email: form.email.trim().toLowerCase() || null,
      residence: form.residence.trim() || null, occupation: form.occupation.trim() || null,
      chief_complaint: form.chief_complaint.trim() || null, diagnosis,
      assigned_clinician_id: user.id, created_by: user.id,
    }
    const updatePayload = Object.fromEntries(Object.entries(payload).filter(([key]) => key !== 'created_by'))
    const saveResult = editingId
      ? await supabase.from('patients').update(updatePayload).eq('id', editingId)
      : await supabase.from('patients').insert(payload)
    if (saveResult.error) setError(saveResult.error.message)
    else { setNotice(editingId ? 'Patient record updated.' : 'Patient record created. Complete the baseline assessment next.'); setShowForm(false); setForm(initialForm); setEditingId(null); await loadPatients() }
    setSaving(false)
  }

  return <div className="content-page">
    <div className="page-intro-row"><div><h2>My patients</h2><p>Patient records assigned to your clinical account.</p></div><button className="primary-button" onClick={() => { setEditingId(null); setForm(initialForm); setError(''); setShowForm(true) }}><UserPlus size={17} /> Add patient</button></div>
    {notice && !selected && <div className="success-banner">{notice}</div>}{error && !selected && <div className="form-error page-error">{error}</div>}
    <div className="toolbar"><div className="search-box"><Search size={17} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search patients by name, diagnosis, phone or email" /></div><span className="result-count"><Users size={16} /> {filtered.length} patients</span></div>
    <div className="table-card"><div className="table-scroll"><table><thead><tr><th>PATIENT</th><th>CONTACT</th><th>ACTIVATION LINK</th><th>RECORD STATUS</th><th>REGISTERED</th><th></th></tr></thead><tbody>
      {loading ? <tr><td colSpan={6} className="table-empty">Loading patient records…</td></tr> : filtered.length === 0 ? <tr><td colSpan={6} className="table-empty">No patients found. Add your first patient to begin.</td></tr> : filtered.map(patient => {
        const patientInvites = invitationsByPatient.get(patient.id) ?? []
        const latestInvite = patientInvites[0]
        const latestState = latestInvite ? getInvitationStatus(latestInvite) : null
        return <tr key={patient.id} className="clickable-row" onClick={() => openPatient(patient)}>
          <td><div className="user-cell"><div className="avatar table-avatar">{patient.full_name.slice(0, 1).toUpperCase()}</div><div><strong>{patient.full_name}</strong><span>{patient.sex ? patient.sex.replace('_', ' ') : 'Sex not recorded'} · {formatDiagnosisLabel(patient.diagnosis)}</span></div></div></td>
          <td>{formatPhoneForDisplay(patient.phone) || patient.email || '—'}</td>
          <td>
            {patient.patient_user_id ? <span className="status-pill active">Account linked</span>
              : latestInvite ? <div className="table-link-cell">
                <span className={`status-pill ${latestState === 'active' ? 'pending' : latestState === 'used' ? 'active' : 'inactive'}`}>
                  {latestState === 'active' ? 'Link active' : latestState === 'used' ? 'Used' : 'Link expired'}
                </span>
                {latestInvite.activation_url && <button type="button" className="table-link-button" onClick={e => { e.stopPropagation(); void copyLink(latestInvite) }}>
                  {copiedId === latestInvite.id ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy link</>}
                </button>}
              </div>
              : <span className="field-note">{patient.phone ? 'Not invited' : 'Phone needed'}</span>}
          </td>
          <td><span className={`status-pill ${patient.status === 'active' ? 'active' : patient.status === 'completed' ? 'pending' : 'inactive'}`}>{patient.status}</span></td>
          <td>{new Date(patient.created_at).toLocaleDateString()}</td>
          <td><ArrowUpRight size={16} color="#52686d" /></td>
        </tr>
      })}
    </tbody></table></div></div>
    {showForm && <div className="modal-backdrop" onClick={() => { setShowForm(false); setEditingId(null) }}><section className="modal-card wide-modal" onClick={e => e.stopPropagation()}><div className="modal-header"><div><span className="form-kicker">{editingId ? 'EDIT CLINICAL RECORD' : 'NEW CLINICAL RECORD'}</span><h3>{editingId ? 'Edit patient record' : 'Register patient'}</h3></div><button className="icon-button" onClick={() => { setShowForm(false); setEditingId(null) }} aria-label="Close"><X size={18} /></button></div><form onSubmit={createPatient} className="modal-form patient-form"><div className="form-section-label">Personal & clinical data</div><label>Full name<input required value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} placeholder="Patient full name" /></label><label>Date of birth<input type="date" required value={form.date_of_birth} onChange={e => setForm({ ...form, date_of_birth: e.target.value })} /></label><label>Gender<select value={form.sex} onChange={e => setForm({ ...form, sex: e.target.value })}><option value="">Not recorded</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option><option value="not_recorded">Prefer not to say</option></select></label><label>Contact number<input type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="01012345678" /></label><label>Email address<input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="Optional" /></label><label>Residence<input value={form.residence} onChange={e => setForm({ ...form, residence: e.target.value })} placeholder="Residence" /></label><label>Occupation<input value={form.occupation} onChange={e => setForm({ ...form, occupation: e.target.value })} placeholder="Occupation" /></label><label className="span-two">Diagnosis<input required list="diagnosis-presets" value={form.diagnosis} onChange={e => setForm({ ...form, diagnosis: e.target.value })} placeholder="Enter or select diagnosis (e.g. Bronchial asthma, COPD, ILD, PH, Bronchiectasis)" /><datalist id="diagnosis-presets">{DIAGNOSIS_PRESETS.map(preset => <option key={preset} value={preset} />)}</datalist><div className="diagnosis-presets">{DIAGNOSIS_PRESETS.map(preset => <button key={preset} type="button" className={`preset-chip ${form.diagnosis.toLowerCase() === preset.toLowerCase() ? 'selected' : ''}`} onClick={() => setForm({ ...form, diagnosis: preset })}>{preset}</button>)}</div></label><label className="span-two">Chief complaint<textarea rows={3} value={form.chief_complaint} onChange={e => setForm({ ...form, chief_complaint: e.target.value })} placeholder="Document the patient's presenting complaint" /></label>{error && <div className="form-error span-two">{error}</div>}<div className="modal-actions span-two"><button type="button" className="secondary-button" onClick={() => { setShowForm(false); setEditingId(null) }}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? 'Saving record…' : editingId ? 'Save changes' : 'Create patient record'}</button></div></form></section></div>}
    {selected && <div className="modal-backdrop" onClick={() => setSelected(null)}><section className="modal-card wide-modal" onClick={e => e.stopPropagation()}><div className="modal-header"><div><span className="form-kicker">PATIENT RECORD</span><h3>{selected.full_name}</h3></div><button className="icon-button" onClick={() => setSelected(null)} aria-label="Close"><X size={18} /></button></div><div className="detail-badges"><span className="role-tag">{formatDiagnosisLabel(selected.diagnosis)}</span><span className={`status-pill ${selected.status}`}>{selected.status}</span></div><div className="patient-detail-grid"><div><span>Date of birth</span><strong>{selected.date_of_birth || 'Not recorded'}</strong></div><div><span>Gender</span><strong>{selected.sex || 'Not recorded'}</strong></div><div><span>Contact</span><strong><Phone size={14} /> {formatPhoneForDisplay(selected.phone) || selected.email || 'Not recorded'}</strong></div><div><span>Registered</span><strong><CalendarDays size={14} /> {new Date(selected.created_at).toLocaleDateString()}</strong></div><div className="detail-wide"><span>Diagnosis</span><strong>{formatDiagnosisLabel(selected.diagnosis)}</strong></div><div className="detail-wide"><span>Residence</span><strong>{selected.residence || 'Not recorded'}</strong></div><div className="detail-wide"><span>Occupation</span><strong>{selected.occupation || 'Not recorded'}</strong></div><div className="detail-wide"><span>Chief complaint</span><strong>{selected.chief_complaint || 'Not recorded'}</strong></div></div><div className="fixed-diagnosis"><Activity size={17} /><div><strong>Next step: baseline assessment</strong><span>mMRC, ACT, 6MWT, spirometry, ISWT, BMI, HADS and EQ-5D-5L are captured in the clinical assessment module.</span></div></div>
      {selected.patient_user_id ? <div className="invitation-panel"><div><strong>Patient account linked</strong><span>This patient record is already connected to a patient login.</span></div></div>
        : !selected.phone ? <div className="invitation-panel"><div><strong>Patient account activation</strong><span>Add a phone number (e.g. 01012345678) to generate an activation link.</span></div></div>
        : <div className="invitation-panel">
          {error && <div className="form-error">{error}</div>}
          {notice && <div className="success-banner">{notice}</div>}
          <div className="invitation-header">
            <div><strong>Patient activation links</strong><span>Send a single-use link to the patient. They must verify the phone number recorded above.</span></div>
            <button type="button" className="secondary-button" onClick={() => void createInvitation()} disabled={inviting}>{inviting ? 'Creating link…' : selectedInvitations.length ? 'Create new link' : 'Create activation link'}</button>
          </div>
          {selectedInvitations.length > 0 && <div className="invitation-list">
            {selectedInvitations.map(inv => {
              const state = getInvitationStatus(inv)
              return <div className="invitation-item" key={inv.id}>
                <div className="invitation-item-meta">
                  <span className={`status-pill ${state === 'active' ? 'active' : state === 'used' ? 'pending' : 'inactive'}`}>
                    {state === 'active' ? 'Active' : state === 'used' ? 'Used' : 'Expired'}
                  </span>
                  <span><Link2 size={13} /> Created {new Date(inv.created_at).toLocaleString()} · Expires {new Date(inv.expires_at).toLocaleString()}</span>
                </div>
                {inv.activation_url ? <div className="invitation-url-row">
                  <input readOnly value={inv.activation_url} onClick={e => e.currentTarget.select()} aria-label="Patient activation link" />
                  <button type="button" className="primary-button" onClick={() => void copyLink(inv)}>
                    {copiedId === inv.id ? <><Check size={15} /> Copied</> : <><Copy size={15} /> Copy link</>}
                  </button>
                </div> : <span className="field-note">Link created earlier before link history storage was enabled. Create a new link to view and copy the URL.</span>}
              </div>
            })}
          </div>}
        </div>}
      <div className="modal-actions"><button className="secondary-button" onClick={() => { setEditingId(selected.id); setForm({ full_name: selected.full_name, date_of_birth: selected.date_of_birth || '', sex: selected.sex || '', phone: formatPhoneForDisplay(selected.phone), email: selected.email || '', residence: selected.residence || '', occupation: selected.occupation || '', diagnosis: formatDiagnosisLabel(selected.diagnosis), chief_complaint: selected.chief_complaint || '' }); setSelected(null); setShowForm(true) }}>Edit record</button><button className="primary-button" onClick={() => setSelected(null)}>Close record</button></div></section></div>}
  </div>
}
