import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Inter } from 'next/font/google';
import type { ReactNode } from 'react';

import { BottomNav } from '@/components/bottom-nav';
import { ServiceWorkerRegistrar } from '@/components/service-worker';
import { SiteHeader } from '@/components/site-header';
import { LicznikPrzejsc } from '@/components/licznik-przejsc';
import { OdtworzMotyw } from '@/components/odtworz-motyw';
import { StraznikNawigacji } from '@/components/straznik-nawigacji';
import { SiteFooter } from '@/components/ui/footer';
import { SITE_DESCRIPTION, SITE_URL } from '@/lib/site';

import './globals.css';
// Warstwy stylów doklejane PO globals.css — kolejność importów jest kolejnością
// kaskady, więc nowe reguły wygrywają bez wojny na !important, a diff sprintu
// nie ginie w pliku, który ma już ponad 1600 linii.
import './styles/mobile-shell.css';
import './styles/social.css';
import './styles/climb.css';
import './styles/search.css';
import './styles/v17-swiatlo.css';
import './styles/v17-rynek.css';
import './styles/v17-braki.css';
import './styles/v17-rynek-reszta.css';
import './styles/v17-spolecznosc.css';
import './styles/v17-moje.css';
import './styles/v17-szerokie.css';
import './styles/v17-publiczne.css';

// latin-ext jest obowiązkowy: bez niego polskie znaki spadają do fontu systemowego.
const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-inter',
});

const bricolage = Bricolage_Grotesque({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-bricolage',
  weight: ['600', '700', '800'],
});

// V17 „Światło”: Bricolage ze zmienną osią opsz i pełnym zakresem wag (makieta używa 750 i
// opsz 12–96). Osobna instancja z preload:false, żeby flaga wyłączona nie płaciła ani bajta
// (plik pobiera się dopiero, gdy CSS V17 go zażąda). Samo-hostowana przez next/font (ADR-009).
const bricolageV17 = Bricolage_Grotesque({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-bricolage-v17',
  axes: ['opsz'],
  preload: false,
});

// Adres bazowy i opis serwisu są w @/lib/site (jedyne źródło prawdy — route
// module nie powinien eksportować dowolnych stałych; kontrakt Next).
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Leaders of Teams — portal Liderów i Firm',
  description: SITE_DESCRIPTION,
  applicationName: 'Leaders of Teams',
  // BEZ `alternates.canonical` i `openGraph.url`: Next dziedziczy je na każdą trasę, która nie poda własnych. Do 28.12
  // stało tu '/', więc /liderzy, profile firm i dokumenty mówiły Google, że są kopią strony głównej.
  // Każda publiczna strona podaje swój adres sama; pilnuje tego e2e/indeksowanie.spec.ts.
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', apple: '/icons/apple-touch-icon-180.png' },
  appleWebApp: { capable: true, title: 'Leaders', statusBarStyle: 'black-translucent' },
  openGraph: {
    type: 'website',
    locale: 'pl_PL',
    siteName: 'Leaders of Teams',
    title: 'Leaders of Teams — portal Liderów i Firm',
    description: SITE_DESCRIPTION,
  },
  twitter: { card: 'summary_large_image' },
};

// viewportFit: 'cover' + safe-area w CSS — bez tego dolny pasek chowa się pod
// paskiem gestów iPhone'a. themeColor musi być TUTAJ (w metadata jest przestarzały).
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0a0b12',
};

// Boot motywu (P2/S2): blokujący skrypt inline jako PIERWSZE dziecko <body> —
// parser wykonuje go przed pierwszym paintem treści, więc jasny motyw nie miga.
// WYŁĄCZNIE mutacja atrybutu na <html>: hydracja Reacta zdejmuje węzły DOM
// wstrzyknięte skryptem inline, ale mutację atrybutu przeżywa (mina PD4) —
// stąd też suppressHydrationWarning na <html>. Zero cookies(): odczyt cookies
// w root layoucie uczyniłby dynamiczną KAŻDĄ stronę Portalu (patrz
// lib/server-api.ts — to naprawiał PD1). Logika lustrzana z lib/theme.ts.
// Flaga wyglądu V17: ciasteczko lot_wyglad=v17 ustawia middleware (z ?wyglad=v17); tu tylko
// odbicie na <html>, żeby tokeny V17 działały od pierwszego paintu.
const THEME_BOOT = `(function(){try{var t=localStorage.getItem('lot_theme');var l=t==='light'||(t==='system'&&matchMedia('(prefers-color-scheme: light)').matches);if(l){document.documentElement.dataset.theme='light';var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content','#f6f7fb');}}catch(e){}try{if(/(?:^|; )lot_wyglad=v17(?:p6|p2)?(?:;|$)/.test(document.cookie))document.documentElement.dataset.wyglad='v17';}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="pl"
      className={`${inter.variable} ${bricolage.variable} ${bricolageV17.variable}`}
      suppressHydrationWarning
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        <div className="climb-rail" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        <SiteHeader />
        {children}
        <SiteFooter />
        <BottomNav />
        <ServiceWorkerRegistrar />
        <StraznikNawigacji />
        <OdtworzMotyw />
        <LicznikPrzejsc />
      </body>
    </html>
  );
}
