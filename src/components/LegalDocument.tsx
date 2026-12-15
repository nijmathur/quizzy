import { Link } from 'react-router-dom';

type Block =
  | { kind: 'h1' | 'h2' | 'p'; text: string }
  | { kind: 'ul'; items: string[] };

// The legal files (DISCLAIMER.md, PRIVACY.md) are the single source of truth. They only use
// '# ' and '## ' headings, plain paragraphs, and '- ' bullet lists.
function parseBlocks(markdown: string): Block[] {
  return markdown
    .split(/\n{2,}/)
    .map(b => b.trim())
    .filter(Boolean)
    .map((b): Block => {
      if (b.startsWith('## ')) return { kind: 'h2', text: b.slice(3) };
      if (b.startsWith('# ')) return { kind: 'h1', text: b.slice(2) };
      const lines = b.split('\n');
      if (lines.every(l => l.startsWith('- '))) return { kind: 'ul', items: lines.map(l => l.slice(2)) };
      return { kind: 'p', text: b };
    });
}

export default function LegalDocument({ text }: { text: string }) {
  const blocks = parseBlocks(text);
  return (
    <article className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
      {blocks.map((b, i) => {
        if (b.kind === 'h1') return <h1 key={i} className="text-3xl font-bold text-slate-800 mb-3">{b.text}</h1>;
        if (b.kind === 'h2') return <h2 key={i} className="text-lg font-semibold text-slate-800 mt-6 mb-2">{b.text}</h2>;
        if (b.kind === 'ul') {
          return (
            <ul key={i} className="list-disc pl-6 text-slate-600 leading-relaxed mb-3">
              {b.items.map((item, j) => <li key={j}>{item}</li>)}
            </ul>
          );
        }
        return <p key={i} className="text-slate-600 leading-relaxed mb-3">{b.text}</p>;
      })}
      <Link to="/" className="inline-block mt-6 text-indigo-600 hover:underline">Back to Home</Link>
    </article>
  );
}
