import { useState } from 'react'
import type { FormEvent } from 'react'
import { evidenceApi } from './api'
import type { DoveOutcome } from './api'

const OUTCOME_TEXT: Record<DoveOutcome, string> = {
  MATCH: 'Match: the two suffixes are the same.',
  CONTRADICTION: 'Contradiction: the two suffixes differ.',
  UNKNOWN: 'Unknown: a suffix is blank or is not exactly 4 letters or digits.',
}

/**
 * Staff panel for Member 2's standalone DOVE compare endpoint, now served at
 * /api/evidence/staff/dove/compare (ADMIN only). It compares the two values typed here and nothing else:
 * no evidence is read or saved and no claim changes. The recorded assessment remains the record.
 */
export function SerialCheck() {
  const [owner, setOwner] = useState('')
  const [finder, setFinder] = useState('')
  const [outcome, setOutcome] = useState<DoveOutcome | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function check(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true); setError(''); setOutcome(null)
    try {
      setOutcome((await evidenceApi.compareSuffixes(owner, finder)).outcome)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Request failed.')
    } finally {
      setBusy(false)
    }
  }

  return <details><summary>Quick serial suffix check</summary>
    <p className="muted">Compare two serial suffixes you type. Nothing is saved and no case changes; this does not replace a recorded assessment.</p>
    <form className="form-stack" onSubmit={e => void check(e)}>
      <div className="form-grid">
        <label>Claimant suffix<input value={owner} maxLength={8} autoComplete="off" spellCheck={false} onChange={e => setOwner(e.target.value)} /></label>
        <label>Finder suffix<input value={finder} maxLength={8} autoComplete="off" spellCheck={false} onChange={e => setFinder(e.target.value)} /></label>
      </div>
      <div className="form-actions"><button className="button button-secondary" disabled={busy}>Compare suffixes</button></div>
    </form>
    {error && <div className="alert alert-error" role="alert">{error}</div>}
    {outcome && <div className="alert alert-success" role="status">{OUTCOME_TEXT[outcome]}</div>}
  </details>
}
