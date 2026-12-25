const ARABIC_INDIC_OFFSET = 0x0660
const EASTERN_ARABIC_OFFSET = 0x06f0

export function toAsciiDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, ch => String(ch.charCodeAt(0) - ARABIC_INDIC_OFFSET))
    .replace(/[\u06f0-\u06f9]/g, ch => String(ch.charCodeAt(0) - EASTERN_ARABIC_OFFSET))
}

/**
 * Converts local or formatted phone numbers (e.g. "01012345678", "010 1234 5678",
 * "٠١٠١٢٣٤٥٦٧٨", or "+201012345678") into E.164 format required by Supabase Auth.
 */
export function normalizePhoneToE164(raw: string, defaultCountryCode = '20'): string | null {
  const cleaned = toAsciiDigits(raw)
    .replace(/[\u200e\u200f\u202a-\u202e\s\-().]/g, '')
    .trim()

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

/**
 * Formats stored E.164 numbers back to familiar local format (e.g. "01012345678")
 * when displaying to clinicians or pre-filling edit forms.
 */
export function formatPhoneForDisplay(phone: string | null | undefined, defaultCountryCode = '20'): string {
  if (!phone) return ''
  const trimmed = phone.trim()
  const prefix = `+${defaultCountryCode}`
  if (trimmed.startsWith(prefix) && /^\+\d{8,15}$/.test(trimmed)) {
    return `0${trimmed.slice(prefix.length)}`
  }
  return trimmed
}
