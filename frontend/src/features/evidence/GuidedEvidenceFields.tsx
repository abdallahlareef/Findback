import { useId, useState } from 'react'
import type { Evidence } from './api'

/**
 * Evidence fields taken from Member 2's standalone form (member2-ui/src/EvidenceForm.tsx): a hint under
 * each field, accessible descriptions and an inline serial-suffix message. The standalone form's demo IDs
 * and unauthenticated endpoints are NOT carried over; the pages save through the secured evidence API.
 */
type Props = {
  value: Evidence
  onChange: (data: Evidence) => void
  /** Optional heading: claimants describe ownership evidence, finders describe what they observed. */
  role?: 'claimant' | 'finder'
}

const SERIAL = /^[A-Za-z0-9]{4}$/

export function EvidenceFields({ value, onChange, role }: Props) {
  const id = useId()
  const [serialTouched, setSerialTouched] = useState(false)
  const serial = (value.serialSuffix ?? '').trim()
  const serialError = serialTouched && serial !== '' && !SERIAL.test(serial)
    ? 'Enter exactly 4 letters or digits, or leave the suffix blank.' : ''

  return <fieldset className="evidence-fieldset">
    <legend>Private identifying details</legend>
    {role && <p className="eyebrow">{role === 'claimant' ? 'YOUR OWNERSHIP EVIDENCE' : 'YOUR FINDER OBSERVATIONS'}</p>}
    <p className="muted">Leave unknown details blank. Never enter passwords, unlock PINs or payment-card numbers.</p>

    <div className="field">
      <label htmlFor={`${id}-serial`}>Serial suffix (last 4 letters or digits)</label>
      <span id={`${id}-serial-help`} className="field-help">Last 4 letters or digits, for example A82F.</span>
      <input id={`${id}-serial`} maxLength={4} pattern="[A-Za-z0-9]{4}" autoComplete="off" spellCheck={false}
        value={value.serialSuffix || ''}
        aria-describedby={serialError ? `${id}-serial-help ${id}-serial-error` : `${id}-serial-help`}
        aria-invalid={Boolean(serialError)}
        onBlur={() => setSerialTouched(true)}
        onChange={e => onChange({ ...value, serialSuffix: e.target.value })} />
      {serialError && <p id={`${id}-serial-error`} className="field-error" role="alert">{serialError}</p>}
    </div>

    <div className="field">
      <label htmlFor={`${id}-mark`}>Private identifying mark</label>
      <span id={`${id}-mark-help`} className="field-help">Describe a non-public mark or engraving, if known. Staff will review descriptions manually.</span>
      <textarea id={`${id}-mark`} maxLength={500} aria-describedby={`${id}-mark-help`}
        value={value.privateMark || ''} onChange={e => onChange({ ...value, privateMark: e.target.value })} />
    </div>

    <div className="field">
      <label htmlFor={`${id}-accessory`}>Distinctive accessory</label>
      <span id={`${id}-accessory-help`} className="field-help">Describe an identifying accessory, if known. Maximum 500 characters.</span>
      <textarea id={`${id}-accessory`} maxLength={500} aria-describedby={`${id}-accessory-help`}
        value={value.accessoryDescription || ''} onChange={e => onChange({ ...value, accessoryDescription: e.target.value })} />
    </div>
  </fieldset>
}
