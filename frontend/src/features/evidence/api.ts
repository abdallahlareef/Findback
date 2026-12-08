import { ApiRequestError, request } from '../../api/client'

// Member 2's evidence API. Every call goes through the shared client: it sends the session cookie and
// the CSRF token, and the backend takes the user's identity from the session (never from the browser).

export type DoveOutcome = 'MATCH' | 'CONTRADICTION' | 'UNKNOWN'
export type Evidence = { serialSuffix: string | null; privateMark: string | null; accessoryDescription: string | null }
export type Version = { id: number; version: number; provenance: string; createdAt: string; evidence: Evidence; reason: string | null }
export type Pair = { status: string; submissionsUsed: number; pendingRequestId: string | null; versions: Version[] }
export type Summary = { claimantVersionId: number; finderVersionId: number | null; strength: string; serialOutcome: string; markOutcome: string; accessoryOutcome: string; distinctMatches: number; criticalConflict: boolean; reason: string | null }
export type StaffCase = { claimId: number; claimant: Pair; finder: Version[]; summary: Summary; history: Summary[] }

export type Outcome = 'UNKNOWN' | 'MATCH' | 'CONTRADICTION'
export type AssessmentInput = {
  claimantVersionId: number
  finderVersionId: number | null
  serialOutcome: Outcome
  markOutcome: Outcome
  accessoryOutcome: Outcome
  serialClueGroup: string
  markClueGroup: string
  accessoryClueGroup: string
  criticalConflict: boolean
  reason: string
}
export type Correction = { requestId: string; reason: string; evidence: Evidence }

async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  try {
    return await request<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch (cause) {
    // Security responses carry no message; show plain wording instead of "Request failed (403)".
    if (cause instanceof ApiRequestError && /^Request failed \(\d+\)$/.test(cause.message)) {
      if (cause.status === 401) throw new ApiRequestError(401, 'Please sign in.')
      if (cause.status === 403) throw new ApiRequestError(403, 'You do not have permission for this action.')
    }
    throw cause
  }
}

export const evidenceApi = {
  // Report owner: baseline and finder corrections.
  reportHistory: (reportId: number) => call<Version[]>(`/api/evidence/reports/${reportId}`),
  saveBaseline: (reportId: number, evidence: Evidence) => call<Version>(`/api/evidence/reports/${reportId}/baseline`, 'POST', evidence),
  finderCorrection: (reportId: number, body: Correction) => call<Version>(`/api/evidence/reports/${reportId}/finder-corrections`, 'POST', body),
  // Claimant: own claim evidence and staff-requested supplements.
  ownClaim: (claimId: number) => call<Pair>(`/api/evidence/claims/${claimId}`),
  submitSupplement: (claimId: number, body: Correction) => call<Pair>(`/api/evidence/claims/${claimId}/supplements`, 'POST', body),
  // Staff (ADMIN only on the server).
  staffClaim: (claimId: number) => call<StaffCase>(`/api/evidence/staff/claims/${claimId}`),
  requestSupplement: (claimId: number, body: { requestId: string; reason: string }) =>
    call<Pair>(`/api/evidence/staff/claims/${claimId}/supplement-requests`, 'POST', body),
  assess: (claimId: number, body: AssessmentInput) => call<Summary>(`/api/evidence/staff/claims/${claimId}/assessments`, 'POST', body),
  staffCorrection: (claimId: number, side: 'CLAIMANT' | 'FINDER', body: Correction) =>
    call<Version>(`/api/evidence/staff/claims/${claimId}/corrections/${side}`, 'POST', body),
  compareSuffixes: (ownerSuffix: string, finderSuffix: string) =>
    call<{ outcome: DoveOutcome }>('/api/evidence/staff/dove/compare', 'POST', { ownerSuffix, finderSuffix }),
}
