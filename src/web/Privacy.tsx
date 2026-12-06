import { brand } from '../config/brand';
import { Shell, panel } from '../live/Shell';

// Plain-language privacy and safety notice. Every statement here matches what the code does (see docs/HOW_IT_WORKS.md).
const updated = '6 December 2026';

function Block({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-8">
      <h2 id={id} className="h3">{title}</h2>
      <div className="measure mt-2 grid gap-2">{children}</div>
    </section>
  );
}

export function Privacy() {
  return (
    <Shell title="Privacy and safety">
      <article className={`${panel} max-w-3xl`}>
        <h1 className="h2">Privacy and safety</h1>
        <p className="mt-2 text-charcoal-soft">Last updated {updated}. {brand.name} is a student project. This page is written in plain language and is not legal advice.</p>

        <Block id="what" title="What we keep about you">
          <p>When you register: your name, mobile number, blood group (if you know it), sex (only used to work out your waiting time), area, department, year, and the date of your last donation.</p>
          <p>When you sign in with Google: your Google name and email address. We do not see your Google password, and we do not read your mail or post anything.</p>
          <p>We also keep what you agreed to and when, your answers to blood requests, and donations a coordinator records for you.</p>
        </Block>

        <Block id="not" title="What we do not keep">
          <p>No medical records, no photos, no location, no payment details, and no information about patients. Requests never name a patient.</p>
        </Block>

        <Block id="why" title="Why we keep it">
          <p>Only to find people who are able to donate when someone needs blood, to ask them, and to show coordinators who has answered. We do not sell your details, show adverts or use them for anything else.</p>
        </Block>

        <Block id="who" title="Who can see it">
          <p>Coordinators (a short list of named students and staff) can see your name, mobile number, blood group and donation dates. Other students cannot see anything about you.</p>
          <p>Google provides the sign-in. Cloudflare hosts the site and its database. Neither uses your details for its own purposes through this project.</p>
        </Block>

        <Block id="asked" title="When you are asked, and when you are not">
          <p>You are asked only for a blood group you can give, and only when you are able to donate. You are never asked while you are in your waiting time after a donation, while you are marked unavailable, or if you have withdrawn permission to be contacted. A donor is normally asked at most once every 3 days.</p>
          <p>If you turn on alerts on your phone, the alert carries only a short fixed message such as “Blood request: tap to view”. It never contains a blood group, place or name. Details appear only after you open the app.</p>
        </Block>

        <Block id="choices" title="Your choices, at any time">
          <p>In the app you can stop requests, turn off notifications, mark yourself unavailable for 14 days, or delete everything we hold about you. Deleting removes your record, your answers, your notifications, your donations and your sign-in. A short activity log keeps only a number, not your name.</p>
          <p>You can also ask a coordinator to correct or remove your details.</p>
        </Block>

        <Block id="cookies" title="Cookies and storage">
          <p>One sign-in cookie that scripts cannot read, and a short-lived one while signing in. No tracking or advertising cookies. The app saves only its own scripts, styles and fonts on your device so it opens faster and shows an offline page. It never saves your data there.</p>
        </Block>

        <Block id="safety" title="Safety">
          <p>{brand.name} does not give medical advice. The blood bank’s doctor decides whether you can donate. Waiting times shown here are a guide, not a medical decision.</p>
          <p>{brand.name} is not an emergency service and cannot promise that a donor will answer. In an emergency, call the hospital’s blood bank or your local emergency number.</p>
          <p>You must be 18 or older to register. The practice demo uses only invented people.</p>
        </Block>

        <Block id="contact" title="Questions">
          <p>Ask a coordinator through the app, or delete your record yourself. A named person at the host organisation must be published here as the contact before real donor data is collected beyond a pilot.</p>
        </Block>
        <p className="mt-8"><a className="btn btn-quiet" href="/app">Back to the app</a></p>
      </article>
    </Shell>
  );
}
