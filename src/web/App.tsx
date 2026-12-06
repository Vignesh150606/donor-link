import { brand } from '../config/brand';
import { routes } from '../config/routes';
import { Mark } from './art';
import { Thread } from './Thread';
import { Blood101, Explorer, Hero, Why } from './sections-learn';
import { After, DonationDay, Faq, Footer, Helps, How, Myths, SelfCheck } from './sections-act';

const NAV = [
  { href: '#blood', label: 'Blood 101' },
  { href: '#check', label: 'Can I donate?' },
  { href: '#myths', label: 'Myths' },
  { href: '#faq', label: 'FAQ' },
  { href: routes.demo, label: 'Demo' },
];

function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-charcoal/15 bg-paper/95 backdrop-blur">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-5">
        <a href="#top" className="flex min-h-11 items-center gap-2 no-underline">
          <Mark size={30} />
          <span className="font-display text-xl">{brand.name}</span>
        </a>
        <nav aria-label="Sections" className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="inline-flex min-h-11 items-center rounded-[12px] px-3 no-underline hover:bg-paper-deep">{n.label}</a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <details className="relative md:hidden">
            <summary className="btn btn-quiet !px-3" aria-label="Open the section menu">Menu</summary>
            <nav aria-label="Sections (mobile)" className="absolute right-0 top-12 w-56 rounded-[12px] border-2 border-charcoal bg-paper p-2 shadow-lg">
              {NAV.map((n) => (
                <a key={n.href} href={n.href} className="flex min-h-11 items-center rounded-[8px] px-3 no-underline hover:bg-paper-deep">{n.label}</a>
              ))}
            </nav>
          </details>
          <a href={routes.register} className="btn btn-primary !px-4">Register</a>
        </div>
      </div>
    </header>
  );
}

export function App() {
  return (
    <>
      <a href="#main" className="skip-link">Skip to the content</a>
      <span id="top" />
      <Header />
      <main id="main">
        <Thread>
          <Hero />
          <Why />
          <Blood101 />
          <Explorer />
          <SelfCheck />
          <DonationDay />
          <Myths />
          <After />
          <Helps />
          <How />
          <Faq />
        </Thread>
      </main>
      <Footer />
    </>
  );
}
