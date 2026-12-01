/** Obraz OG strony V17: trasa `opengraph-image` spod publicznego adresu (middleware jej nie przepisuje, a `/v17/*`
 *  jest poza robotami). Wymiary, typ i opis podajemy sami — przy odwołaniu po adresie Next ich nie dopisuje. */
export const obrazOg = (sciezka: string, alt: string) => [
  { url: `${sciezka}/opengraph-image`, width: 1200, height: 630, type: 'image/png', alt },
];
