// Dishwasher (dw) and washer/dryer (wd) from a Zillow listing: { v: 'Yes' | 'No', why } or absent when unknown.
// Yes needs positive evidence (any laundry on site counts; a laundromat nearby does not). No needs an explicit negative
// (laundryFeatures "None", or text like "no dishwasher"). A dishwasher missing from the appliances list stays unknown.
// Order: Zillow's structured appliances/laundry first, then the full description text.
const ON_SITE_LAUNDRY = /\b(washers?|dryers?|laundry|w\/d)\b/i;
const NEARBY = /nearby|near by|around the corner|down the (street|block)|blocks? (away|from)|walking distance|laundromat|laundrette|laundry ?mat/i;
const IN_UNIT = /in[- ]?(the )?(unit|apartment)|in[- ]unit/i;
const NO_DW = /\b(no|without|lacks?)\s+(a\s+|any\s+)?dishwasher|dishwasher\s+(is\s+)?not\s+(included|available)/i;
const NO_WD = /\b(no|without|lacks?)\s+(a\s+|any\s+)?(laundry|washer|dryer|w\/d)/i;

const yes = (why) => ({ v: 'Yes', why: why.slice(0, 140) });
const no = (why) => ({ v: 'No', why: why.slice(0, 140) });
const said = (frag) => `Listing says: "${frag.trim().slice(0, 120)}"`;

export function amenitiesFrom({ appliances = [], laundry = [], desc = '' } = {}) {
  const app = (appliances || []).map(String), lau = (laundry || []).map(String);
  const frags = String(desc || '').split(/[.!?;\n]+/).filter(Boolean);
  const out = {};

  // Dishwasher
  const dwApp = app.find((a) => /dishwasher/i.test(a));
  const dwYes = frags.find((f) => /dishwasher/i.test(f) && !NO_DW.test(f));
  const dwNo = frags.find((f) => NO_DW.test(f));
  if (dwApp) out.dw = yes(`Zillow lists: ${dwApp}`);
  else if (dwYes && !dwNo) out.dw = yes(said(dwYes));
  else if (dwNo && !dwYes) out.dw = no(said(dwNo));

  // Washer/dryer
  const wdApp = app.find((a) => /\b(washer|dryer)\b/i.test(a));
  const realLaundry = lau.filter((l) => l.trim() && !/^(none|no|unknown|n\/a)$/i.test(l.trim()) && !NEARBY.test(l));
  const wdYes = frags.find((f) => !NEARBY.test(f) && !NO_WD.test(f) && ON_SITE_LAUNDRY.test(f));
  const wdNo = frags.find((f) => !NEARBY.test(f) && !IN_UNIT.test(f) && NO_WD.test(f));
  if (wdApp) out.wd = yes(`Zillow lists: ${wdApp}`);
  else if (realLaundry.length) out.wd = yes(`Zillow laundry: ${realLaundry.join(', ')}`);
  else if (wdYes) out.wd = yes(said(wdYes));
  else if (lau.some((l) => /^none$/i.test(l.trim()))) out.wd = no('Zillow laundry: None');
  else if (wdNo) out.wd = no(said(wdNo));
  return out;
}
