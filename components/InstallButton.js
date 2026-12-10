'use client';
import { useEffect, useState } from 'react';
import Icon from './Icon';

// Ilovani kompyuter yoki telefonga o'rnatish (PWA)
export default function InstallButton({ className = '', variant = 'ghost' }) {
  const [evt, setEvt] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    if (standalone) setInstalled(true);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone);
    const onPrompt = (e) => {
      e.preventDefault();
      setEvt(e);
    };
    const onInstalled = () => {
      setInstalled(true);
      setEvt(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed) return null;
  if (!evt && !ios) return null;

  const click = async () => {
    if (evt) {
      evt.prompt();
      await evt.userChoice.catch(() => {});
      setEvt(null);
    } else {
      setHelp(true);
    }
  };

  return (
    <>
      <button onClick={click} className={`btn ${variant === 'primary' ? 'btn-primary' : 'btn-ghost'} ${className}`}>
        <Icon name="download" size={16} /> Ilovani o'rnatish
      </button>
      {help && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-900/50 p-4 sm:items-center" onClick={() => setHelp(false)}>
          <div className="card w-full max-w-sm p-5 text-sm" onClick={(e) => e.stopPropagation()}>
            <p className="mb-2 text-base font-bold text-slate-900">iPhone / iPad'ga o'rnatish</p>
            <ol className="list-decimal space-y-1.5 pl-5 text-slate-600">
              <li>Safari brauzerida saytni oching.</li>
              <li>Pastdagi <b>Ulashish</b> tugmasini bosing.</li>
              <li><b>"Bosh ekranga qo'shish"</b> ni tanlang.</li>
            </ol>
            <button className="btn btn-primary mt-4 w-full" onClick={() => setHelp(false)}>Tushunarli</button>
          </div>
        </div>
      )}
    </>
  );
}
