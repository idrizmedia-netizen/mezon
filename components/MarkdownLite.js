// Juda sodda Markdown: ## sarlavha, - / 1. ro'yxat, **qalin**. HTML kiritilmaydi — xavfsiz.
function inline(text, key) {
  return String(text).split(/(\*\*[^*]+\*\*)/g).map((p, i) =>
    p.startsWith('**') && p.endsWith('**') && p.length > 4 ? <strong key={`${key}-${i}`}>{p.slice(2, -2)}</strong> : p
  );
}

export default function MarkdownLite({ text }) {
  const out = [];
  let list = null;
  const flush = () => {
    if (list) {
      const Tag = list.ordered ? 'ol' : 'ul';
      out.push(
        <Tag key={`l${out.length}`} className={`my-1.5 space-y-1 pl-5 ${list.ordered ? 'list-decimal' : 'list-disc'}`}>
          {list.items.map((t, i) => <li key={i}>{inline(t, i)}</li>)}
        </Tag>
      );
      list = null;
    }
  };
  String(text || '').split('\n').forEach((raw, idx) => {
    const line = raw.trim();
    if (!line) return flush();
    let m;
    if ((m = line.match(/^#{1,4}\s+(.*)$/))) {
      flush();
      out.push(<h3 key={`h${idx}`} className="mb-1 mt-4 text-sm font-extrabold uppercase tracking-wide text-indigo-700 first:mt-0">{inline(m[1], idx)}</h3>);
    } else if ((m = line.match(/^[-*•]\s+(.*)$/))) {
      if (!list || list.ordered) { flush(); list = { ordered: false, items: [] }; }
      list.items.push(m[1]);
    } else if ((m = line.match(/^\d+[.)]\s+(.*)$/))) {
      if (!list || !list.ordered) { flush(); list = { ordered: true, items: [] }; }
      list.items.push(m[1]);
    } else {
      flush();
      out.push(<p key={`p${idx}`} className="my-1">{inline(line, idx)}</p>);
    }
  });
  flush();
  return <div className="text-sm leading-relaxed text-slate-700">{out}</div>;
}
