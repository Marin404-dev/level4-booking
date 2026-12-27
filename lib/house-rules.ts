import { formatHour } from './time'

export type Drawing = 'refund' | 'move' | 'late' | 'hours' | 'people' | 'rice' | 'smoke' | 'paddle'
export type DrawnRule = { drawing: Drawing; title: string; text: string }
export type RuleSettings = { open_hour: number; close_hour: number; max_hours_per_day: number }

/** What can cost a customer money. Shown before they pay. */
export const BEFORE_PAYING: DrawnRule[] = [
  { drawing: 'refund', title: 'No refunds', text: 'A paid booking can be moved, not refunded.' },
  { drawing: 'move', title: '24 hours to move it', text: 'Tell us at least this long before you play.' },
  { drawing: 'late', title: '15 minutes late', text: 'After that, your court may go to other players.' },
]

/** The owner's poster, shortened. Hours and the limit come from Settings, so this never disagrees with the app. */
export function houseRules(s: RuleSettings): { drawn: DrawnRule[]; rest: { title: string; rules: string[] }[] } {
  return {
    drawn: [
      { drawing: 'refund', title: 'No refunds', text: 'A paid booking can be moved, not refunded.' },
      { drawing: 'move', title: '24 hours', text: 'to move a booking. Tell us before then.' },
      { drawing: 'late', title: '15 minutes late', text: 'Then your court may go to other players.' },
      { drawing: 'hours', title: s.max_hours_per_day === 1 ? '1 hour' : `${s.max_hours_per_day} hours`, text: 'at most for each booking.' },
      { drawing: 'people', title: '10 people', text: 'at most on one court.' },
      { drawing: 'rice', title: 'No rice meals', text: 'on the court.' },
      { drawing: 'smoke', title: 'No smoking', text: 'or vaping, anywhere here.' },
      { drawing: 'paddle', title: 'Break it, pay for it', text: 'Damaged equipment is charged to the player.' },
    ],
    rest: [
      { title: 'Booking', rules: [
        `Open every day, ${formatHour(s.open_hour)} to ${formatHour(s.close_hour)}.`,
        'Online bookings come first. Walk-ins are welcome, and pay online too.',
        'Only management runs open play.',
      ] },
      { title: 'Playing', rules: [
        'Be a good sport, to players and staff.',
        'Staff may take unruly players off the court, and refuse entry to anyone known to break these rules.',
      ] },
      { title: 'Good to know', rules: [
        'Play safely. We aren’t liable for injuries here.',
        'Keep an eye on your things. We aren’t responsible for lost belongings.',
        'We may add rules to keep players safe and the courts running well.',
      ] },
    ],
  }
}
