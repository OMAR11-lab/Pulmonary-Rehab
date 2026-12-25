import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Pencil, Search, UserPlus, Users, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { formatPhoneForDisplay, normalizePhoneToE164 } from '../lib/phone'
import type { AppRole, Profile } from '../types/database'

type EditFormState = {
  full_name: string
  email: string
  phone: string
  role: AppRole
  is_active: boolean
  password: string
}

export function UsersPage() {
  const { user: currentUser, refreshProfile } = useAuth()
  const [users, setUsers] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingUser, setEditingUser] = useState<Profile | null>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '', role: 'pulmonologist' as Exclude<AppRole, 'patient'> })
  const [editForm, setEditForm] = useState<EditFormState>({ full_name: '', email: '', phone: '', role: 'pulmonologist', is_active: true, password: '' })
  const [message, setMessage] = useState('')

  async function loadUsers() {
    if (!supabase) return
    setLoading(true); setError('')
    const { data, error: loadError } = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
    if (loadError) setError(loadError.message)
    else setUsers((data ?? []) as Profile[])
    setLoading(false)
  }
  useEffect(() => { void loadUsers() }, [])

  function openCreate() {
    setError('')
    setMessage('')
    setForm({ full_name: '', email: '', phone: '', password: '', role: 'pulmonologist' })
    setShowForm(true)
  }

  function openEdit(target: Profile) {
    setError('')
    setMessage('')
    setEditingUser(target)
    setEditForm({
      full_name: target.full_name,
      email: target.email ?? '',
      phone: formatPhoneForDisplay(target.phone),
      role: target.role,
      is_active: target.is_active,
      password: '',
    })
  }

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase) return
    setSaving(true); setError(''); setMessage('')
    const rawPhone = form.phone.trim()
    const normalizedPhone = rawPhone ? normalizePhoneToE164(rawPhone) : null
    if (rawPhone && !normalizedPhone) {
      setError('Enter a valid phone number (for example 01012345678).')
      setSaving(false)
      return
    }
    const { data, error: invokeError } = await supabase.functions.invoke('admin-create-user', {
      body: { ...form, phone: normalizedPhone ?? '' },
    })
    if (invokeError) {
      let detail = invokeError.message
      try {
        const response = (invokeError as { context?: Response }).context
        if (response) {
          const body = await response.clone().json()
          if (body?.error) detail = body.error
        }
      } catch { /* retain error message */ }
      setError(detail)
    } else if (data?.error) setError(String(data.error))
    else { setMessage('Account created successfully.'); setShowForm(false); setForm({ full_name: '', email: '', phone: '', password: '', role: 'pulmonologist' }); await loadUsers() }
    setSaving(false)
  }

  async function updateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !editingUser) return
    setSaving(true); setError(''); setMessage('')

    const fullName = editForm.full_name.trim()
    const email = editForm.email.trim().toLowerCase()
    const rawPhone = editForm.phone.trim()
    const password = editForm.password.trim()
    const isSelf = editingUser.id === currentUser?.id

    if (!fullName) { setError('Full name is required.'); setSaving(false); return }
    if (editForm.role !== 'patient' && !email) { setError('Email address is required for administrator and pulmonologist accounts.'); setSaving(false); return }
    if (password && password.length < 10) { setError('New password must be at least 10 characters.'); setSaving(false); return }
    if (isSelf && (editForm.role !== 'admin' || !editForm.is_active)) {
      setError('You cannot deactivate your own administrator account or remove your own admin role.')
      setSaving(false)
      return
    }

    const normalizedPhone = rawPhone ? normalizePhoneToE164(rawPhone) : null
    if (rawPhone && !normalizedPhone) {
      setError('Enter a valid phone number (for example 01012345678).')
      setSaving(false)
      return
    }

    const { data, error: invokeError } = await supabase.functions.invoke('admin-update-user', {
      body: {
        user_id: editingUser.id,
        full_name: fullName,
        email: email || null,
        phone: normalizedPhone,
        role: editForm.role,
        is_active: editForm.is_active,
        password: password || undefined,
      },
    })

    if (!invokeError && !data?.error) {
      if (isSelf) await refreshProfile()
      setMessage(`Account updated for ${fullName}.`)
      setEditingUser(null)
      await loadUsers()
      setSaving(false)
      return
    }

    let detail = data?.error ? String(data.error) : invokeError?.message || 'Unable to update account.'
    let statusCode: number | undefined
    try {
      const response = (invokeError as { context?: Response } | null)?.context
      if (response) {
        statusCode = response.status
        const body = await response.clone().json()
        if (body?.error) detail = body.error
      }
    } catch { /* retain fallback error message */ }

    const functionUnavailable = Boolean(invokeError) && (statusCode === 404 || /failed to send a request|edge function/i.test(detail))
    if (functionUnavailable && !password) {
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          full_name: fullName,
          email: email || null,
          phone: normalizedPhone,
          role: editForm.role,
          is_active: editForm.is_active,
        })
        .eq('id', editingUser.id)

      if (profileError) {
        setError(profileError.message)
      } else {
        if (isSelf) await refreshProfile()
        setMessage(`Profile updated for ${fullName}. Deploy the admin-update-user function to also sync login credentials.`)
        setEditingUser(null)
        await loadUsers()
      }
      setSaving(false)
      return
    }

    setError(detail)
    setSaving(false)
  }

  const filtered = users.filter(user =>
    `${user.full_name} ${user.email ?? ''} ${formatPhoneForDisplay(user.phone)} ${user.role}`.toLowerCase().includes(query.toLowerCase()),
  )

  return <div className="content-page"><div className="page-intro-row"><div><h2>Platform accounts</h2><p>Create and edit administrator, pulmonologist, and patient accounts.</p></div><button className="primary-button" onClick={openCreate}><UserPlus size={17} /> Create account</button></div>
    {message && !showForm && !editingUser && <div className="success-banner">{message}</div>}{error && !showForm && !editingUser && <div className="form-error page-error">{error}</div>}
    <div className="toolbar"><div className="search-box"><Search size={17} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by name, email, phone or role" /></div><span className="result-count"><Users size={16} /> {filtered.length} accounts</span></div>
    <div className="table-card"><div className="table-scroll"><table><thead><tr><th>ACCOUNT</th><th>ROLE</th><th>PHONE</th><th>STATUS</th><th>CREATED</th><th></th></tr></thead><tbody>{loading ? <tr><td colSpan={6} className="table-empty">Loading accounts…</td></tr> : filtered.length === 0 ? <tr><td colSpan={6} className="table-empty">No accounts found.</td></tr> : filtered.map(user => <tr key={user.id} className="clickable-row" onClick={() => openEdit(user)}><td><div className="user-cell"><div className="avatar table-avatar">{user.full_name.slice(0, 1).toUpperCase()}</div><div><strong>{user.full_name}</strong><span>{user.email || 'No email'}</span></div></div></td><td><span className={`role-tag ${user.role}`}>{user.role}</span></td><td>{formatPhoneForDisplay(user.phone) || '—'}</td><td><span className={`status-pill ${user.is_active ? 'active' : 'inactive'}`}>{user.is_active ? 'Active' : 'Inactive'}</span></td><td>{new Date(user.created_at).toLocaleDateString()}</td><td><button type="button" className="table-link-button" onClick={e => { e.stopPropagation(); openEdit(user) }}><Pencil size={13} /> Edit</button></td></tr>)}</tbody></table></div></div>
    {showForm && <div className="modal-backdrop" onClick={() => setShowForm(false)}><section className="modal-card" onClick={e => e.stopPropagation()}><div className="modal-header"><div><span className="form-kicker">NEW PLATFORM USER</span><h3>Create account</h3></div><button className="icon-button" onClick={() => setShowForm(false)} aria-label="Close"><X size={18} /></button></div><form onSubmit={createUser} className="modal-form"><label>Full name<input required value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} placeholder="Full name" /></label><label>Email address<input type="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="name@example.com" /></label><label>Phone number<input type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="Optional (e.g. 01012345678)" /></label><label>Initial password<input type="password" required minLength={10} autoComplete="new-password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="At least 10 characters" /></label><label>Account role<select value={form.role} onChange={e => setForm({ ...form, role: e.target.value as Exclude<AppRole, 'patient'> })}><option value="pulmonologist">Pulmonologist</option><option value="admin">Administrator</option></select></label><p className="field-note">You set the initial password. The account is created as email-confirmed, and no confirmation or invitation email is sent. Share the password securely with the doctor.</p>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setShowForm(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? 'Creating…' : 'Create account'}</button></div></form></section></div>}
    {editingUser && <div className="modal-backdrop" onClick={() => setEditingUser(null)}><section className="modal-card" onClick={e => e.stopPropagation()}><div className="modal-header"><div><span className="form-kicker">EDIT PLATFORM USER</span><h3>Edit account</h3></div><button className="icon-button" onClick={() => setEditingUser(null)} aria-label="Close"><X size={18} /></button></div><form onSubmit={updateUser} className="modal-form"><label>Full name<input required value={editForm.full_name} onChange={e => setEditForm({ ...editForm, full_name: e.target.value })} placeholder="Full name" /></label><label>Email address<input type="email" required={editForm.role !== 'patient'} value={editForm.email} onChange={e => setEditForm({ ...editForm, email: e.target.value })} placeholder={editForm.role === 'patient' ? 'Optional for patients' : 'name@example.com'} /></label><label>Phone number<input type="tel" value={editForm.phone} onChange={e => setEditForm({ ...editForm, phone: e.target.value })} placeholder="Optional (e.g. 01012345678)" /></label><label>Account role<select value={editForm.role} disabled={editingUser.id === currentUser?.id} onChange={e => setEditForm({ ...editForm, role: e.target.value as AppRole })}><option value="pulmonologist">Pulmonologist</option><option value="admin">Administrator</option><option value="patient">Patient</option></select></label><label>Account status<select value={editForm.is_active ? 'active' : 'inactive'} disabled={editingUser.id === currentUser?.id} onChange={e => setEditForm({ ...editForm, is_active: e.target.value === 'active' })}><option value="active">Active</option><option value="inactive">Inactive</option></select></label><label>Reset password (optional)<input type="password" minLength={10} autoComplete="new-password" value={editForm.password} onChange={e => setEditForm({ ...editForm, password: e.target.value })} placeholder="Leave blank to keep current password" /></label>{editingUser.id === currentUser?.id && <p className="field-note">Your own administrator role and active status cannot be removed while signed in.</p>}{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setEditingUser(null)}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? 'Saving changes…' : 'Save changes'}</button></div></form></section></div>}
  </div>
}
