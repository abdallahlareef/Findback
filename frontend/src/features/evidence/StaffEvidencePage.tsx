import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ErrorMessage, Loading } from '../../components/Feedback'
import { claimsApi, errorMessage } from '../claims/member3Api'
import type { StaffClaimCaseView } from '../claims/member3Api'
import { evidenceApi } from './api'
import type { Evidence, Outcome, StaffCase } from './api'
import { EvidenceFields } from './GuidedEvidenceFields'
import { EvidenceHistory } from './EvidenceHistory'
import { SerialCheck } from './SerialCheck'
import './evidence.css'

const blank: Evidence = { serialSuffix: '', privateMark: '', accessoryDescription: '' }
const SLOTS = [['serial', 'Serial suffix'], ['mark', 'Private mark'], ['accessory', 'Accessory']] as const

function strengthClass(strength: string) {
  if (strength === 'STRONG') return 'status-pill status-strong'
  if (strength === 'REVIEW_REQUIRED') return 'status-pill status-review'
  return 'status-pill'
}

/**
 * Member 2's staff screens (DOVE comparison and evidence review), inside the staff console. The claim list is
 * Member 3's real review queue. Comparing evidence never approves a return: that stays a separate staff
 * decision in the Review queue. The server limits every route here to ADMIN and refuses reviewers who are
 * parties to the claim.
 */
export function StaffEvidencePage() {
  const [params] = useSearchParams()
  const [queue, setQueue] = useState<StaffClaimCaseView[]>([])
  const [queueLoading, setQueueLoading] = useState(true)
  const [claimNumber, setClaimNumber] = useState(() => params.get('claim') ?? '')
  const [staffCase, setStaffCase] = useState<StaffCase | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const [reason, setReason] = useState('')
  const [correction, setCorrection] = useState<Evidence>(blank)

  useEffect(() => {
    let active = true
    claimsApi.reviewQueue()
      .then(rows => { if (active) setQueue(rows) })
      .catch((cause: unknown) => { if (active) setError(errorMessage(cause, 'Could not load the review queue.')) })
      .finally(() => { if (active) setQueueLoading(false) })
    return () => { active = false }
  }, [])

  async function run(action: () => Promise<void>) {
    setBusy(true); setError(''); setMessage('')
    try { await action() } catch (cause) { setError(errorMessage(cause, 'Request failed.')) } finally { setBusy(false) }
  }

  async function load(id: number) {
    setStaffCase(null)
    const loaded = await evidenceApi.staffClaim(id)
    setStaffCase(loaded); setClaimNumber(String(id)); setReason(''); setCorrection(blank); setRequestId(crypto.randomUUID())
  }

  function loadFromForm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    void run(() => load(Number(claimNumber)))
  }

  function requestSupplement(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!staffCase) return
    const id = staffCase.claimId
    void run(async () => {
      await evidenceApi.requestSupplement(id, { requestId, reason })
      await load(id)
      setMessage('Supplement requested. The claimant sees a neutral request.')
    })
  }

  function recordAssessment(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!staffCase) return
    const f = new FormData(e.currentTarget)
    const text = (key: string) => String(f.get(key) ?? '')
    const id = staffCase.claimId
    const { claimantVersionId, finderVersionId } = staffCase.summary
    void run(async () => {
      await evidenceApi.assess(id, {
        claimantVersionId, finderVersionId,
        serialOutcome: text('serial') as Outcome, markOutcome: text('mark') as Outcome, accessoryOutcome: text('accessory') as Outcome,
        serialClueGroup: text('serialGroup'), markClueGroup: text('markGroup'), accessoryClueGroup: text('accessoryGroup'),
        criticalConflict: f.get('critical') === 'on', reason: text('reason'),
      })
      await load(id)
      setMessage('Assessment recorded with an immutable history.')
    })
  }

  function appendCorrection(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!staffCase) return
    const f = new FormData(e.currentTarget)
    const side = String(f.get('side')) === 'FINDER' ? 'FINDER' : 'CLAIMANT'
    const correctionReason = String(f.get('correctionReason') ?? '')
    const id = staffCase.claimId
    void run(async () => {
      await evidenceApi.staffCorrection(id, side, { requestId, evidence: correction, reason: correctionReason })
      await load(id)
      setMessage('Staff correction recorded; linked cases require fresh review if previously approved.')
    })
  }

  const summary = staffCase?.summary

  return <div className="page-wrap evidence-page">
    <div className="section-heading">
      <div>
        <p className="eyebrow">STAFF · EVIDENCE REVIEW</p>
        <h1>Compare private evidence</h1>
        <p className="page-intro">Staff-only DOVE comparison. Approve or reject in the <Link to="/admin">Review queue</Link>.</p>
      </div>
    </div>
    <div className="notice"><strong>Private.</strong> Nothing here is shown to claimants or finders. Every return needs a separate staff decision and physical checks. You cannot review a case you are a party to.</div>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    {message && <div className="alert alert-success" role="status" style={{ marginTop: '1rem', marginBottom: 0 }}>{message}</div>}

    <div className="stack" style={{ marginTop: '1.4rem' }}>
      <section className="surface">
        <h2>Claims</h2>
        <p className="muted">Pick a claim from the review queue, or enter a claim number.</p>
        {queueLoading && <Loading label="Loading the review queue…" />}
        <div className="chips">
          {queue.map(c => <button key={c.claimId} type="button" disabled={busy}
            className={`button button-small ${staffCase?.claimId === c.claimId ? 'button-primary' : 'button-secondary'}`}
            onClick={() => void run(() => load(c.claimId))}>Claim #{c.claimId} · {c.itemTitle} · {c.status}</button>)}
        </div>
        <form className="form-stack" onSubmit={loadFromForm}>
          <label>Claim number<input type="number" min={1} required disabled={busy} value={claimNumber} onChange={e => setClaimNumber(e.target.value)} /></label>
          <div className="form-actions"><button className="button button-primary" disabled={busy}>Load claim evidence</button></div>
        </form>
      </section>

      {staffCase && summary && <section className="surface">
        <h2>Claim #{staffCase.claimId}</h2>
        <h3>Staff-only DOVE comparison</h3>
        <div className="strength">
          <span className={strengthClass(summary.strength)}>{summary.strength}</span>
          <span>{summary.distinctMatches} distinct matches</span>
          {summary.criticalConflict && <span className="status-pill status-review">Critical conflict</span>}
        </div>
        <table>
          <thead><tr><th>Clue</th><th>Assessment</th></tr></thead>
          <tbody>
            <tr><td>Serial suffix</td><td>{summary.serialOutcome}</td></tr>
            <tr><td>Private mark</td><td>{summary.markOutcome}</td></tr>
            <tr><td>Accessory</td><td>{summary.accessoryOutcome}</td></tr>
          </tbody>
        </table>

        <div className="panel"><h3>Claimant history</h3><EvidenceHistory versions={staffCase.claimant.versions} /></div>
        <div className="panel"><h3>Finder history</h3><EvidenceHistory versions={staffCase.finder} /></div>

        <form className="form-stack panel" onSubmit={requestSupplement}>
          <p className="muted">Submissions used: {staffCase.claimant.submissionsUsed}/3{staffCase.claimant.pendingRequestId ? ' · a supplement request is pending' : ''}</p>
          <label>Staff reason for requesting a supplement<textarea maxLength={500} required value={reason} onChange={e => setReason(e.target.value)} /></label>
          <div className="form-actions">
            <button className="button button-secondary" disabled={busy || !!staffCase.claimant.pendingRequestId || staffCase.claimant.submissionsUsed >= 3}>Request supplement</button>
          </div>
        </form>

        <details>
          <summary>Record a manual assessment</summary>
          <p className="muted">Count only useful private clues. Use the same group name for details belonging to one clue. Do not count public colour, brand or model.</p>
          <form className="form-stack" onSubmit={recordAssessment}>
            {SLOTS.map(([slot, title]) => <fieldset key={slot} className="evidence-fieldset">
              <legend>{slot}</legend>
              <p className="field-help">{title}</p>
              <label>Outcome<select name={slot} defaultValue="UNKNOWN"><option>UNKNOWN</option><option>MATCH</option><option>CONTRADICTION</option></select></label>
              <label>Distinct clue group (required for a match)<input name={`${slot}Group`} maxLength={100} /></label>
            </fieldset>)}
            <label className="inline-check"><input type="checkbox" name="critical" /> Unresolved critical identifier contradiction</label>
            <label>Assessment reason<textarea name="reason" maxLength={500} required /></label>
            <div className="form-actions"><button className="button button-primary" disabled={busy}>Record assessment</button></div>
          </form>
        </details>

        <details>
          <summary>Append a staff evidence correction</summary>
          <p className="muted">This preserves original evidence and does not consume a claimant submission. Staff corrections remain visible only to reviewers.</p>
          <form className="form-stack" onSubmit={appendCorrection}>
            <label>Evidence side<select name="side"><option>CLAIMANT</option><option>FINDER</option></select></label>
            <EvidenceFields value={correction} onChange={setCorrection} />
            <label>Correction reason<textarea name="correctionReason" maxLength={500} required /></label>
            <div className="form-actions"><button className="button button-primary" disabled={busy}>Append staff correction</button></div>
          </form>
        </details>

        <SerialCheck />

        <details>
          <summary>Comparison history ({staffCase.history.length})</summary>
          <ol>{staffCase.history.map((h, i) => <li key={i}>{h.strength} · {h.distinctMatches} distinct matches · {h.reason || 'Automatic structured comparison'}</li>)}</ol>
        </details>
      </section>}
    </div>
  </div>
}
