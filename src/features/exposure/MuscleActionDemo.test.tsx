import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { PMR_SEQUENCE } from '../../domain/catalogs'
import { AnatomyDetail, MuscleActionDemo, anatomy } from './MuscleActionDemo'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('maps every active region to a named exercise with neutral and fully engaged poses', () => {
  const { rerender, container } = render(<MuscleActionDemo region="fists" progress={0} />)
  for (const { id } of PMR_SEQUENCE) {
    for (const progress of [0, 1]) {
      rerender(<MuscleActionDemo region={id} progress={progress} />)
      expect(screen.getByRole('img').getAttribute('aria-label')).toContain(anatomy[id][0])
      const image = container.querySelector('img')!
      expect(image.src).toContain('/pmr/' + id + '.webp')
      expect([image.style.left, image.style.top]).toEqual(Array(2).fill(progress ? '-500%' : '0%'))
    }
  }
})

it('keeps reduced-motion previews still and permits manual pose inspection', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const { container } = render(<AnatomyDetail region={PMR_SEQUENCE[0]} paused />)
  expect(screen.getByRole('button', { name: '播放演示' })).toBeTruthy()
  const slider = screen.getByRole('slider')
  fireEvent.change(slider, { target: { value: 7 } })
  const img = container.querySelector('img')!
  expect([img.style.left, img.style.top]).toEqual(['-100%', '-100%'])
  fireEvent.click(screen.getByRole('button', { name: '放大肌肉' }))
  expect(screen.getByRole('button', { name: '还原大小' })).toBeTruthy()
})
