import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

type Role = 'admin' | 'pulmonologist' | 'patient'

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

function normalizePhoneToE164(raw: string, defaultCountryCode = '20'): string | null {
  const ascii = raw
    .replace(/[\u0660-\u0669]/g, ch => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, ch => String(ch.charCodeAt(0) - 0x06f0))
  const cleaned = ascii.replace(/[\u200e\u200f\u202a-\u202e\s\-().]/g, '').trim()
  if (!cleaned) return null
  let candidate: string
  if (cleaned.startsWith('+')) {
    candidate = `+${cleaned.slice(1).replace(/\D/g, '')}`
  } else if (cleaned.startsWith('00')) {
    candidate = `+${cleaned.slice(2).replace(/\D/g, '')}`
  } else {
    const digits = cleaned.replace(/\D/g, '')
    if (!digits) return null
    if (digits.startsWith(defaultCountryCode) && digits.length >= defaultCountryCode.length + 8 && digits.length <= 15) {
      candidate = `+${digits}`
    } else if (digits.startsWith('0')) {
      candidate = `+${defaultCountryCode}${digits.replace(/^0+/, '')}`
    } else {
      candidate = `+${defaultCountryCode}${digits}`
    }
  }
  return /^\+[1-9]\d{7,14}$/.test(candidate) ? candidate : null
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return json({ error: 'Missing authorization' }, 401)

    const callerClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } })
    const { data: authData, error: authError } = await callerClient.auth.getUser()
    if (authError || !authData.user) return json({ error: 'Invalid session' }, 401)

    const adminClient = createClient(supabaseUrl, serviceKey)
    const { data: callerProfile, error: profileError } = await adminClient
      .from('profiles')
      .select('role,is_active')
      .eq('id', authData.user.id)
      .maybeSingle()

    if (profileError || callerProfile?.role !== 'admin' || callerProfile?.is_active !== true) {
      return json({ error: 'Only an active administrator can edit user accounts.' }, 403)
    }

    let body: {
      user_id?: string
      full_name?: string
      email?: string | null
      phone?: string | null
      role?: Role
      is_active?: boolean
      password?: string
    }
    try {
      body = await req.json()
    } catch {
      return json({ error: 'Invalid request body' }, 400)
    }

    const userId = body.user_id?.trim()
    const fullName = body.full_name?.trim()
    const rawEmail = body.email?.trim().toLowerCase() || null
    const rawPhone = body.phone?.trim() || null
    const role = body.role
    const isActive = body.is_active
    const password = body.password?.trim() || ''

    if (!userId) return json({ error: 'User ID is required.' }, 400)
    if (!fullName || fullName.length > 160) return json({ error: 'Provide a valid full name (up to 160 characters).' }, 400)
    if (!role || !['admin', 'pulmonologist', 'patient'].includes(role)) return json({ error: 'Provide a valid account role.' }, 400)
    if (typeof isActive !== 'boolean') return json({ error: 'Provide a valid account status.' }, 400)
    if (role !== 'patient' && (!rawEmail || !/^\S+@\S+\.\S+$/.test(rawEmail))) {
      return json({ error: 'A valid email address is required for administrator and pulmonologist accounts.' }, 400)
    }
    if (rawEmail && !/^\S+@\S+\.\S+$/.test(rawEmail)) {
      return json({ error: 'Enter a valid email address.' }, 400)
    }
    if (password && password.length < 10) {
      return json({ error: 'New password must be at least 10 characters.' }, 400)
    }
    if (userId === authData.user.id && (role !== 'admin' || !isActive)) {
      return json({ error: 'You cannot deactivate your own administrator account or remove your own admin role.' }, 400)
    }

    const { data: existingProfile, error: existingError } = await adminClient
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()
    if (existingError) return json({ error: existingError.message }, 500)
    if (!existingProfile) return json({ error: 'User account not found.' }, 404)

    let normalizedPhone: string | null = null
    if (rawPhone) {
      normalizedPhone = normalizePhoneToE164(rawPhone)
      if (!normalizedPhone) {
        return json({ error: 'Enter a valid phone number (for example 01012345678).' }, 400)
      }
    }

    const authUpdate: Record<string, unknown> = {
      user_metadata: { full_name: fullName, phone: normalizedPhone },
    }
    if (rawEmail && rawEmail !== existingProfile.email) {
      authUpdate.email = rawEmail
      authUpdate.email_confirm = true
    }
    if (normalizedPhone && normalizedPhone !== existingProfile.phone) {
      authUpdate.phone = normalizedPhone
      authUpdate.phone_confirm = true
    }
    if (password) {
      authUpdate.password = password
    }

    const { error: authUpdateError } = await adminClient.auth.admin.updateUserById(userId, authUpdate)
    if (authUpdateError) return json({ error: authUpdateError.message }, 400)

    const { error: profileUpdateError } = await adminClient
      .from('profiles')
      .update({
        full_name: fullName,
        email: rawEmail,
        phone: normalizedPhone,
        role,
        is_active: isActive,
      })
      .eq('id', userId)

    if (profileUpdateError) return json({ error: profileUpdateError.message }, 500)

    if (role === 'patient') {
      await adminClient
        .from('patients')
        .update({
          full_name: fullName,
          email: rawEmail,
          phone: normalizedPhone,
        })
        .eq('patient_user_id', userId)
    }

    await adminClient.from('audit_logs').insert({
      actor_id: authData.user.id,
      action: 'account.updated',
      entity_type: 'profile',
      entity_id: userId,
      details: { role, is_active: isActive, email: rawEmail, password_reset: Boolean(password) },
    })

    return json({ user_id: userId, message: 'Account updated successfully.' }, 200)
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Unexpected error.' }, 500)
  }
})
