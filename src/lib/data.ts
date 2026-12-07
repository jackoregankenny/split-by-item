import { emptyRoom, type Member, type Receipt, type RoomState } from '../../shared/room'

export const EVERYONE = 'everyone'
export const HOST = 'host'

/**
 * Member.color indexes into this. Tinted fill, initials in the colour itself,
 * solid bar segment: the way the Revolut UI kit draws initials avatars.
 */
export const PALETTE = [
  { bg: '#E5E6FD', fg: '#4F55F1', bar: '#4F55F1' },
  { bg: '#FCEBD9', fg: '#BF6600', bar: '#F29124' },
  { bg: '#FCE5F2', fg: '#C7388A', bar: '#E950A4' },
  { bg: '#D9F1EB', fg: '#008262', bar: '#00B88D' },
  { bg: '#D9EEFB', fg: '#0076BA', bar: '#1AA3F0' },
  { bg: '#EEF0D4', fg: '#6F7900', bar: '#A3B100' },
]
export const colorOf = (m: Member) => PALETTE[((m.color % PALETTE.length) + PALETTE.length) % PALETTE.length]

export const HOST_MEMBER: Member = { id: HOST, name: 'Jack', initials: 'JK', color: 0, kind: 'host' }

/**
 * Scripted friends, so the demo plays on one screen. The ones with a handle
 * are contacts you add yourself; the others are not in your contacts, so they
 * scan the join code.
 */
export const SIMS: Record<string, Member> = {
  daniel: { id: 'daniel', name: 'Daniel', initials: 'DO', color: 1, kind: 'sim', handle: '@danortiz' },
  hannah: { id: 'hannah', name: 'Hannah', initials: 'HW', color: 2, kind: 'sim', handle: '@hannahw' },
  aoife: { id: 'aoife', name: 'Aoife', initials: 'AB', color: 5, kind: 'sim', handle: '@aoifeb' },
  jonah: { id: 'jonah', name: 'Jonah', initials: 'JN', color: 4, kind: 'sim' },
  maria: { id: 'maria', name: 'Maria', initials: 'MC', color: 3, kind: 'sim' },
}
/** Who you can add from your contacts. Nobody is in the split until you do. */
export const CONTACTS = ['daniel', 'hannah', 'aoife']
/** The scripted friends who turn up, one after the other, while the join code is on screen. */
export const QR_JOINERS = ['jonah', 'maria']

export const TX = { merchant: 'Bramble & Rye', cents: 36044, currency: 'EUR', when: 'Today, 21:42' }
export const CARD = 'Metal ··4821'
export const ADDRESS = '14 Drury Lane, Dublin 2'

/** A new split: the payment, and only the person who paid. */
export function hostRoom(): RoomState {
  return { ...emptyRoom(), tx: TX, members: [HOST_MEMBER] }
}

const all = { host: 1, daniel: 1, hannah: 1, jonah: 1, maria: 1, aoife: 1 }

/**
 * The receipt in src/assets/receipt.webp, read ahead of time: nothing is
 * sent anywhere when the demo "scans" it. `raw` is the line as printed.
 */
export const SAMPLE_LINES: { raw: string; item: Receipt['items'][number] }[] = [
  { raw: '1 LG SPCY CKN RIG', item: { id: 'i1', name: 'Spicy chicken rigatoni', qty: 1, cents: 2945, hint: { daniel: 1, jonah: 1 } } },
  { raw: '1 LG FETT SUPREMO', item: { id: 'i2', name: 'Fettuccine supremo', qty: 1, cents: 2945, hint: { hannah: 1, maria: 1 } } },
  { raw: '1 LG BAKED RAVIOLI', item: { id: 'i3', name: 'Baked ravioli', qty: 1, cents: 2745, hint: { host: 1, hannah: 1 } } },
  { raw: '1 LG SPAG MEAT', item: { id: 'i4', name: 'Spaghetti, meat sauce', qty: 1, cents: 2295, hint: { jonah: 1 } } },
  { raw: '1 LG P-PEPPERONI', item: { id: 'i5', name: 'Pepperoni pizza', qty: 1, cents: 2195, hint: { host: 1, daniel: 1 } } },
  { raw: '2 LG GARLC BRD/MOZ', item: { id: 'i6', name: 'Garlic bread, mozzarella', qty: 2, cents: 2290, hint: all } },
  { raw: '1 LG CALAMARI', item: { id: 'i7', name: 'Calamari', qty: 1, cents: 1795, hint: all } },
  { raw: '1 LG PROS CHICKEN', item: { id: 'i8', name: 'Prosciutto chicken', qty: 1, cents: 3145, hint: { jonah: 1, maria: 1 } } },
  { raw: '1 LG CKN PARM', item: { id: 'i9', name: 'Chicken parmigiana', qty: 1, cents: 3045, hint: { daniel: 1, hannah: 1, aoife: 1 } } },
  { raw: '1 Side Romano Sauc', item: { id: 'i10', name: 'Romano sauce, side', qty: 1, cents: 300, hint: { hannah: 1 } } },
  { raw: '1 Side Marinara', item: { id: 'i11', name: 'Marinara, side', qty: 1, cents: 200, hint: { host: 1 } } },
  { raw: '1 BDAY BROWNIE', item: { id: 'i12', name: 'Birthday brownie', qty: 1, cents: 500, hint: { host: 1, daniel: 1, hannah: 1, jonah: 1, aoife: 1 } } },
  { raw: '1 RASP ICED T', item: { id: 'i13', name: 'Raspberry iced tea', qty: 1, cents: 395, hint: { hannah: 1 } } },
  { raw: '1 STRAWBRY ICED T', item: { id: 'i14', name: 'Strawberry iced tea', qty: 1, cents: 395, hint: { maria: 1 } } },
  { raw: '4 PEPSI', item: { id: 'i15', name: 'Pepsi', qty: 4, cents: 1100, hint: { daniel: 2, host: 1, jonah: 1 } } },
  { raw: '1 MT.DEW', item: { id: 'i16', name: 'Mountain Dew', qty: 1, cents: 275, hint: { jonah: 1 } } },
  { raw: '2 SIERRA MIST', item: { id: 'i17', name: 'Sierra Mist', qty: 2, cents: 550, hint: { hannah: 1, maria: 1 } } },
  { raw: '3 LEMONADE', item: { id: 'i18', name: 'Lemonade', qty: 3, cents: 825, hint: { host: 1, daniel: 1, maria: 1 } } },
]

export const SAMPLE_RECEIPT: Receipt = {
  merchant: 'Bramble & Rye',
  currency: 'EUR',
  source: 'sample',
  items: SAMPLE_LINES.map((line) => line.item),
  // Printed as SERVICE 55.88, which is 20% of the items: that is the tip.
  extras: [
    { label: 'Tax', cents: 2516 },
    { label: 'Tip 20%', cents: 5588, tip: true },
  ],
  totalCents: 36044,
}
