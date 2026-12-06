/**
 * Every awareness fact on the site lives here, with its source. The build fails
 * (tests/content.test.ts) if an item has no source, no verification date, or a status that is
 * not allowed. Pages were read on 2026-12-06 (see docs/research/awareness-sources.md).
 *
 * status:
 *   primary   - the official page was read and says this
 *   derived   - arithmetic on a primary figure; `formula` shows it
 *   secondary - only a summary of the official text was read; needs `reviewNote`
 *               and an entry in docs/NEEDS_HUMAN_REVIEW.md
 *   own       - a statement about how DonorLink itself works (not an outside fact)
 */
export type SourceStatus = 'primary' | 'derived' | 'secondary' | 'own';

export interface Source {
  name: string;
  url: string;
}

export interface Fact {
  id: string;
  text: string;
  sources: Source[];
  lastVerified: string;
  status: SourceStatus;
  /** Extra caveat shown under the fact, e.g. "UK figure; Indian blood banks may differ". */
  note?: string;
  formula?: string;
  /** Required for `secondary`: why it needs a doctor's review. */
  reviewNote?: string;
}

export type MythGroup = 'health' | 'process' | 'who';
export interface Myth extends Fact {
  myth: string;
  group: MythGroup;
}
export interface Faq extends Fact {
  question: string;
}

const V = '2026-12-06';

export const SRC = {
  whoIndia: { name: 'WHO India: Blood, blood products and products of human origin', url: 'https://www.who.int/india/health-topics/blood-products' },
  whoFacts: { name: 'WHO fact sheet: Blood safety and availability (12 June 2026)', url: 'https://www.who.int/news-room/fact-sheets/detail/blood-safety-and-availability' },
  whoWho: { name: 'WHO: Who can give blood', url: 'https://www.who.int/campaigns/world-blood-donor-day/who-can-give-blood' },
  ircsDonate: { name: 'Indian Red Cross Society: Donate blood (who can donate)', url: 'https://www.indianredcross.org/ircs/program/bloodbank/camps/' },
  ircsBank: { name: 'Indian Red Cross Society: Blood services', url: 'https://www.indianredcross.org/program/bloodbank/' },
  nbtcSlides: { name: 'Summary of the NBTC 2017 donor selection guideline (AFMC Pune slides)', url: 'https://www.slideshare.net/slideshow/blood-donor-selection-guidelines-2017/182369567' },
  nhsbtTypes: { name: 'NHS Blood and Transplant (UK): Blood types', url: 'https://www.blood.co.uk/why-give-blood/blood-types/' },
  nhsbtComponents: { name: 'NHS Blood and Transplant (UK): Blood components', url: 'https://www.blood.co.uk/why-give-blood/how-blood-is-used/blood-components/' },
  nhsbtWhats: { name: "NHS Blood and Transplant (UK): What's in your blood", url: 'https://www.blood.co.uk/why-give-blood/whats-in-your-blood/' },
  nhsbtUse: { name: 'NHS Blood and Transplant (UK): How blood is used', url: 'https://www.blood.co.uk/why-give-blood/how-blood-is-used/' },
  nhsbtCancer: { name: 'NHS Blood and Transplant (UK): Blood and cancer', url: 'https://www.blood.co.uk/why-give-blood/how-blood-is-used/cancer/' },
  nhsbtSickle: { name: 'NHS Blood and Transplant (UK): Sickle cell', url: 'https://www.blood.co.uk/why-give-blood/demand-for-different-blood-types/sickle-cell/' },
  nhsbtDay: { name: 'NHS Blood and Transplant (UK): What happens on the day', url: 'https://www.blood.co.uk/the-donation-process/what-happens-on-the-day/' },
  nhsbtAfter: { name: 'NHS Blood and Transplant (UK): After your donation', url: 'https://www.blood.co.uk/the-donation-process/after-your-donation/' },
  lbMaking: { name: 'Australian Red Cross Lifeblood: Making a donation', url: 'https://www.lifeblood.com.au/donors/blood-plasma-platelets/making-a-donation' },
  lbDay: { name: 'Australian Red Cross Lifeblood: On the day', url: 'https://www.lifeblood.com.au/donors/blood-plasma-platelets/on-the-day' },
  lbAfter: { name: 'Australian Red Cross Lifeblood: Prepare and aftercare', url: 'https://www.lifeblood.com.au/donors/blood-plasma-platelets/making-a-donation/prepare-and-aftercare' },
  lbMyths: { name: 'Australian Red Cross Lifeblood: What if...? (myth busting)', url: 'https://www.lifeblood.com.au/donors/blood-plasma-platelets/myth-busting' },
  lbPlatelets: { name: 'Australian Red Cross Lifeblood: Platelets', url: 'https://www.lifeblood.com.au/health-professionals/products/blood-components/platelets' },
  pib: { name: 'PIB: Government notifies DPDP Rules (14 Nov 2025)', url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2190014' },
  self: { name: 'DonorLink (this project)', url: '#how' },
} satisfies Record<string, Source>;

const f = (
  id: string,
  text: string,
  sources: Source[],
  status: SourceStatus = 'primary',
  extra: Partial<Pick<Fact, 'note' | 'formula' | 'reviewNote'>> = {},
): Fact => ({ id, text, sources, status, lastVerified: V, ...extra });

const WAIT_REVIEW = 'Waiting periods come from a secondary summary of the NBTC 2017 guideline; sources disagree on some. A blood bank doctor must confirm.';

// ---------------------------------------------------------------- why it matters
export const stats: Fact[] = [
  f('stat.need', 'India needs about 14.6 million units of blood a year.', [SRC.whoIndia], 'primary', {
    note: 'WHO India estimate. Where the figure comes from is disputed, so treat it as an estimate.',
  }),
  f('stat.clock', 'That is roughly one unit of blood every two seconds.', [SRC.whoIndia], 'derived', {
    formula: '14,600,000 units ÷ 31,557,600 seconds in a year = 0.46 units a second, or one unit every 2.2 seconds.',
    note: 'Units, not people. One patient can need several units.',
  }),
  f('stat.shelf', 'Red cells keep for about 35 days and platelets for only 7, so donors are needed all year.', [SRC.nhsbtCancer], 'primary', {
    note: 'UK figures. Indian blood banks may differ slightly.',
  }),
  f('stat.rates', 'Where incomes are higher, more people give: 28.9 donations per 1,000 people in high-income countries, 4.5 in low-income ones.', [SRC.whoFacts], 'primary', {
    note: 'Global WHO figures, not India.',
  }),
];

/** The big number shown for each stat. The test checks the number really appears in the sourced text or formula. */
export const statFigures = [
  { id: 'stat.need', value: 14.6, decimals: 1, label: 'million units of blood needed a year' },
  { id: 'stat.clock', value: 2.2, decimals: 1, label: 'seconds between one unit and the next' },
  { id: 'stat.shelf', value: 35, decimals: 0, label: 'days red cells keep (platelets: 7)' },
  { id: 'stat.rates', value: 28.9, decimals: 1, label: 'donations per 1,000 people in high-income countries (4.5 in low-income)' },
] as const;

// ---------------------------------------------------------------- blood 101
export const components: (Fact & { name: string })[] = [
  { ...f('comp.red', 'Red cells carry oxygen around your body and bring carbon dioxide back to your lungs.', [SRC.nhsbtWhats, SRC.nhsbtComponents]), name: 'Red cells' },
  { ...f('comp.white', 'White cells fight infection. They are part of your body’s defence system.', [SRC.nhsbtComponents]), name: 'White cells' },
  { ...f('comp.platelets', 'Platelets are tiny cells that clump together to help blood clot and stop bleeding.', [SRC.nhsbtWhats, SRC.nhsbtComponents]), name: 'Platelets' },
  { ...f('comp.plasma', 'Plasma is the pale liquid that carries the cells around. It also holds antibodies that fight infection.', [SRC.nhsbtWhats]), name: 'Plasma' },
];

export const blood101: Fact[] = [
  f('b101.split', 'Donated blood can be split into parts (red cells, platelets, plasma). That way one donation can meet the needs of more than one patient.', [SRC.whoFacts]),
  f('b101.abo', 'Your blood group comes from markers on your red cells. There are four main groups: O, A, B and AB. Giving the wrong group can be life-threatening, so groups are always matched.', [SRC.nhsbtTypes]),
  f('b101.rh', 'The Rh factor adds a plus or minus: your group is positive if you have the Rh D marker and negative if you do not. That makes eight groups in all.', [SRC.nhsbtTypes]),
  f('b101.oneg', 'O negative red cells are safe for everyone to receive, which is why O negative is called the universal donor group.', [SRC.nhsbtTypes]),
  f('b101.abpos', 'AB positive people can receive red cells from all eight groups. The table behind the explorer below is checked by tests against the group rules.', [SRC.nhsbtTypes], 'primary', {
    note: 'Red cell donation. The blood bank does the final matching.',
  }),
  f('b101.find', 'You find out your blood group after your first donation.', [SRC.nhsbtTypes]),
  f('b101.demand', 'Around the world demand for blood still outpaces supply, and most blood is needed for care that cannot wait.', [SRC.whoIndia]),
];

// ---------------------------------------------------------------- can I donate?
export const checks: (Fact & { key: string })[] = [
  { ...f('check.age', 'I am 18 to 65 years old.', [SRC.ircsDonate, SRC.whoWho]), key: 'age' },
  { ...f('check.weight', 'I weigh at least 45 kg.', [SRC.ircsDonate], 'primary', {
      note: 'The Indian Red Cross says 45 kg. WHO says at least 50 kg, and many blood banks ask for 50. The blood bank decides.',
    }), key: 'weight' },
  { ...f('check.well', 'I feel well today and have no fever, cold or flu.', [SRC.ircsDonate, SRC.whoWho]), key: 'well' },
  { ...f('check.eat', 'I have eaten regular meals and drunk plenty of fluid today.', [SRC.nhsbtDay, SRC.lbAfter]), key: 'eat' },
];

export const checkExtras: Fact[] = [
  f('check.hb', 'At the centre they test your haemoglobin. About 12.5 g/dL is the usual minimum in India.', [SRC.ircsDonate], 'primary', {
    note: 'WHO lists 12.0 for women and 13.0 for men in many countries.',
  }),
  f('check.interval', 'Men wait 3 months and women 4 months between whole blood donations. If you prefer not to say, we use the longer wait.', [SRC.nbtcSlides], 'secondary', {
    reviewNote: 'Sex-specific intervals come from a secondary summary of the NBTC 2017 guideline. The Indian Red Cross page says 3 months for everyone. A doctor must confirm.',
    note: 'The calculator never counts fewer than 90 days (men) or 120 days (women).',
  }),
];

export const waitReasons: (Fact & { reason: string })[] = [
  { ...f('wait.malaria', 'About 3 months after you recover.', [SRC.nbtcSlides], 'secondary', { reviewNote: WAIT_REVIEW }), reason: 'Malaria' },
  { ...f('wait.dengue', 'About 6 months after you recover.', [SRC.nbtcSlides], 'secondary', { reviewNote: WAIT_REVIEW }), reason: 'Dengue or chikungunya' },
  { ...f('wait.typhoid', 'About 12 months after you recover.', [SRC.nbtcSlides], 'secondary', { reviewNote: WAIT_REVIEW }), reason: 'Typhoid' },
  { ...f('wait.surgery', 'About 12 months after major surgery and about 6 months after minor surgery.', [SRC.nbtcSlides], 'secondary', { reviewNote: WAIT_REVIEW }), reason: 'Surgery' },
  { ...f('wait.transfusion', 'About 12 months.', [SRC.nbtcSlides], 'secondary', { reviewNote: WAIT_REVIEW }), reason: 'If you were given blood' },
  { ...f('wait.dental', 'From a day to several months, depending on the work. WHO says 24 hours for minor work and a month for major work; the Indian guideline summary says 6 months after an extraction.', [SRC.whoWho, SRC.nbtcSlides], 'secondary', { reviewNote: 'WHO and the NBTC summary disagree. ' + WAIT_REVIEW }), reason: 'Dental work' },
  { ...f('wait.vaccine', 'Usually a few weeks (the guideline summary says 14 days after non-live vaccines and 28 days after live ones), and longer for some, such as anti-rabies vaccine.', [SRC.nbtcSlides], 'secondary', { reviewNote: WAIT_REVIEW }), reason: 'Vaccines' },
  { ...f('wait.tattoo', 'Between 6 months (WHO) and 12 months (Indian guideline summary).', [SRC.whoWho, SRC.nbtcSlides], 'secondary', { reviewNote: 'WHO and the NBTC summary disagree. ' + WAIT_REVIEW }), reason: 'Tattoo or piercing' },
  { ...f('wait.pregnancy', 'A long wait: at least 9 months after the birth (WHO) and up to 12 (Indian guideline summary), and not while breastfeeding.', [SRC.whoWho, SRC.nbtcSlides], 'secondary', { reviewNote: 'WHO and the NBTC summary disagree. ' + WAIT_REVIEW }), reason: 'Pregnancy, childbirth and breastfeeding' },
  { ...f('wait.cold', 'Wait until you are well. You cannot donate with a cold, flu, sore throat or other infection.', [SRC.whoWho]), reason: 'Cold, flu or fever' },
];

// ---------------------------------------------------------------- donation day
export const donationDay: (Fact & { title: string })[] = [
  { ...f('day.welcome', 'You show ID and answer a private questionnaire about your health. Be honest: it protects you and the patient.', [SRC.nhsbtDay, SRC.lbDay]), title: 'Registration and questions' },
  { ...f('day.check', 'A nurse does a quick health check. A finger-prick tests your haemoglobin, and your blood pressure is taken. In India they also check your pulse, temperature and weight.', [SRC.lbDay, SRC.nhsbtDay, SRC.ircsDonate]), title: 'A quick health check' },
  { ...f('day.donate', 'You sit or lie in a chair. The donation itself usually takes about 5 to 10 minutes. All the equipment is new, sterile and used once.', [SRC.nhsbtDay, SRC.lbMaking]), title: 'The donation' },
  { ...f('day.rest', 'You rest for at least 15 minutes and have something to drink and eat before you leave.', [SRC.nhsbtDay, SRC.lbAfter]), title: 'Rest and refreshments' },
  { ...f('day.after', 'Over the next day you drink plenty and take it easy. See the aftercare list below.', [SRC.lbAfter]), title: 'Aftercare' },
];

export const donationDayExtra: Fact[] = [
  f('day.time', 'The whole visit takes about an hour, but the donation itself is only a few minutes.', [SRC.lbMaking, SRC.nhsbtDay]),
  f('day.speak', 'Tell the team straight away if you have questions or do not feel right. If anything hurts, say so.', [SRC.lbDay, SRC.nhsbtDay]),
];

// ---------------------------------------------------------------- after you donate
export const aftercare: (Fact & { title: string })[] = [
  { ...f('after.fluids', 'Drink plenty of fluids. Aim for about three glasses in the first three hours.', [SRC.lbAfter, SRC.lbDay]), title: 'Drink up' },
  { ...f('after.eat', 'Have a snack before you leave and eat regular meals for the rest of the day.', [SRC.nhsbtDay, SRC.lbAfter]), title: 'Eat something' },
  { ...f('after.rest', 'Sit when you can. Avoid hard exercise, such as the gym or a long run, and risky activities for at least 12 hours. If your job affects other people’s safety, check the rules.', [SRC.lbAfter]), title: 'Take it easy' },
  { ...f('after.arm', 'Do not carry anything very heavy with the donation arm for the rest of the day. Keep the plaster on for the time the team tells you.', [SRC.nhsbtAfter, SRC.lbAfter]), title: 'Look after your arm' },
  { ...f('after.heat', 'Avoid hot baths and getting overheated on the day. Avoid alcohol.', [SRC.nhsbtDay, SRC.lbAfter]), title: 'Keep cool' },
];

export const dizzy: Fact[] = [
  f('after.dizzy', 'If you feel light-headed, dizzy, hot or shaky, lie down straight away, rest until you feel better, and drink plenty of fluid.', [SRC.nhsbtAfter]),
  f('after.bruise', 'A bruise is common and usually harmless. If the site bleeds, sit down, raise your arm and press on it for at least 5 minutes.', [SRC.nhsbtAfter, SRC.lbAfter]),
  f('after.call', 'Call your blood bank if you feel unwell after donating, or if you have severe pain, numbness, swelling or stiffness in the arm.', [SRC.nhsbtDay, SRC.lbAfter]),
];

// ---------------------------------------------------------------- who your blood helps
export const helps: (Fact & { title: string })[] = [
  { ...f('help.surgery', 'People having surgery, and people hurt in accidents, can lose a lot of blood. Red cells replace what is lost.', [SRC.nhsbtComponents]), title: 'Surgery and accidents' },
  { ...f('help.birth', 'Heavy bleeding in childbirth is one of the most common reasons for transfusion. In lower-income countries, pregnancy complications and severe anaemia in children are leading uses.', [SRC.nhsbtComponents, SRC.whoFacts]), title: 'Childbirth and pregnancy' },
  { ...f('help.cancer', 'People having cancer treatment may need regular transfusions of red cells, plasma or platelets, or all three.', [SRC.nhsbtUse, SRC.nhsbtCancer]), title: 'Cancer treatment' },
  { ...f('help.chronic', 'Some people, such as many with sickle cell disease, need blood transfusions regularly for their whole lives.', [SRC.nhsbtSickle]), title: 'Lifelong conditions' },
  { ...f('help.illness', 'Many people with anaemia and other blood disorders rely on transfusions to stay well.', [SRC.nhsbtUse]), title: 'Anaemia and blood disorders' },
];

// ---------------------------------------------------------------- myths and facts
const m = (
  id: string, group: MythGroup, myth: string, text: string, sources: Source[],
  status: SourceStatus = 'primary', extra: Partial<Pick<Fact, 'note' | 'reviewNote'>> = {},
): Myth => ({ ...f(id, text, sources, status, extra), myth, group });

export const myths: Myth[] = [
  m('myth.weak', 'health', 'Giving blood leaves you weak for days.', 'Most people feel fine afterwards. Drink plenty, eat regular meals, and rest if you feel faint. Your body starts replacing the red cells you gave within 48 hours.', [SRC.lbAfter, SRC.ircsDonate]),
  m('myth.pain', 'health', 'It hurts a lot.', 'Most side effects are small, like a bruise or feeling faint. If anything hurts, tell the team straight away.', [SRC.lbAfter, SRC.nhsbtDay]),
  m('myth.infect', 'health', 'You can catch an infection from donating.', 'Everything that touches your blood is new, sterile and used once. Ask your blood bank to show you the sealed pack.', [SRC.nhsbtDay], 'primary', { note: 'UK practice, which Indian blood banks are also expected to follow.' }),
  m('myth.exercise', 'health', 'You can go straight back to hard exercise and any work.', 'Not on the day. Skip hard exercise and risky activities for at least 12 hours, and carry nothing heavy with that arm for the rest of the day. If your job affects public safety, check the rules.', [SRC.lbAfter, SRC.nhsbtAfter]),
  m('myth.one', 'process', 'One donation is too little to matter.', 'One donation can be split into parts, so it can meet the needs of more than one patient.', [SRC.whoFacts]),
  m('myth.paid', 'process', 'Blood donors get paid, or should be.', 'Donating is voluntary and unpaid. WHO calls voluntary unpaid donors the safest group of donors.', [SRC.whoFacts, SRC.whoIndia]),
  m('myth.time', 'process', 'Donating takes half a day.', 'The donation itself takes about 5 to 10 minutes. The whole visit, with the health check and a rest, is about an hour.', [SRC.nhsbtDay, SRC.lbMaking]),
  m('myth.empty', 'process', 'You should donate on an empty stomach.', 'The opposite. Eat regular meals and drink plenty of fluid beforehand, and skip hard exercise before you donate.', [SRC.nhsbtDay, SRC.lbAfter]),
  m('myth.group', 'process', 'You must know your blood group before you donate.', 'No. You find out your group after your first donation.', [SRC.nhsbtTypes]),
  m('myth.women', 'who', 'Women cannot donate.', 'Women can donate. The same checks apply: age, weight and haemoglobin. Being on your period does not stop you, but iron matters, so eat iron-rich food. Ask your blood bank how long women wait between donations.', [SRC.lbMyths, SRC.whoWho]),
  m('myth.tattoo', 'who', 'A tattoo means you can never donate.', 'A tattoo means a wait, not a ban. WHO says 6 months in many places and an Indian guideline summary says 12 months, so ask your blood bank.', [SRC.whoWho, SRC.nbtcSlides], 'secondary', { reviewNote: 'WHO and the NBTC summary disagree on the tattoo wait. A doctor must confirm.' }),
  m('myth.bp', 'who', 'High blood pressure always rules you out.', 'It depends. They check your blood pressure on the day, and in some countries people on blood pressure medicine can donate if it is well controlled. The doctor decides.', [SRC.lbMyths], 'primary', { note: 'Australian rule. Ask your Indian blood bank.' }),
  m('myth.meds', 'who', 'Any medicine means you cannot donate.', 'Some medicines are fine and some mean a wait. Tell the doctor everything you take; they decide.', [SRC.lbMyths, SRC.lbAfter]),
  m('myth.common', 'who', 'My blood group is common, so I am not needed.', 'Every group is needed. Hospitals need donors from all eight groups.', [SRC.nhsbtTypes]),
  m('myth.cold', 'who', 'A little cold is no problem.', 'You cannot donate with a cold, flu, sore throat or other infection. Wait until you are well.', [SRC.whoWho]),
];

// ---------------------------------------------------------------- FAQ
const q = (id: string, question: string, text: string, sources: Source[], status: SourceStatus = 'primary', extra: Partial<Pick<Fact, 'note' | 'reviewNote'>> = {}): Faq => ({
  ...f(id, text, sources, status, extra), question,
});

export const faqs: Faq[] = [
  q('faq.safe', 'Is it safe to donate?', 'Donating is done with new, sterile equipment used once, and staff watch you throughout. WHO also says every donation should be screened for infections before it is used.', [SRC.nhsbtDay, SRC.lbAfter, SRC.whoFacts]),
  q('faq.paid', 'Will I be paid?', 'No. Donating is voluntary and unpaid, and that is the safest system for patients, says WHO. The Indian Red Cross collects blood only from voluntary donors.', [SRC.whoFacts, SRC.ircsBank]),
  q('faq.often', 'How often can I donate?', 'Men wait about 3 months and women about 4 months between whole blood donations. Use the date calculator above.', [SRC.nbtcSlides], 'secondary', { reviewNote: 'Interval from a secondary summary of the NBTC 2017 guideline; a doctor must confirm.' }),
  q('faq.needles', 'I am scared of needles. What can I do?', 'Tell the team you are nervous. They check on you the whole time, and you can tell them immediately if something does not feel right. Many first-timers bring a friend.', [SRC.lbAfter, SRC.lbDay]),
  q('faq.meds', 'I take medicine. Can I still donate?', 'Maybe. Some medicines are fine and some mean a wait. Tell the doctor at the centre about everything you take, and they will decide.', [SRC.lbMyths, SRC.lbAfter]),
  q('faq.group', 'I do not know my blood group.', 'That is fine. You find out after your first donation. In DonorLink, you can register as “I don’t know yet”, and we will not send you requests until you know.', [SRC.nhsbtTypes]),
  q('faq.time', 'How long does it take?', 'The donation itself is about 5 to 10 minutes. The whole visit is about an hour.', [SRC.nhsbtDay, SRC.lbMaking]),
  q('faq.who', 'Who can donate?', 'Healthy people aged 18 to 65 who weigh at least 45 kg (50 kg at some blood banks) and pass the health check on the day. The blood bank’s doctor decides.', [SRC.ircsDonate, SRC.whoWho]),
  q('faq.cold', 'Can I donate if I have a cold?', 'No. Wait until you are completely well.', [SRC.whoWho]),
  q('faq.eat', 'Should I eat before I donate?', 'Yes. Eat regular meals, drink plenty of fluid, and skip hard exercise beforehand.', [SRC.nhsbtDay, SRC.lbAfter]),
  q('faq.under18', 'Can I register if I am under 18?', 'No. You must be 18 or older to donate and to register on DonorLink. Come back when you are 18.', [SRC.ircsDonate]),
  q('faq.data', 'Who sees my details on DonorLink?', 'Only coordinators see your phone number and blood group. You can see and change your own details, and you can delete everything at any time. We never contact you while you are cooling down.', [SRC.self], 'own'),
  q('faq.notify', 'What will notifications say?', 'Only short messages like “Blood request: tap to view”. Details such as blood group or place appear after you open the app.', [SRC.self], 'own'),
  q('faq.say', 'Can I say no to a request?', 'Always. Tap “Can’t this time”, or “Ask me later”. Nobody will ask you why.', [SRC.self], 'own'),
];

export const ownPromises: Fact[] = [
  f('own.1', 'Register once. We keep track of your waiting period for you.', [SRC.self], 'own'),
  f('own.2', 'You are asked only when you are eligible and your group is needed.', [SRC.self], 'own'),
  f('own.3', 'Only coordinators see your details. You can delete everything at any time.', [SRC.self], 'own'),
];

export const ALL_ITEMS: Fact[] = [
  ...stats, ...components, ...blood101, ...checks, ...checkExtras, ...waitReasons,
  ...donationDay, ...donationDayExtra, ...aftercare, ...dizzy, ...helps, ...myths, ...faqs, ...ownPromises,
];

/** Unique outside sources actually used, for the footer "Sources" list. */
export function usedSources(): { source: Source; lastVerified: string }[] {
  const map = new Map<string, { source: Source; lastVerified: string }>();
  for (const item of ALL_ITEMS) {
    for (const s of item.sources) {
      if (s.url.startsWith('#')) continue;
      const prev = map.get(s.url);
      if (!prev || prev.lastVerified < item.lastVerified) map.set(s.url, { source: s, lastVerified: item.lastVerified });
    }
  }
  return [...map.values()].sort((a, b) => a.source.name.localeCompare(b.source.name));
}
