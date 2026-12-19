/* The customer's invoice (invoice.js, drawn on his own device) writes the order's date as DD/MM/YYYY whatever form the order stores it in.
   The stored form is what `ar-DZ` writes: "29‏/11‏/2026" with invisible right-to-left marks — it used to be cut at 10 characters and came out as "2920/11/". */
import { readFileSync } from 'node:fs';
const GQInv = new Function(readFileSync(new URL('./invoice.js', import.meta.url), 'utf8') + '\n;return GQInv;')();
let pass = 0, fail = 0; const ck = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  → ' + x)); c ? pass++ : fail++; };
const d = v => GQInv.data('Ord1', { date: v, items: [], totalDZD: 1000, receiveMethod: 'email', receiveContact: 'a@b.co', paymentMethod: 'baridimob', status: 'done' }).date;
const real = new Date('2026-11-29T10:00:00Z').toLocaleDateString('ar-DZ', { timeZone: 'Africa/Algiers' });
ck('the real ar-DZ string of 29 Nov 2026 → 29/11/2026', d(real) === '29/11/2026', JSON.stringify([real, d(real)]));
for (const [v, w] of [['29\u200f/11\u200f/2026', '29/11/2026'], ['2026-11-20', '20/11/2026'], ['2026/11/05', '05/11/2026'], ['٢٩/١١/٢٠٢٦', '29/11/2026'], ['۲۹/۱۱/۲۰۲۶', '29/11/2026'], ['5/3/2026', '05/03/2026'], ['\u200f29\u200f/\u200f11\u200f/\u200f2026', '29/11/2026']])
  ck(`«${JSON.stringify(v)}» → ${w}`, d(v) === w, d(v));
ck('nothing parseable → the text cleaned of marks and cut to 10 characters, never a thrown error', d('soon\u200f') === 'soon' && d('') === '' && d(undefined) === '' && d(null) === '', JSON.stringify([d('soon\u200f'), d('')]));
ck('an impossible date (month 13, day 45) is not made up into a different date: the text is kept as it is', d('45/13/2026') === '45/13/2026', d('45/13/2026'));
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
