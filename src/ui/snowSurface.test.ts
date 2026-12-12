import { expect, it } from 'vitest'
import { grow, ledge, profile, settle } from './snowSurface'

it('deposits a flake only where its path crosses the current snow line', () => {
  const edge = ledge(20, 100, 120, 20, 8)
  expect(settle(edge, 10, 90, 101, 2)).toBe(false)
  expect(settle(edge, 80, 101, 105, 2)).toBe(false)
  expect(settle(edge, 80, 90, 101, 2)).toBe(true)
  expect(profile(edge, 0.5).top).toBe(98)
  expect(profile(edge, 0.25).top).toBe(100)
  expect(settle(edge, 80, 97, 99, 2)).toBe(true)
  expect(profile(edge, 0.5).top).toBe(96)
})

it('follows the crown of a circular button and sheds powder at its steep sides', () => {
  const orb = ledge(10, 50, 200, 100, 14)
  grow(orb, 30)
  expect(profile(orb, 0.5).base).toBe(50)
  expect(profile(orb, 0.2).base).toBeCloseTo(70)
  expect(profile(orb, 0).taper).toBe(0)
  expect(settle(orb, 12, 0, 200, 3)).toBe(false)
})

it('builds a continuous ground layer and limits buildup after a long session', () => {
  const ground = ledge(0, 800, 390, 0, 40, true)
  const button = ledge(0, 100, 140, 20, 8)
  grow(ground, 5)
  const early = profile(ground, 0.5).top
  grow(ground, 500)
  expect(profile(ground, 0.5).top).toBeLessThan(early)
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    expect(profile(ground, t).top).toBeLessThan(800)
    expect(profile(ground, t).top).toBeGreaterThanOrEqual(760)
  }
  grow(button, 500)
  for (let i = 0; i < 100; i++) settle(button, 70, 85, 100, 5)
  expect(profile(button, 0.5).top).toBeGreaterThanOrEqual(92)
})
