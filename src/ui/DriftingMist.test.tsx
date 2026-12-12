import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { DriftingMist } from './DriftingMist'
import { mistField } from './mistField'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('drifts, clears the entire swipe and gradually mixes fog back in', () => {
  const field = mistField(390, 840)
  const data = new Uint8ClampedArray(field.w * field.h * 4)
  const middle = () => data[(140 * field.w + 65) * 4 + 3]
  field.draw(data, 0, 0)
  const initial = data.slice()
  field.draw(data, 3, 0)
  expect(data.some((value, i) => value !== initial[i])).toBe(true)
  const before = middle()
  field.scatter({ x: 10, y: 420 }, { x: 380, y: 420 })
  field.draw(data, 3, 0)
  expect(middle()).toBe(0)
  for (let i = 0; i < 90; i++) field.draw(data, 3, 0.09)
  expect(Math.abs(middle() - before)).toBeLessThanOrEqual(1)
})

it('leaves buttons alone and only animates on a swipe in reduced motion mode', () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn(() => 123),
  )
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  const ctx = {
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: vi.fn(),
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
  const { getByRole, unmount } = render(
    <div id="root">
      <DriftingMist />
      <button>开始</button>
      <main />
    </div>,
  )
  const point = { pointerId: 1, isPrimary: true, buttons: 1, button: 0, clientX: 20, clientY: 50 }
  fireEvent.pointerDown(getByRole('button'), point)
  fireEvent.pointerMove(window, { ...point, clientX: 320 })
  expect(requestAnimationFrame).not.toHaveBeenCalled()
  fireEvent.pointerDown(getByRole('main'), point)
  fireEvent.pointerMove(window, { ...point, clientX: 320 })
  expect(requestAnimationFrame).toHaveBeenCalledTimes(1)
  unmount()
  expect(cancelAnimationFrame).toHaveBeenCalledWith(123)
})
