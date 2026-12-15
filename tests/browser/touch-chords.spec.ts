import { test, expect, type Page } from '@playwright/test'

test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })

async function openTimed(page: Page) {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'))
  await page.goto('/?renderer=canvas')
  await page.locator('#seed').fill('42')
  await page.locator('#start').tap()
  const tick = (ms = 32) => page.clock.runFor(ms)
  await tick()
  return { tick, errors }
}

async function play(page: Page) {
  const session = await page.context().newCDPSession(page)
  const { tick, errors } = await openTimed(page)
  type Touch = { x: number; y: number; id: number }
  let next = 1
  const points = new Map<number, Touch>()
  const send = (type: 'touchStart' | 'touchEnd' | 'touchMove' | 'touchCancel', touchPoints: Touch[]) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints })
  async function down(name: string) {
    const box = await page.locator('[data-act=' + name + ']').boundingBox()
    if (!box) throw new Error('Missing button ' + name)
    const id = next++
    points.set(id, { x: box.x + box.width / 2, y: box.y + box.height / 2, id })
    await send('touchStart', [...points.values()])
    return id
  }
  async function up(id: number) {
    await send('touchEnd', [points.get(id)!])
    points.delete(id)
  }
  async function off(id: number) {
    points.set(id, { x: 1, y: 1, id })
    await send('touchMove', [...points.values()])
  }
  async function cancel() {
    await send('touchCancel', [])
    points.clear()
  }
  const pose = async () => (await page.locator('#board').getAttribute('data-pose'))!.split(',').map(Number)
  const locks = () => page.locator('#locks').innerText()
  return { down, up, off, cancel, tick, pose, locks, errors }
}

test.describe('touch chords', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'CDP requires Chromium')

  test('a second thumb can turn then drop while Down remains held', async ({ page }) => {
    const pad = await play(page)
    const first = await pad.down('down')
    await pad.tick(96)
    await pad.up(await pad.down('cw'))
    await pad.tick()
    expect((await pad.pose())[2]).toBe(1)
    await pad.up(await pad.down('drop'))
    await pad.tick()
    expect(await pad.locks()).toBe('17')
    await pad.up(first)
    await pad.tick(160)
    expect((await pad.pose())[1]).toBe(14)
    expect(pad.errors).toEqual([])
  })

  for (const action of ['left', 'right', 'down']) {
    for (const ending of ['commit', 'slide', 'cancel'] as const) {
      test(action + ' + Drop: ' + ending, async ({ page }) => {
        const pad = await play(page)
        const primary = await pad.down(action)
        const drop = await pad.down('drop')
        await pad.tick()
        expect(await pad.locks()).toBe('18')
        if (ending === 'cancel') {
          await pad.cancel()
        } else {
          if (ending === 'slide') await pad.off(drop)
          await pad.up(drop)
          await pad.up(primary)
        }
        await pad.tick()
        expect(await pad.locks()).toBe(ending === 'commit' ? '17' : '18')
        const stopped = await pad.pose()
        await pad.tick(160)
        expect(await pad.pose()).toEqual(stopped)
        expect(pad.errors).toEqual([])
      })
    }
  }

  test('newest direction owns repeats, prior direction resumes only after a new delay', async ({ page }) => {
    const pad = await play(page)
    const left = await pad.down('left')
    const right = await pad.down('right')
    await pad.tick(144)
    expect((await pad.pose())[0]).toBe(5)
    await pad.up(right)
    await pad.tick(96)
    expect((await pad.pose())[0]).toBe(5)
    await pad.tick(48)
    expect((await pad.pose())[0]).toBe(4)
    await pad.up(left)
    await pad.tick(144)
    expect((await pad.pose())[0]).toBe(4)
  })

  test('two alias owners keep Down live until the last release', async ({ page }) => {
    const pad = await play(page)
    const id = await pad.down('down')
    await page.keyboard.down('ArrowDown')
    await pad.up(id)
    await pad.tick(112)
    expect((await pad.pose())[1]).toBe(11)
    await page.keyboard.up('ArrowDown')
    await pad.tick(112)
    expect((await pad.pose())[1]).toBe(11)
  })

  test('an overlapping one-shot and a third contact do not fire', async ({ page }) => {
    const pad = await play(page)
    const first = await pad.down('cw')
    const duplicate = await pad.down('cw')
    await pad.up(duplicate)
    await pad.tick()
    expect((await pad.pose())[2]).toBe(0)
    const second = await pad.down('down')
    await pad.up(await pad.down('drop'))
    await pad.tick(96)
    expect(await pad.locks()).toBe('18')
    await pad.up(first)
    await pad.up(second)
    await pad.tick()
    expect((await pad.pose())[2]).toBe(1)
  })

  for (const barrier of ['pause', 'hold', 'blur', 'restart']) {
    test('pending Drop cannot cross ' + barrier, async ({ page }) => {
      const pad = await play(page)
      const stale = await pad.down('drop')
      if (barrier === 'blur') await page.evaluate(() => window.dispatchEvent(new Event('blur')))
      else await pad.up(await pad.down(barrier === 'hold' ? 'hold' : 'pause'))
      await pad.tick()
      if (barrier === 'hold') {
        await expect(page.locator('#board')).toHaveAttribute('data-mold', 'bar_3')
      } else {
        await expect(page.locator('#pause-panel')).toBeVisible()
        await page.locator(barrier === 'restart' ? '#restart' : '#resume').press('Enter')
      }
      await pad.up(stale)
      await pad.tick()
      expect(await pad.locks()).toBe('18')
      await pad.up(await pad.down('drop'))
      await pad.tick()
      expect(await pad.locks()).toBe('17')
      expect(pad.errors).toEqual([])
    })
  }

  test('lost capture cancels a pending turn without canceling its partner', async ({ page }) => {
    const pad = await play(page)
    await page.evaluate(() => document.addEventListener('pointerdown', e => {
      document.body.dataset.contact = String(e.pointerId)
    }, true))
    const first = await pad.down('down')
    const second = await pad.down('cw')
    await page.locator('[data-act=cw]').evaluate(el => el.releasePointerCapture(Number(document.body.dataset.contact)))
    await pad.up(second)
    await pad.tick(112)
    expect(await pad.pose()).toEqual([4, 11, 0])
    await pad.up(first)
  })

  test('a delayed identified compatibility click cannot activate newly exposed UI', async ({ page }) => {
    const pad = await play(page)
    await page.evaluate(() => document.addEventListener('pointerdown', e => {
      if (e.target instanceof Element && e.target.closest('[data-act=pause]')) {
        document.body.dataset.contact = String(e.pointerId)
      }
    }, true))
    const pending = await pad.down('pause')
    const other = await pad.down('left')
    await pad.up(pending)
    await pad.up(other)
    await expect(page.locator('#pause-panel')).toBeVisible()
    await page.locator('#pause-panel').dispatchEvent('pointerdown', {pointerId: 900, pointerType: 'touch'})
    await page.locator('#resume').evaluate(el => {
      el.dispatchEvent(new PointerEvent('click', {
        bubbles: true, cancelable: true, detail: 1, pointerType: 'touch',
        pointerId: Number(document.body.dataset.contact),
      }))
    })
    expect(await page.locator('#pause-panel').isVisible()).toBe(true)
    await page.locator('#resume').tap()
    expect(await page.locator('#pause-panel').isVisible()).toBe(false)
  })

  test('a primary pending Drop needs capture at release even without a move', async ({ page }) => {
    const pad = await play(page)
    await page.evaluate(() => document.addEventListener('pointerdown', e => {
      document.body.dataset.contact = String(e.pointerId)
    }, true))
    const stale = await pad.down('drop')
    await page.locator('[data-act=drop]').evaluate(el => el.releasePointerCapture(Number(document.body.dataset.contact)))
    await pad.up(stale)
    await pad.tick()
    expect(await pad.locks()).toBe('18')
  })

  test('a detached directional capture stops repeating before the next physical event', async ({ page }) => {
    const pad = await play(page)
    await page.evaluate(() => document.addEventListener('pointerdown', e => {
      document.body.dataset.contact = String(e.pointerId)
    }, true))
    const stale = await pad.down('left')
    await pad.tick()
    await page.locator('[data-act=left]').evaluate(el => el.releasePointerCapture(Number(document.body.dataset.contact)))
    await pad.tick(160)
    expect((await pad.pose())[0]).toBe(3)
    await pad.up(stale)
  })

  for (const first of ['touch', 'keyboard', 'focused key']) {
    test('same turn is coalesced across ' + first + ' and a second input', async ({ page }) => {
      const pad = await play(page)
      if (first === 'focused key') await page.locator('[data-act=cw]').focus()
      if (first === 'touch') {
        const turn = await pad.down('cw')
        await page.keyboard.press('x')
        await pad.up(turn)
      } else {
        const key = first === 'focused key' ? 'Space' : 'x'
        await page.keyboard.down(key)
        await pad.up(await pad.down('cw'))
        await page.keyboard.up(key)
      }
      await pad.tick()
      expect((await pad.pose())[2]).toBe(1)
      expect(await pad.locks()).toBe('18')
    })
  }
})

test('focused Space plus a native tap turns once, then fresh touch drops once', async ({ page }) => {
  const { tick, errors } = await openTimed(page)
  const cw = page.locator('[data-act=cw]')
  await cw.focus()
  await page.keyboard.down('Space')
  await cw.tap()
  await page.keyboard.up('Space')
  await tick()
  expect(await page.locator('#board').getAttribute('data-pose')).toBe('4,13,1')
  await page.locator('[data-act=drop]').tap()
  await tick()
  expect(await page.locator('#locks').innerText()).toBe('17')
  expect(errors).toEqual([])
})
