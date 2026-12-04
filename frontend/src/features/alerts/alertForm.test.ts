import { describe, expect, it } from 'vitest'
import { emptyEntity, emptyForm, fieldErrors, publishProblems, toRequest } from './alertForm'

const start = '2026-12-10T08:00:00+01:00'

describe('toRequest', () => {
  it('trims texts and sends empty fields as null', () => {
    const form = emptyForm(start, [emptyEntity({ routeId: 'r7', directionId: 1 })])
    form.texts[0] = { language: 'hr', header: '  Radovi  ', description: ' ', url: '' }

    expect(toRequest(form)).toEqual({
      cause: 'Construction',
      effect: 'Detour',
      severity: 'Warning',
      texts: [{ language: 'hr', header: 'Radovi', description: null, url: null }],
      periods: [{ start, end: null }],
      entities: [{ agencyId: null, routeId: 'r7', routeType: null, directionId: 1, stopId: null }],
    })
  })
})

describe('publishProblems', () => {
  const now = new Date('2026-12-10T12:00:00+01:00')

  it('is empty for a complete alert', () => {
    const form = emptyForm(start, [emptyEntity({ stopId: 's1' })])
    form.texts[0].header = 'Radovi'
    expect(publishProblems(form, now)).toEqual([])
  })

  it('lists what is missing', () => {
    const form = emptyForm(start)
    form.periods = [{ start, end: '2026-12-10T09:00:00+01:00' }]
    expect(publishProblems(form, now)).toEqual([
      'Upiši naslov.',
      'Dodaj liniju, stanicu ili cijelu mrežu.',
      'Sva razdoblja su već prošla.',
    ])
  })
})

describe('fieldErrors', () => {
  it('maps backend keys to editor keys', () => {
    expect(
      fieldErrors({ 'texts[0].Header': ['Naslov je obavezan.'], 'periods[1].End': ['A', 'B'] }),
    ).toEqual({
      'texts.0.header': 'Naslov je obavezan.',
      'periods.1.end': 'A B',
    })
  })
})
