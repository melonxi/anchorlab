import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DEFAULT_COPING_CARDS } from '../../domain/catalogs'
import { CopingCards, PocketNote } from './CopingCards'

afterEach(cleanup)
const a = { id: 'a', createdAt: 1, text: '停下来。' }
const b = { id: 'b', createdAt: 2, text: '慢慢来。' }
it('keeps the selected card while the deck order changes and wraps the pager', () => {
  const { rerender } = render(<CopingCards cards={[a, b]} />)
  fireEvent.click(screen.getByLabelText('上一张'))
  expect(screen.getByRole('blockquote').textContent).toBe(b.text)
  rerender(<CopingCards cards={[b, a]} />)
  expect(screen.getByRole('blockquote').textContent).toBe(b.text)
  fireEvent.click(screen.getByLabelText('下一张'))
  expect(screen.getByRole('blockquote').textContent).toBe(a.text)
})
it('preserves long notes and hides irrelevant controls with one or zero cards', () => {
  const text = '第一行\n' + '慢一点。'.repeat(70)
  const { rerender } = render(<CopingCards cards={[{ ...a, text }]} />)
  expect(screen.getByRole('blockquote').textContent).toBe(text)
  expect(screen.queryByLabelText('下一张')).toBeNull()
  rerender(<CopingCards cards={[]} />)
  expect(screen.queryByText('编辑这张')).toBeNull()
  expect(screen.getByText('写一张卡')).toBeTruthy()
})
it('shows the compact note in a practice without management controls', () => {
  const next = vi.fn()
  const { rerender } = render(<PocketNote cards={[a, b]} index={1} next={next} />)
  expect(screen.getByRole('blockquote').textContent).toBe(b.text)
  fireEvent.click(screen.getByText('换一张'))
  expect(next).toHaveBeenCalledOnce()
  rerender(<PocketNote cards={[a]} index={1} next={next} />)
  expect(screen.queryByRole('button')).toBeNull()
})

it('matches all seven starter messages and removes unrelated art after an edit', () => {
  const { rerender } = render(<CopingCards cards={[]} />)
  const themes = new Set()
  for (const card of DEFAULT_COPING_CARDS) {
    rerender(<CopingCards cards={[card]} />)
    const quote = screen.getByRole('blockquote')
    expect(quote.textContent).toBe(card.text)
    expect(quote.parentElement?.dataset.motif).toBeTruthy()
    themes.add(quote.parentElement?.dataset.motif)
  }
  expect(themes.size).toBe(7)
  const edited = { ...DEFAULT_COPING_CARDS[0], text: '我会认真听你说。' }
  rerender(<CopingCards cards={[edited]} />)
  expect(screen.getByRole('blockquote').parentElement?.dataset.motif).toBeUndefined()
  rerender(<CopingCards cards={[{ ...edited, text: '像海浪一样。' }]} />)
  expect(screen.getByRole('blockquote').parentElement?.dataset.motif).toBe('wave')
})
it('lets a home reader turn cards without showing management actions', () => {
  render(<CopingCards cards={[a, b]} readOnly />)
  fireEvent.click(screen.getByLabelText('下一张'))
  expect(screen.getByRole('blockquote').textContent).toBe(b.text)
  expect(screen.queryByText('编辑这张')).toBeNull()
  expect(screen.queryByText('写一张卡')).toBeNull()
})
