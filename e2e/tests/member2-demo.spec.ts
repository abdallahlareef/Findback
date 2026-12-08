import { expect, test } from '@playwright/test'
import { ADMIN_A, loginAsStaff, openAs, registerAndLogin } from './helpers'

/**
 * Member 2's standalone UI and backend, merged into the app: his EvidenceForm flow (save, request supplement,
 * submit correction), the claimant/finder preview toggle and the DOVE compare route, all through the app session.
 */
test('member 2 guided demo: his form flow, role toggle and DOVE check inside the app', async ({ browser }) => {
  const student = await registerAndLogin(browser, 'm2demo')
  const page = student.page

  await test.step('It is a page of the app, reached from the evidence page', async () => {
    await page.goto('/evidence')
    await page.getByRole('link', { name: 'Guided demo form' }).click()
    await expect(page).toHaveURL(/\/evidence\/demo$/)
    await expect(page.getByRole('heading', { name: 'Guided evidence form' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Your ownership evidence' })).toBeVisible()
  })

  await test.step('His serial validation message still appears', async () => {
    await page.locator('#serial').fill('AB')
    await page.getByRole('button', { name: 'Save demo evidence' }).click()
    await expect(page.getByText('Enter exactly 4 letters or digits, or leave the suffix blank.')).toBeVisible()
  })

  await test.step('Save, request a supplement, then submit a correction (his flow)', async () => {
    await page.locator('#serial').fill('a82f')
    await page.locator('#mark').fill('Blue sticker under the lid')
    await page.locator('#accessory').fill('Grey felt sleeve')
    await page.getByRole('button', { name: 'Save demo evidence' }).click()
    await expect(page.getByText('Demo evidence saved as version 1.')).toBeVisible()
    await expect(page.getByText(/Version 1 · CLAIMANT/)).toBeVisible()
    // Fields lock until a supplement is requested.
    await expect(page.locator('#serial')).toBeDisabled()

    await page.getByRole('button', { name: 'Request supplement' }).click()
    await expect(page.getByText('Supplement requested. You can now submit a correction to version 1.')).toBeVisible()
    await expect(page.locator('#serial')).toBeEnabled()
    await page.locator('#mark').fill('Initials scratched near the hinge')
    await page.getByRole('button', { name: 'Submit correction' }).click()
    await expect(page.getByText('Demo evidence saved as version 2.')).toBeVisible()
    await expect(page.getByText(/Version 2 · CLAIMANT/)).toBeVisible()
  })

  await test.step('The preview toggle switches to the finder form', async () => {
    await page.getByRole('button', { name: 'Preview finder form' }).click()
    await expect(page.getByRole('heading', { name: 'Your finder observations' })).toBeVisible()
    await page.locator('#serial').fill('B91K')
    await page.getByRole('button', { name: 'Save demo evidence' }).click()
    await expect(page.getByText('Demo evidence saved as version 1.')).toBeVisible()
    await expect(page.getByText(/Version 1 · FINDER/)).toBeVisible()
  })

  await test.step('His DOVE serial check works from the page', async () => {
    await page.getByLabel('Owner suffix').fill('A82F')
    await page.getByLabel('Finder suffix').fill('a82f')
    await page.getByRole('button', { name: 'Check suffixes' }).click()
    await expect(page.getByText('Match: the two suffixes are the same.')).toBeVisible()
    await page.getByLabel('Finder suffix').fill('B91K')
    await page.getByRole('button', { name: 'Check suffixes' }).click()
    await expect(page.getByText('Contradiction: the two suffixes differ.')).toBeVisible()
  })

  await test.step('His routes need a login, and staff are sent to the staff page', async () => {
    const anonymous = await openAs(browser)
    expect((await anonymous.request.get('/api/member2/evidence/anything/versions')).status()).toBe(401)
    const adminA = await loginAsStaff(browser, ADMIN_A)
    await adminA.goto('/evidence/demo')
    await expect(adminA).toHaveURL(/\/admin\/evidence$/)
  })
})
