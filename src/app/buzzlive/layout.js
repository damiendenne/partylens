export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export const metadata = {
  title: 'BuzzLive by PartyLens | Blind test YouTube en ligne',
  description: 'Crée un salon BuzzLive et lance un blind test YouTube avec buzzer et classement en direct. Jusqu’à 6 joueurs, DJ compris.',
  alternates: { canonical: '/buzzlive' },
  openGraph: {
    type: 'website',
    locale: 'fr_FR',
    url: 'https://www.partylens.fr/buzzlive',
    siteName: 'BuzzLive by PartyLens',
    title: 'BuzzLive by PartyLens | Blind test YouTube en ligne',
    description: 'Crée un salon de blind test YouTube et joue en ligne avec tes amis.',
    images: [{ url: '/buzzlive-home-promo-festive.png', width: 1122, height: 1402, alt: 'BuzzLive by PartyLens, le blind test en visio entre amis' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'BuzzLive by PartyLens | Blind test en visio entre amis',
    description: 'Un lien YouTube, tes amis en visio et un buzzer. Essai gratuit, puis 4,99 € pour débloquer ton salon.',
    images: ['/buzzlive-home-promo-festive.png'],
  },
};

export default function BuzzLiveLayout({ children }) {
  return children;
}
