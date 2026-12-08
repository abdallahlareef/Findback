import { useState } from 'react'
import type { FormEvent } from 'react'
import { member2Api } from './member2Api'
import type { DemoVersion } from './member2Api'
import './member2.css'

/**
 * Member 2's standalone EvidenceForm (member2-ui/src/EvidenceForm.tsx) inside the app: same fields, same
 * save -> request supplement -> submit correction flow, same messages. What changed: it signs in through the
 * app session (no hardcoded demo ids; the server uses the logged-in user), saves through the shared API client,
 * and uses the app's cards, buttons and alerts. Each page load gets its own demo report and item, so a
 * demo never runs into an earlier one's submission limit.
 */
type EvidenceFormProps = {
  role: 'claimant' | 'finder'
}

function EvidenceForm({ role }: EvidenceFormProps) {
  const [serial, setSerial] = useState('')
  const [mark, setMark] = useState('')
  const [accessory, setAccessory] = useState('')
  const [serialError, setSerialError] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [supplementPending, setSupplementPending] = useState(false)
  const [versions, setVersions] = useState<DemoVersion[]>([])
  const [reportId] = useState(() => `ui-demo-${crypto.randomUUID()}`)
  const [foundItemId] = useState(() => `ui-demo-item-${crypto.randomUUID()}`)

  function clearFeedback() {
    setSerialError('')
    setError('')
    setMessage('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    clearFeedback()

    if (saved && !supplementPending) {
      setError('Request a supplement before submitting a correction.')
      return
    }

    const normalizedSerial = serial.trim().toUpperCase()

    if (normalizedSerial !== '' && !/^[A-Z0-9]{4}$/.test(normalizedSerial)) {
      setSerialError('Enter exactly 4 letters or digits, or leave the suffix blank.')
      return
    }

    setBusy(true)

    try {
      const fields = {
        serialSuffix: normalizedSerial || null,
        privateMark: mark.trim() || null,
        accessoryDescription: accessory.trim() || null,
      }
      const result = saved
        ? await member2Api.addCorrection(reportId, { ...fields, reason: 'Updated through the demo form' })
        : await member2Api.saveBaseline({
            ...fields,
            reportId,
            foundItemId,
            provenance: role === 'claimant' ? 'CLAIMANT' : 'FINDER',
          })
      setSaved(true)
      setSupplementPending(false)
      setMessage(`Demo evidence saved as version ${result.versionNumber}.`)
      setVersions(await member2Api.listVersions(reportId))
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Could not reach the backend. Check that it is running.'
      )
    } finally {
      setBusy(false)
    }
  }

  async function handleSupplementRequest() {
    clearFeedback()
    setBusy(true)

    try {
      const result = await member2Api.requestSupplement(reportId, foundItemId, crypto.randomUUID())
      setSupplementPending(true)
      setMessage(
        `Supplement requested. You can now submit a correction to version ${result.versionNumber}.`
      )
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Could not reach the backend. Check that it is running.'
      )
    } finally {
      setBusy(false)
    }
  }

  const fieldsDisabled = busy || (saved && !supplementPending)

  return (
    <div>
      <header>
        <p className="m2-brand">FINDBACK · MEMBER 2</p>
        <h2>
          {role === 'claimant'
            ? 'Your ownership evidence'
            : 'Your finder observations'}
        </h2>
        <p className="muted">Describe identifying details of the earbuds.</p>
      </header>

      <aside className="notice">
        <strong>Prototype — use invented details only.</strong>
        <p style={{ marginBottom: 0 }}>
          This form sends demo evidence to the backend's separate demo store. Refreshing clears
          the form; saved demo versions remain in the database. It does not change any real
          report or claim.
        </p>
      </aside>

      <form className="surface form-stack" onSubmit={handleSubmit} style={{ marginTop: '1.2rem' }}>
        <p className="muted">
          All fields are optional. Leave a detail blank if you do not know it
          or cannot safely inspect it. Do not enter passwords, unlock PINs or
          payment-card numbers.
        </p>

        <div className="field">
          <label htmlFor="serial">Serial suffix</label>
          <p id="serial-help" className="hint">
            Last 4 letters or digits, for example A82F.
          </p>
          <input
            id="serial"
            value={serial}
            onChange={(event) => {
              setSerial(event.target.value)
              clearFeedback()
            }}
            aria-describedby={serialError ? 'serial-help serial-error' : 'serial-help'}
            aria-invalid={Boolean(serialError)}
            autoComplete="off"
            spellCheck={false}
            disabled={fieldsDisabled}
          />
          {serialError && (
            <p id="serial-error" className="error" role="alert">
              {serialError}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="mark">Private identifying mark</label>
          <p id="mark-help" className="hint">
            Describe a non-public mark or engraving, if known. Staff will
            review descriptions manually.
          </p>
          <textarea
            id="mark"
            rows={3}
            maxLength={500}
            value={mark}
            onChange={(event) => {
              setMark(event.target.value)
              clearFeedback()
            }}
            aria-describedby="mark-help"
            disabled={fieldsDisabled}
          />
        </div>

        <div className="field">
          <label htmlFor="accessory">Distinctive accessory</label>
          <p id="accessory-help" className="hint">
            Describe an identifying accessory, if known. Maximum 500
            characters.
          </p>
          <textarea
            id="accessory"
            rows={3}
            maxLength={500}
            value={accessory}
            onChange={(event) => {
              setAccessory(event.target.value)
              clearFeedback()
            }}
            aria-describedby="accessory-help"
            disabled={fieldsDisabled}
          />
        </div>

        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <div className="form-actions">
          {!saved && (
            <button className="button button-primary" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save demo evidence'}
            </button>
          )}

          {saved && !supplementPending && (
            <button
              className="button button-primary"
              type="button"
              onClick={handleSupplementRequest}
              disabled={busy}
            >
              {busy ? 'Requesting…' : 'Request supplement'}
            </button>
          )}

          {saved && supplementPending && (
            <button className="button button-primary" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Submit correction'}
            </button>
          )}
        </div>

        <p className="status" role="status">
          {message}
        </p>
      </form>

      {versions.length > 0 && (
        <section className="surface m2-card" aria-label="Saved demo versions">
          <h3>Saved demo versions</h3>
          <ul className="versions">
            {versions.map((v) => (
              <li key={v.id}>
                Version {v.versionNumber} · {v.provenance} · {new Date(v.createdAt).toLocaleString()}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

export default EvidenceForm
