import type { Version } from './api'

/** Immutable evidence versions, oldest first. Each version is one expandable row. */
export function EvidenceHistory({ versions }: { versions: Version[] }) {
  if (versions.length === 0) return <p className="muted">No evidence has been saved yet.</p>
  return <div>
    {versions.map(v => <details key={v.id}>
      <summary>Version {v.version} · {v.provenance} · {new Date(v.createdAt).toLocaleString()}</summary>
      <dl>
        <dt>Serial suffix</dt><dd>{v.evidence.serialSuffix || 'Unknown'}</dd>
        <dt>Private mark</dt><dd>{v.evidence.privateMark || 'Unknown'}</dd>
        <dt>Accessory</dt><dd>{v.evidence.accessoryDescription || 'Unknown'}</dd>
      </dl>
      {v.reason && <p className="muted">Reason: {v.reason}</p>}
    </details>)}
  </div>
}
