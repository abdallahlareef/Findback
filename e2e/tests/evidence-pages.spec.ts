import { expect, test } from '@playwright/test'
import { ADMIN_A, fileReport, loginAsStaff, registerAndLogin, submitClaim } from './helpers'

/**
 * Member 2's evidence screens, driven through the real UI inside the unified app: the student page sits in the
 * student layout (Member 1's nav), claims come from Member 3's API, and the staff page sits in the staff console.
 */
test('evidence pages: baseline, claim, staff DOVE review, supplement and suffix check', async ({ browser }) => {
  const finder = await registerAndLogin(browser, 'evfinder')
  const owner = await registerAndLogin(browser, 'evowner')
  const adminA = await loginAsStaff(browser, ADMIN_A)

  const foundId = await fileReport(finder.page, 'found', { category: 'Umbrella', colour: 'Black', zone: 'Cafeteria', expectedRisk: 'LOW' })
  const lostId = await fileReport(owner.page, 'lost', { category: 'Umbrella', colour: 'Black', zone: 'Cafeteria', expectedRisk: 'LOW' })
  let claimId = 0

  await test.step('The student evidence page sits inside the normal student layout', async () => {
    await finder.page.goto('/evidence')
    await expect(finder.page.getByRole('heading', { name: 'Keep your clues private' })).toBeVisible()
    await expect(finder.page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible()
    await expect(finder.page.getByRole('link', { name: 'Claims' })).toBeVisible()
    // The page has no sign-in form of its own any more: it uses the app session.
    await expect(finder.page.getByRole('button', { name: 'Register and sign in' })).toHaveCount(0)
  })

  await test.step('Finder saves a baseline; the serial field validates inline', async () => {
    await finder.page.getByRole('button', { name: new RegExp(`^#${foundId} · FOUND · Umbrella`) }).click()
    const serial = finder.page.getByLabel('Serial suffix (last 4 letters or digits)')
    await serial.fill('AB')
    await serial.blur()
    await expect(finder.page.getByText('Enter exactly 4 letters or digits, or leave the suffix blank.')).toBeVisible()
    await serial.fill('A82F')
    await finder.page.getByLabel('Private identifying mark').fill('Torn tag on the handle')
    await finder.page.getByLabel('Distinctive accessory').fill('Red strap')
    await finder.page.getByRole('button', { name: 'Save baseline' }).click()
    await expect(finder.page.getByText('Evidence saved. Earlier versions are preserved.')).toBeVisible()
    await expect(finder.page.getByText(/Version 1 · FINDER/)).toBeVisible()
  })

  await test.step('Owner saves a baseline, then links lead to candidates and claims (Members 1 and 3)', async () => {
    await owner.page.goto('/evidence')
    await owner.page.getByRole('button', { name: new RegExp(`^#${lostId} · LOST · Umbrella`) }).click()
    await owner.page.getByLabel('Serial suffix (last 4 letters or digits)').fill('A82F')
    await owner.page.getByLabel('Private identifying mark').fill('Torn tag on the handle')
    await owner.page.getByRole('button', { name: 'Save baseline' }).click()
    await expect(owner.page.getByText(/Version 1 · CLAIMANT/)).toBeVisible()
    await expect(owner.page.getByRole('link', { name: /view candidate matches/ })).toHaveAttribute('href', `/reports/${lostId}/candidates`)
    await expect(owner.page.getByRole('link', { name: /submit an ownership claim/ })).toHaveAttribute('href', '/claims')
    claimId = await submitClaim(owner.page, lostId, foundId)
  })

  await test.step('The owner sees their real claim on the evidence page', async () => {
    await owner.page.goto('/evidence')
    await owner.page.getByRole('button', { name: new RegExp(`^Claim #${claimId} · `) }).click()
    await expect(owner.page.getByText('Submissions used: 1/3')).toBeVisible()
  })

  await test.step('Staff open the evidence review from the console nav and see the real review queue', async () => {
    await adminA.goto('/admin')
    await adminA.getByRole('link', { name: 'Evidence review' }).click()
    await expect(adminA).toHaveURL(/\/admin\/evidence$/)
    await expect(adminA.getByRole('button', { name: new RegExp(`^Claim #${claimId} · `) })).toBeVisible()
    await adminA.getByRole('button', { name: new RegExp(`^Claim #${claimId} · `) }).click()
    await expect(adminA.getByRole('heading', { name: 'Staff-only DOVE comparison' })).toBeVisible()
    await expect(adminA.getByText('1 distinct matches', { exact: true })).toBeVisible()
  })

  await test.step('A review-queue style link opens the claim (claim number is prefilled)', async () => {
    await adminA.goto(`/admin/evidence?claim=${claimId}`)
    await expect(adminA.getByLabel('Claim number')).toHaveValue(String(claimId))
    await adminA.getByRole('button', { name: 'Load claim evidence' }).click()
    await expect(adminA.getByRole('heading', { name: 'Staff-only DOVE comparison' })).toBeVisible()
  })

  await test.step('Staff request a supplement', async () => {
    await adminA.getByLabel('Staff reason for requesting a supplement').fill('Please describe any other marks')
    await adminA.getByRole('button', { name: 'Request supplement' }).click()
    await expect(adminA.getByText('Supplement requested. The claimant sees a neutral request.')).toBeVisible()
    await expect(adminA.getByRole('button', { name: 'Request supplement' })).toBeDisabled()
  })

  await test.step('The owner submits the requested supplement', async () => {
    await owner.page.goto('/evidence')
    await owner.page.getByRole('button', { name: new RegExp(`^Claim #${claimId} · `) }).click()
    await expect(owner.page.getByText('Staff asked for more information.')).toBeVisible()
    await owner.page.getByLabel('Private identifying mark').fill('Initials scratched near the tip')
    await owner.page.getByLabel('Reason').fill('I remembered the scratched initials')
    await owner.page.getByRole('button', { name: 'Submit requested supplement' }).click()
    await expect(owner.page.getByText('Supplement submitted for review.')).toBeVisible()
    await expect(owner.page.getByText('Submissions used: 2/3')).toBeVisible()
  })

  await test.step('Staff record a manual assessment from the page', async () => {
    await adminA.goto(`/admin/evidence?claim=${claimId}`)
    await adminA.getByRole('button', { name: 'Load claim evidence' }).click()
    await adminA.getByText('Record a manual assessment').click()
    await adminA.locator('select[name="serial"]').selectOption('MATCH')
    await adminA.locator('input[name="serialGroup"]').fill('serial')
    await adminA.locator('select[name="mark"]').selectOption('MATCH')
    await adminA.locator('input[name="markGroup"]').fill('tag')
    await adminA.locator('textarea[name="reason"]').fill('Serial and tag match')
    await adminA.getByRole('button', { name: 'Record assessment' }).click()
    await expect(adminA.getByText('Assessment recorded with an immutable history.')).toBeVisible()
    await expect(adminA.getByText('2 distinct matches', { exact: true })).toBeVisible()
    await expect(adminA.getByText('MODERATE', { exact: true })).toBeVisible()
  })

  await test.step("Member 2's DOVE serial check works from the page", async () => {
    await adminA.getByText('Quick serial suffix check').click()
    await adminA.getByLabel('Claimant suffix').fill('A82F')
    await adminA.getByLabel('Finder suffix').fill('a82f')
    await adminA.getByRole('button', { name: 'Compare suffixes' }).click()
    await expect(adminA.getByText('Match: the two suffixes are the same.')).toBeVisible()
    await adminA.getByLabel('Finder suffix').fill('B91K')
    await adminA.getByRole('button', { name: 'Compare suffixes' }).click()
    await expect(adminA.getByText('Contradiction: the two suffixes differ.')).toBeVisible()
  })

  await test.step('Routing: staff are redirected to the staff page; students cannot open it', async () => {
    await adminA.goto('/evidence')
    await expect(adminA).toHaveURL(/\/admin\/evidence$/)
    await finder.page.goto('/admin/evidence')
    await expect(finder.page).toHaveURL(/\/dashboard$/)
  })
})
