import { request } from '../../api/client'

// Member 2's standalone evidence and DOVE endpoints (/api/member2/**), called through the shared client so the
// session cookie and CSRF token are sent. The backend takes the user from the session: there is no claimantId here.

export type DemoVersion = {
  id: number
  reportId: string
  versionNumber: number
  provenance: string
  createdAt: string
}

export type DemoOutcome = 'MATCH' | 'CONTRADICTION' | 'UNKNOWN'

type EvidenceFields = { serialSuffix: string | null; privateMark: string | null; accessoryDescription: string | null }

const post = <T>(path: string, body: unknown) => request<T>(path, { method: 'POST', body: JSON.stringify(body) })
const enc = encodeURIComponent

export const member2Api = {
  saveBaseline: (body: EvidenceFields & { reportId: string; foundItemId: string; provenance: 'CLAIMANT' | 'FINDER' }) =>
    post<DemoVersion>('/api/member2/evidence/baseline', body),
  requestSupplement: (reportId: string, foundItemId: string, requestId: string) =>
    post<DemoVersion>(`/api/member2/evidence/${enc(reportId)}/supplement-requests`, { foundItemId, requestId }),
  addCorrection: (reportId: string, body: EvidenceFields & { reason: string }) =>
    post<DemoVersion>(`/api/member2/evidence/${enc(reportId)}/corrections`, body),
  listVersions: (reportId: string) => request<DemoVersion[]>(`/api/member2/evidence/${enc(reportId)}/versions`),
  compare: (ownerSuffix: string, finderSuffix: string) =>
    post<{ outcome: DemoOutcome }>('/api/member2/dove/compare', { ownerSuffix, finderSuffix }),
}
