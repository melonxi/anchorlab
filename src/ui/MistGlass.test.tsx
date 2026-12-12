import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MistGlass } from './MistGlass'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('wipes between pointer samples, excludes buttons and cancels condensation on unmount', () => {
  vi.useFakeTimers()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  const gradient = () => ({ addColorStop: vi.fn() })
  const ctx = {
    drawImage: vi.fn(),
    fillRect: vi.fn(),
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    save: vi.fn(),
    restore: vi.fn(),
    scale: vi.fn(),
    setTransform: vi.fn(),
    beginPath: vi.fn(),
    ellipse: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
  const { getByRole, unmount } = render(
    <div id="root">
      <MistGlass />
      <button>开始</button>
      <main />
    </div>,
  )
  const point = { pointerId: 1, isPrimary: true, buttons: 1, button: 0, clientX: 20, clientY: 50 }
  ctx.fillRect.mockClear()
  ctx.drawImage.mockClear()
  fireEvent.pointerDown(getByRole('button'), point)
  expect(ctx.fillRect).not.toHaveBeenCalled()
  fireEvent.pointerDown(getByRole('main'), point)
  fireEvent.pointerMove(window, { ...point, clientX: 320 })
  expect(ctx.fillRect.mock.calls.length).toBeGreaterThan(10)
  fireEvent.pointerCancel(window, point)
  ctx.fillRect.mockClear()
  fireEvent.pointerMove(window, point)
  expect(ctx.fillRect).not.toHaveBeenCalled()
  vi.advanceTimersByTime(2699)
  expect(ctx.drawImage).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  expect(ctx.drawImage).toHaveBeenCalledTimes(1)
  unmount()
  vi.advanceTimersByTime(5000)
  expect(ctx.drawImage).toHaveBeenCalledTimes(1)
})
