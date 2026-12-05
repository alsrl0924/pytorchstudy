/**
 * Shows a question stem with its "(가) … (나) … (다) …" conditions on separate lines.
 * Display only: the stored stem text is unchanged.
 */
const ITEM = /\s*(?=\((?:가|나|다|라|마|바)\)\s)/;

export function stemParts(stem: string): { lead: string; items: string[] } {
  const [lead, ...items] = stem.split(ITEM);
  return items.length >= 2 ? { lead, items } : { lead: stem, items: [] };
}

export function StemText({ stem }: { stem: string }) {
  const { lead, items } = stemParts(stem);
  if (!items.length) return <>{stem}</>;
  return (
    <>
      {lead}
      {items.map((item, index) => (
        <span key={index} className="block">
          {item}
        </span>
      ))}
    </>
  );
}
