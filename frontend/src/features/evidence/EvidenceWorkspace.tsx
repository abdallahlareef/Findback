import { useAuth } from '../../context/auth'
import { StaffEvidencePage } from './StaffEvidencePage'
import { StudentEvidencePage } from './StudentEvidencePage'

/**
 * Member 2's evidence feature as one entry point. Students see their own evidence and supplements inside the
 * student layout (/evidence); staff see the DOVE comparison inside the staff console (/admin/evidence).
 * Sign-in, sign-out and the session are the app's own (Member 1); this page no longer has a login form.
 */
export default function EvidenceWorkspace() {
  const { user } = useAuth()
  return user?.role === 'ADMIN' ? <StaffEvidencePage /> : <StudentEvidencePage />
}
