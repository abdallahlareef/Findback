import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api as appApi } from '../../api/client'
import type { ReportResponse } from '../../types/api'
import { EmptyState, ErrorMessage, Loading } from '../../components/Feedback'
import { claimsApi, errorMessage } from '../claims/member3Api'
import type { ClaimantClaim } from '../claims/member3Api'
import { evidenceApi } from './api'
import type { Evidence, Pair, Version } from './api'
import { EvidenceFields } from './GuidedEvidenceFields'
import { EvidenceHistory } from './EvidenceHistory'
import './evidence.css'

const blank: Evidence = { serialSuffix: '', privateMark: '', accessoryDescription: '' }

/**
 * Member 2's student screens, inside the normal student layout. Reports come from Member 1's API and claims
 * from Member 3's, so the lists here are the user's real records. Finding candidates and submitting a claim
 * stay on their own pages (links below); this page is where private evidence is saved and supplemented.
 */
export function StudentEvidencePage() {
  const [reports, setReports] = useState<ReportResponse[]>([])
  const [claims, setClaims] = useState<ClaimantClaim[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [report, setReport] = useState<ReportResponse | null>(null)
  const [versions, setVersions] = useState<Version[]>([])
  const [data, setData] = useState<Evidence>(blank)
  const [reason, setReason] = useState('')
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())

  const [claimId, setClaimId] = useState<number | null>(null)
  const [pair, setPair] = useState<Pair | null>(null)
  const [supplement, setSupplement] = useState<Evidence>(blank)
  const [supplementReason, setSupplementReason] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([appApi.getMyReports(), claimsApi.myClaims()])
      .then(([myReports, myClaims]) => { if (active) { setReports(myReports); setClaims(myClaims) } })
      .catch((cause: unknown) => { if (active) setError(errorMessage(cause, 'Could not load your reports and claims.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function run(action: () => Promise<void>) {
    setBusy(true); setError(''); setMessage('')
    try { await action() } catch (cause) { setError(errorMessage(cause, 'Request failed.')) } finally { setBusy(false) }
  }

  function chooseReport(chosen: ReportResponse) {
    void run(async () => {
      setReport(null)
      const history = await evidenceApi.reportHistory(chosen.id)
      setReport(chosen); setVersions(history); setData(blank); setReason(''); setRequestId(crypto.randomUUID())
    })
  }

  function saveReportEvidence(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!report) return
    void run(async () => {
      if (versions.length === 0) await evidenceApi.saveBaseline(report.id, data)
      else await evidenceApi.finderCorrection(report.id, { requestId, reason, evidence: data })
      setVersions(await evidenceApi.reportHistory(report.id))
      setRequestId(crypto.randomUUID()); setData(blank); setReason('')
      setMessage('Evidence saved. Earlier versions are preserved.')
    })
  }

  function chooseClaim(chosen: ClaimantClaim) {
    void run(async () => {
      setPair(null)
      const loaded = await evidenceApi.ownClaim(chosen.claimId)
      setClaimId(chosen.claimId); setPair(loaded); setSupplement(blank); setSupplementReason('')
    })
  }

  function submitSupplement(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (claimId === null || !pair?.pendingRequestId) return
    const pending = pair.pendingRequestId
    void run(async () => {
      setPair(await evidenceApi.submitSupplement(claimId, { requestId: pending, reason: supplementReason, evidence: supplement }))
      setSupplement(blank); setSupplementReason('')
      setMessage('Supplement submitted for review.')
    })
  }

  const needsCorrection = report?.type === 'FOUND' && versions.length > 0

  return <div className="page-wrap evidence-page">
    <div className="section-heading">
      <div>
        <p className="eyebrow">PRIVATE EVIDENCE</p>
        <h1>Keep your clues private</h1>
        <p className="page-intro">Independent evidence. Staff-reviewed decisions.</p>
      </div>
      <div className="form-actions">
        <Link className="button button-secondary" to="/report/lost">Report lost</Link>
        <Link className="button button-secondary" to="/report/found">Report found</Link>
        <Link className="button button-secondary" to="/evidence/demo">Guided demo form</Link>
      </div>
    </div>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    {message && <div className="alert alert-success" role="status" style={{ marginTop: '1rem', marginBottom: 0 }}>{message}</div>}

    <div className="stack" style={{ marginTop: '1.4rem' }}>
      <section className="surface">
        <h2>1. Your reports and baseline evidence</h2>
        <p className="muted">Save a baseline before viewing candidates. Earlier evidence stays unchanged.</p>
        {loading && <Loading label="Loading your reports…" />}
        {!loading && reports.length === 0 && <EmptyState>You have no reports yet. <Link to="/report/lost">Report a lost item</Link> or <Link to="/report/found">report a found item</Link> first.</EmptyState>}
        <div className="chips">
          {reports.map(r => <button key={r.id} type="button" disabled={busy}
            className={`button button-small ${report?.id === r.id ? 'button-primary' : 'button-secondary'}`}
            onClick={() => chooseReport(r)}>#{r.id} · {r.type} · {r.category}</button>)}
        </div>

        {report && <article className="panel">
          <h3>Report #{report.id} · {report.type}</h3>
          <EvidenceHistory versions={versions} />
          {(versions.length === 0 || report.type === 'FOUND') && <form className="form-stack" onSubmit={saveReportEvidence} style={{ marginTop: '1rem' }}>
            <EvidenceFields role={report.type === 'LOST' ? 'claimant' : 'finder'} value={data} onChange={setData} />
            {needsCorrection && <label>Correction reason<textarea value={reason} maxLength={500} required onChange={e => setReason(e.target.value)} /></label>}
            <div className="form-actions"><button className="button button-primary" disabled={busy}>{versions.length ? 'Append finder correction' : 'Save baseline'}</button></div>
          </form>}
          {report.type === 'LOST' && versions.length > 0 && <p style={{ marginTop: '1rem' }}>
            Baseline saved. Next: <Link className="text-link" to={`/reports/${report.id}/candidates`}>view candidate matches →</Link> then <Link className="text-link" to="/claims">submit an ownership claim →</Link>
          </p>}
          {report.type === 'LOST' && versions.length > 0 && <p className="muted">Claimant supplements are submitted against a claim after staff request them (section 2).</p>}
        </article>}
      </section>

      <section className="surface">
        <h2>2. Claim evidence and supplements</h2>
        <p className="muted">Pick one of your claims to see its evidence history and any supplement staff have requested.</p>
        {!loading && claims.length === 0 && <EmptyState>You have no claims yet. <Link to="/claims">Submit an ownership claim</Link> after saving your baseline.</EmptyState>}
        <div className="chips">
          {claims.map(c => <button key={c.claimId} type="button" disabled={busy}
            className={`button button-small ${claimId === c.claimId ? 'button-primary' : 'button-secondary'}`}
            onClick={() => chooseClaim(c)}>Claim #{c.claimId} · {c.status}</button>)}
        </div>

        {pair && claimId !== null && <article className="panel">
          <p><span className="status-pill">{pair.status}</span> Submissions used: {pair.submissionsUsed}/3</p>
          <EvidenceHistory versions={pair.versions} />
          {pair.pendingRequestId && <form className="form-stack" onSubmit={submitSupplement} style={{ marginTop: '1rem' }}>
            <div className="notice">Staff asked for more information. You can submit one supplement for this request.</div>
            <EvidenceFields role="claimant" value={supplement} onChange={setSupplement} />
            <label>Reason<textarea maxLength={500} required value={supplementReason} onChange={e => setSupplementReason(e.target.value)} /></label>
            <div className="form-actions"><button className="button button-primary" disabled={busy}>Submit requested supplement</button></div>
          </form>}
        </article>}
      </section>
    </div>
  </div>
}
