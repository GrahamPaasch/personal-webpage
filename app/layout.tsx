import './globals.css';
import Link from 'next/link';
import localFont from 'next/font/local';
import FullScreenChat from '@/app/components/FullScreenChat';
import MobileNav from '@/app/components/MobileNav';
import EasterEgg from '@/app/components/EasterEgg';
import BackToTop from '@/app/components/BackToTop';

// Fonts are self-hosted (latin subset, from Google Fonts; SIL OFL, licences in
// app/fonts/). next/font/google downloads them during `next build`, and Google
// sometimes answers with `fonts.gstatic.com/l/font?kit=...&skey=...` URLs that
// Turbopack cannot parse ("next/font/google queries have exactly one entry"),
// which failed production builds at random. Local files make the build
// independent of the network.
const inter = localFont({
  src: './fonts/inter-latin-var.woff2',
  weight: '400 700',
  display: 'swap',
  variable: '--font-voice-unified',
  fallback: ['system-ui', 'sans-serif'],
});

const playfairDisplay = localFont({
  src: './fonts/playfair-display-latin-var.woff2',
  weight: '400 700',
  display: 'swap',
  variable: '--font-voice-human',
  fallback: ['Georgia', 'serif'],
});

const ebGaramond = localFont({
  src: './fonts/eb-garamond-latin-var.woff2',
  weight: '400 600',
  display: 'swap',
  variable: '--font-voice-human-text',
  fallback: ['Georgia', 'serif'],
});

const jetBrainsMono = localFont({
  src: './fonts/jetbrains-mono-latin-var.woff2',
  weight: '400 600',
  display: 'swap',
  variable: '--font-voice-ai-mono',
  fallback: ['ui-monospace', 'monospace'],
});

const dmMono = localFont({
  src: './fonts/dm-mono-latin-400.woff2',
  weight: '400',
  display: 'swap',
  variable: '--font-voice-dm',
  fallback: ['ui-monospace', 'monospace'],
});

export const metadata = {
  metadataBase: new URL('https://www.grahampaasch.com'),
  title: {
    default: 'Graham Paasch',
    template: '%s | Graham Paasch',
  },
  description: 'Hobbies, writings, and professional work by Graham Paasch.',
  openGraph: {
    // Deliberately no title/description/url here. Setting them at the root
    // pins every page's link preview to the homepage's text; omitting them
    // lets Next derive og:title/og:description from each route's own metadata.
    siteName: 'Graham Paasch',
    locale: 'en_US',
    type: 'website',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: any) {
  return (
    <html lang="en">
      <body
        className={`${inter.variable} ${playfairDisplay.variable} ${ebGaramond.variable} ${jetBrainsMono.variable} ${dmMono.variable}`}
      >
        <a href="#main-content" className="skip-to-content">
          Skip to content
        </a>
        <header className="site-header">
          <div className="container header-inner">
            <Link href="/" className="brand">Graham Paasch</Link>
            <Link href="/version" className="version-chip">v{process.env.NEXT_PUBLIC_APP_VERSION || 'dev'}</Link>
            <MobileNav />
          </div>
        </header>
        <main id="main-content" className="container content">{children}</main>
        <footer className="site-footer">
          <div className="container footer-inner">
            <span>&copy; {new Date().getFullYear()} Graham Paasch</span>
            <nav className="nav" style={{ display: 'flex', gap: 12 }}>
              <a href="/agent/for-agents">For Agents</a>
              <a href="/.well-known/agent.json" target="_blank" rel="noreferrer">Agent Manifest</a>
              <a href="/.well-known/agent-card.json" target="_blank" rel="noreferrer">Agent Card</a>
            </nav>
            <span className="muted">v{process.env.NEXT_PUBLIC_APP_VERSION} &middot; {process.env.NEXT_PUBLIC_BUILD_TIME?.slice(0, 19).replace('T', ' ')}Z</span>
          </div>
        </footer>
        <FullScreenChat />
        <EasterEgg />
        <BackToTop />
      </body>
    </html>
  );
}

