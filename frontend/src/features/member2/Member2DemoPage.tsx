import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import EvidenceForm from './EvidenceForm'
import { member2Api } from './member2Api'
import type { DemoOutcome } from './member2Api'
import './member2.css'

const OUTCOME_TEXT: Record<DemoOutcome, string> = {
  MATCH: 'Match: the two suffixes are the same.',
  CONTRADICTION: 'Contradiction: the two suffixes differ.',
  UNKNOWN: 'Unknown: a suffix is blank or is not exactly 4 letters or digits.',
}

/**
 * Member 2's standalone UI (member2-ui App.tsx: the claimant/finder preview toggle plus EvidenceForm) as a page in
 * the student layout, with his DOVE compare endpoint added as a small checker. Everything here talks to his
 * /api/member2/** routes through the app session. The main evidence workflow stays at /evidence.
 */
export function Member2DemoPage() {
  const [role, setRole] = useState<'claimant' | 'finder'>('claimant')
  const [owner, setOwner] = useState('')
  const [finder, setFinder] = useState('')
  const [outcome, setOutcome] = useState<DemoOutcome | null>(null)
  const [compareError, setCompareError] = useState('')
  const [comparing, setComparing] = useState(false)

  async function compare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setComparing(true); setCompareError(''); setOutcome(null)
    try {
      setOutcome((await member2Api.compare(owner, finder)).outcome)
    } catch (cause) {
      setCompareError(cause instanceof Error ? cause.message : 'Request failed.')
    } finally {
      setComparing(false)
    }
  }

  return <div className="page-wrap narrow-page member2-demo">
    <Link className="back-link" to="/evidence">← Back to private evidence</Link>
    <p className="eyebrow">MEMBER 2 · GUIDED DEMO</p>
    <h1>Guided evidence form</h1>
    <p className="page-intro">Member 2's evidence form and DOVE serial check. This demo keeps its own versions and never changes a real report or claim.</p>

    <nav className="m2-roles" aria-label="Prototype role">
      <button type="button" className={`button button-small ${role === 'claimant' ? 'button-primary' : 'button-secondary'}`} onClick={() => setRole('claimant')}>
        Preview claimant form
      </button>
      <button type="button" className={`button button-small ${role === 'finder' ? 'button-primary' : 'button-secondary'}`} onClick={() => setRole('finder')}>
        Preview finder form
      </button>
    </nav>

    <EvidenceForm key={role} role={role} />

    <section className="surface m2-card">
      <h3>DOVE serial suffix check</h3>
      <p className="muted">Compare two serial suffixes. Nothing is saved.</p>
      <form className="form-stack" onSubmit={e => void compare(e)}>
        <div className="form-grid">
          <label>Owner suffix<input value={owner} maxLength={8} autoComplete="off" spellCheck={false} onChange={e => setOwner(e.target.value)} /></label>
          <label>Finder suffix<input value={finder} maxLength={8} autoComplete="off" spellCheck={false} onChange={e => setFinder(e.target.value)} /></label>
        </div>
        <div className="form-actions"><button className="button button-secondary" disabled={comparing}>Check suffixes</button></div>
      </form>
      {compareError && <div className="alert alert-error" role="alert" style={{ marginTop: '1rem' }}>{compareError}</div>}
      {outcome && <div className="alert alert-success" role="status" style={{ marginTop: '1rem', marginBottom: 0 }}>{OUTCOME_TEXT[outcome]}</div>}
    </section>
  </div>
}
