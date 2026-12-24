// Wstrzykuje structured data JSON-LD do strony (schema.org).
// Tytuły, opisy i nazwy wpisują użytkownicy, a JSON.stringify nie koduje „<”: do 24.12 tytuł z `</script><script>…` wykonywał się
// u każdego czytelnika. `\u003c` to w JSON ten sam znak, więc Google czyta dane bez zmian, a przeglądarka nie widzi tagu.
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
