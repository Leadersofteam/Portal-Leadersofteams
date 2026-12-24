import { jsonLdTekst } from '@/lib/jsonld';

// Wstrzykuje structured data JSON-LD do strony (schema.org).
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdTekst(data) }} />
  );
}
