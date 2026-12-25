import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Activity, BookOpen, CheckCircle2, Clock3, Maximize2, ShieldAlert, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import {
  CONDITION_GROUPS,
  CONDITION_LABELS,
  UPLOADED_EXERCISES,
  findUploadedExercise,
  type ConditionGroup,
  type ExerciseCategory,
} from '../lib/exerciseCatalogue'

type Category = 'all' | ExerciseCategory
type ConditionFilter = 'all' | ConditionGroup

type DbLibraryItem = {
  id: string
  slug: string
  title: string
  category: ExerciseCategory
  summary: string
  instructions: string
  media_url: string | null
  media_label: string | null
  suggested_dose: string | null
  safety_note: string | null
  evidence_note: string | null
  clinician_supervision_required: boolean
  active: boolean
  approved: boolean
  version: number
}

type MergedLibraryItem = {
  id: string | null
  slug: string
  condition: ConditionGroup | 'Other'
  title: string
  arabicTitle: string
  category: ExerciseCategory
  summary: string
  instructions: string
  image_url: string | null
  media_label: string | null
  suggested_dose: string | null
  safety_note: string | null
  evidence_note: string | null
  clinician_supervision_required: boolean
  approved: boolean
  version: number
}

const categories: { value: Category; label: string }[] = [
  { value: 'all', label: 'All types' },
  { value: 'aerobic', label: 'Aerobic' },
  { value: 'resistance', label: 'Resistance' },
  { value: 'breathing', label: 'Breathing' },
  { value: 'flexibility', label: 'Flexibility' },
  { value: 'specialist_airway_clearance', label: 'Airway clearance' },
  { value: 'education', label: 'Education' },
]

export function ExerciseLibraryPage() {
  const { profile } = useAuth()
  const [dbItems, setDbItems] = useState<DbLibraryItem[]>([])
  const [conditionFilter, setConditionFilter] = useState<ConditionFilter>('all')
  const [category, setCategory] = useState<Category>('all')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState<MergedLibraryItem | null>(null)
  const [editForm, setEditForm] = useState({ summary: '', instructions: '', suggested_dose: '', safety_note: '' })
  const [previewPoster, setPreviewPoster] = useState<{ title: string; imageUrl: string } | null>(null)
  const [saving, setSaving] = useState(false)

  const canApprove = profile?.role === 'admin' || profile?.role === 'pulmonologist'

  const load = useCallback(async () => {
    if (!supabase) return
    setLoading(true)
    const { data, error: loadError } = await supabase
      .from('rehab_library_items')
      .select('*')
      .eq('active', true)
      .order('title')
    if (loadError) setError(loadError.message)
    else setDbItems((data ?? []) as DbLibraryItem[])
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const mergedItems: MergedLibraryItem[] = useMemo(() => {
    const dbBySlug = new Map(dbItems.map((item) => [item.slug, item]))

    // Primary catalogue: the 16 uploaded exercise posters, enriched with live DB state if synced
    const posterItems: MergedLibraryItem[] = UPLOADED_EXERCISES.map((ex) => {
      const db = dbBySlug.get(ex.slug)
      return {
        id: db?.id ?? null,
        slug: ex.slug,
        condition: ex.condition,
        title: db?.title || ex.title,
        arabicTitle: ex.arabicTitle,
        category: db?.category ?? ex.category,
        summary: db?.summary || ex.summary,
        instructions: db?.instructions || ex.instructions,
        image_url: ex.image_url,
        media_label: db?.media_label || ex.media_label,
        suggested_dose: db?.suggested_dose || ex.suggested_dose,
        safety_note: db?.safety_note || ex.safety_note,
        evidence_note: db?.evidence_note || ex.evidence_note,
        clinician_supervision_required: db?.clinician_supervision_required ?? ex.clinician_supervision_required,
        approved: db ? db.approved : true,
        version: db?.version ?? 1,
      }
    })

    // Include any custom DB items added beyond the 16 posters only if they carry media or were approved
    const uploadedSlugs = new Set(UPLOADED_EXERCISES.map((e) => e.slug))
    const extraDbItems: MergedLibraryItem[] = dbItems
      .filter((db) => !uploadedSlugs.has(db.slug) && Boolean(db.media_url))
      .map((db) => {
        const matched = findUploadedExercise(db.slug, db.title)
        return {
          id: db.id,
          slug: db.slug,
          condition: matched?.condition ?? 'Other',
          title: db.title,
          arabicTitle: matched?.arabicTitle ?? '',
          category: db.category,
          summary: db.summary,
          instructions: db.instructions,
          image_url: matched?.image_url ?? db.media_url,
          media_label: db.media_label,
          suggested_dose: db.suggested_dose,
          safety_note: db.safety_note,
          evidence_note: db.evidence_note,
          clinician_supervision_required: db.clinician_supervision_required,
          approved: db.approved,
          version: db.version,
        }
      })

    const combined = [...posterItems, ...extraDbItems]
    return profile?.role === 'patient' ? combined.filter((item) => item.approved) : combined
  }, [dbItems, profile?.role])

  const visible = useMemo(
    () =>
      mergedItems.filter((item) => {
        if (conditionFilter !== 'all' && item.condition !== conditionFilter) return false
        if (category !== 'all' && item.category !== category) return false
        const haystack = `${item.title} ${item.arabicTitle} ${item.condition} ${item.summary} ${item.instructions}`.toLowerCase()
        return haystack.includes(query.toLowerCase())
      }),
    [mergedItems, conditionFilter, category, query],
  )

  function openEdit(item: MergedLibraryItem) {
    setEditing(item)
    setEditForm({
      summary: item.summary,
      instructions: item.instructions,
      suggested_dose: item.suggested_dose ?? '',
      safety_note: item.safety_note ?? '',
    })
  }

  async function upsertLibraryRow(item: MergedLibraryItem, overrides: Partial<DbLibraryItem>) {
    if (!supabase) return { error: new Error('Supabase client unavailable') }
    const payload = {
      slug: item.slug,
      title: item.title,
      category: item.category,
      summary: overrides.summary ?? item.summary,
      instructions: overrides.instructions ?? item.instructions,
      suggested_dose: overrides.suggested_dose !== undefined ? overrides.suggested_dose : item.suggested_dose,
      safety_note: overrides.safety_note !== undefined ? overrides.safety_note : item.safety_note,
      evidence_note: item.evidence_note,
      clinician_supervision_required: item.clinician_supervision_required,
      active: true,
      approved: overrides.approved ?? item.approved,
      version: item.version + 1,
      updated_by: profile?.id ?? null,
    }
    if (item.id) {
      return supabase.from('rehab_library_items').update(payload).eq('id', item.id)
    }
    return supabase.from('rehab_library_items').upsert(payload, { onConflict: 'slug' })
  }

  async function saveEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || !editing) return
    setSaving(true)
    setError('')
    const { error: saveError } = await upsertLibraryRow(editing, {
      summary: editForm.summary.trim(),
      instructions: editForm.instructions.trim(),
      suggested_dose: editForm.suggested_dose.trim() || null,
      safety_note: editForm.safety_note.trim() || null,
      approved: true,
    })
    if (saveError) {
      setError(saveError.message)
    } else {
      setNotice(`${editing.title} updated and ready for clinical plans and patient viewing.`)
      setEditing(null)
      await load()
    }
    setSaving(false)
  }

  async function toggleApproval(item: MergedLibraryItem) {
    if (!supabase || !canApprove) return
    setError('')
    setNotice('')
    const nextApproved = !item.approved
    const { error: updateError } = await upsertLibraryRow(item, { approved: nextApproved })
    if (updateError) {
      setError(updateError.message)
    } else {
      setNotice(`${item.title} ${nextApproved ? 'approved for' : 'hidden from'} patient-facing instructions.`)
      await load()
    }
  }

  return (
    <div className="content-page">
      <div className="page-intro-row">
        <div>
          <h2>Exercise and education library</h2>
          <p>Uploaded respiratory physiotherapy posters for Asthma, COPD, ILD, PH, and Bronchiectasis.</p>
        </div>
        <span className="library-count">
          <BookOpen size={15} />
          {visible.length} of {mergedItems.length} exercises
        </span>
      </div>

      <div className="clinical-note">
        <ShieldAlert size={17} />
        <div>
          <strong>Poster-based exercise library</strong>
          <span>
            Clinicians can select any of these uploaded exercise protocols when building a rehabilitation plan. Patients assigned an activity automatically see its poster and step-by-step Arabic instructions.
          </span>
        </div>
      </div>

      {notice && <div className="success-banner">{notice}</div>}
      {error && <div className="form-error page-error">{error}</div>}

      <div className="condition-tabs" role="tablist" aria-label="Filter by condition">
        <button
          type="button"
          className={`condition-tab ${conditionFilter === 'all' ? 'active' : ''}`}
          onClick={() => setConditionFilter('all')}
        >
          All conditions ({mergedItems.length})
        </button>
        {CONDITION_GROUPS.map((group) => (
          <button
            key={group}
            type="button"
            className={`condition-tab ${conditionFilter === group ? 'active' : ''}`}
            onClick={() => setConditionFilter(group)}
          >
            {CONDITION_LABELS[group]}
          </button>
        ))}
      </div>

      <div className="library-toolbar">
        <div className="search-box">
          <BookOpen size={16} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search exercises, Arabic titles, or instructions" />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value as Category)}>
          {categories.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {loading && mergedItems.length === 0 ? (
        <div className="table-empty">Loading library…</div>
      ) : (
        <div className="library-grid">
          {visible.map((item) => (
            <article className="library-card" key={item.slug}>
              <div className="library-card-top">
                <div className="library-badges-left">
                  <span className="condition-badge">{item.condition}</span>
                  <span className={`library-category ${item.category}`}>{item.category.replaceAll('_', ' ')}</span>
                </div>
                {item.approved ? (
                  <span className="approval-label">
                    <CheckCircle2 size={13} />
                    Patient visible
                  </span>
                ) : canApprove ? (
                  <span className="pending-label">Hidden from patients</span>
                ) : null}
              </div>

              <div>
                <h3>{item.title}</h3>
                {item.arabicTitle && <div className="library-ar-title" dir="rtl" lang="ar">{item.arabicTitle}</div>}
              </div>

              {item.image_url && (
                <button
                  type="button"
                  className="library-poster-btn"
                  onClick={() => setPreviewPoster({ title: `${item.title} — ${item.arabicTitle}`, imageUrl: item.image_url! })}
                >
                  <img src={item.image_url} alt={item.media_label || item.title} className="library-poster" loading="lazy" />
                  <span className="library-poster-zoom">
                    <Maximize2 size={14} /> View full poster
                  </span>
                </button>
              )}

              <p>{item.summary}</p>

              <div className="library-instructions" dir="rtl" lang="ar">
                {item.instructions}
              </div>

              {item.suggested_dose && (
                <div className="dose-note">
                  <Clock3 size={14} />
                  <span>{item.suggested_dose}</span>
                </div>
              )}

              {item.safety_note && (
                <div className="safety-note" dir="rtl" lang="ar">
                  <ShieldAlert size={14} />
                  <span>{item.safety_note}</span>
                </div>
              )}

              {item.evidence_note && <small className="evidence-note">{item.evidence_note}</small>}

              {item.clinician_supervision_required && (
                <div className="supervision-tag">
                  <Activity size={13} />
                  Clinician supervision recommended
                </div>
              )}

              {canApprove && (
                <div className="library-card-actions">
                  <button className="secondary-button" onClick={() => openEdit(item)}>
                    Edit instructions
                  </button>
                  <button className={item.approved ? 'secondary-button' : 'primary-button'} onClick={() => void toggleApproval(item)}>
                    {item.approved ? 'Hide from patients' : 'Approve for patients'}
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {editing && (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <section className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="form-kicker">EDIT EXERCISE INSTRUCTIONS</span>
                <h3>{editing.title}</h3>
              </div>
              <button className="icon-button" onClick={() => setEditing(null)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <form className="modal-form" onSubmit={saveEdit}>
              <label>
                Summary
                <textarea rows={2} value={editForm.summary} onChange={(e) => setEditForm({ ...editForm, summary: e.target.value })} />
              </label>
              <label>
                Patient instructions
                <textarea
                  rows={6}
                  required
                  dir="auto"
                  value={editForm.instructions}
                  onChange={(e) => setEditForm({ ...editForm, instructions: e.target.value })}
                />
              </label>
              <label>
                Suggested dose / target
                <textarea rows={2} value={editForm.suggested_dose} onChange={(e) => setEditForm({ ...editForm, suggested_dose: e.target.value })} />
              </label>
              <label>
                Safety note
                <textarea rows={2} dir="auto" value={editForm.safety_note} onChange={(e) => setEditForm({ ...editForm, safety_note: e.target.value })} />
              </label>
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setEditing(null)}>
                  Cancel
                </button>
                <button className="primary-button" disabled={saving}>
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {previewPoster && (
        <div className="modal-backdrop" onClick={() => setPreviewPoster(null)}>
          <section className="modal-card poster-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="form-kicker">EXERCISE POSTER</span>
                <h3>{previewPoster.title}</h3>
              </div>
              <button className="icon-button" onClick={() => setPreviewPoster(null)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="poster-modal-body">
              <img src={previewPoster.imageUrl} alt={previewPoster.title} />
            </div>
          </section>
        </div>
      )}

      {!loading && visible.length === 0 && (
        <div className="empty-state">
          <BookOpen size={28} />
          <strong>No matching exercises</strong>
          <span>Try another condition, category, or search term.</span>
        </div>
      )}
    </div>
  )
}
