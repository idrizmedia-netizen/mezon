import Icon from './Icon';

const digits = (s) => s.replace(/[^\d+]/g, '');
const handle = (s) => s.replace(/^(https?:\/\/)?(t\.me\/|telegram\.me\/|instagram\.com\/|www\.instagram\.com\/)/i, '').replace(/^@/, '').replace(/\/+$/, '');

export function contactItems(c) {
  const items = [];
  for (const p of [c.phone, c.phone2]) if (p) items.push({ icon: 'phone', label: 'Telefon', text: p, href: `tel:${digits(p)}` });
  if (c.telegram) items.push({ icon: 'send', label: 'Telegram', text: `@${handle(c.telegram)}`, href: `https://t.me/${encodeURIComponent(handle(c.telegram))}` });
  if (c.instagram) items.push({ icon: 'image', label: 'Instagram', text: `@${handle(c.instagram)}`, href: `https://instagram.com/${encodeURIComponent(handle(c.instagram))}` });
  if (c.email) items.push({ icon: 'mail', label: 'Email', text: c.email, href: `mailto:${c.email}` });
  if (c.address) items.push({ icon: 'pin', label: 'Manzil', text: c.address, href: c.map_url || null });
  if (c.hours) items.push({ icon: 'clock', label: 'Ish vaqti', text: c.hours, href: null });
  return items;
}

export default function ContactCards({ contact }) {
  const items = contactItems(contact);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map((it, i) => {
        const inner = (
          <>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><Icon name={it.icon} size={20} /></span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold uppercase tracking-wide text-slate-400">{it.label}</span>
              <span className="block break-words text-base font-bold text-slate-800">{it.text}</span>
            </span>
          </>
        );
        const cls = 'card flex items-center gap-3.5 p-4 transition';
        return it.href ? (
          <a key={i} href={it.href} target={it.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer noopener" className={`${cls} hover:border-indigo-300 hover:shadow-md`}>{inner}</a>
        ) : (
          <div key={i} className={cls}>{inner}</div>
        );
      })}
    </div>
  );
}
