import { useEffect, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link } from 'react-router';
import { healthSchema } from '../../../packages/shared/contracts.ts';
import './styles.css';
import { HotelShell } from './HotelShell.tsx';
type Session={name:string;role:string;hotelEnabled?:boolean};
async function api(path:string,init?:RequestInit){return fetch(path,{credentials:'same-origin',...init});}
function Foundation(){
  const [status,setStatus]=useState('Vérification…');
  const [session,setSession]=useState<Session|null>(null);
  const [ready,setReady]=useState(false);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  async function refresh(){
    try{
      const h=await api('/api/v1/health');
      setStatus(h.ok&&healthSchema.safeParse(await h.json()).success?'API et SQLite disponibles':'API indisponible');
      const r=await api('/api/v1/session');
      setSession(r.ok?await r.json():null);
    }catch{setStatus('Connexion indisponible');setSession(null);}
    finally{setReady(true);}
  }
  useEffect(()=>{void refresh();},[]);
  async function login(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setMessage('');
    const data=new FormData(e.currentTarget);
    try{
      const r=await api('/api/auth/sign-in/email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:data.get('email'),password:data.get('password')})});
      if(!r.ok){setMessage('Connexion refusée. Vérifiez les identifiants de démo.');return;}
      await refresh();
    }catch{setMessage('Connexion interrompue. Réessayez.');}finally{setBusy(false);}
  }
  async function logout(){setBusy(true);try{const r=await api('/api/auth/sign-out',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(!r.ok)throw Error();await refresh();}catch{setMessage('Déconnexion non confirmée. Réessayez.');}finally{setBusy(false);}}
  if(ready&&session?.hotelEnabled&&session.role==='administrateur')return <HotelShell session={session} logout={()=>void logout()} busy={busy} message={message}/>;
  return <main className="mx-auto max-w-4xl p-5 sm:p-10"><header className="border-b border-slate-300 pb-5"><p className="text-xs font-bold tracking-widest text-teal-700">GESTION HÔTELIÈRE / SOCLE TECHNIQUE</p><h1 className="mt-3 text-3xl font-semibold">Fondations G0</h1><p className="mt-2 text-slate-600">Environnement de validation — données fictives uniquement.</p></header><section className="mt-6 rounded-xl border border-slate-200 bg-white p-5"><h2 className="font-semibold">État technique</h2><p className="mt-2" role="status">{status}</p><p className="mt-2 text-sm text-slate-600">Accès métier local réservé provisoirement à l’administrateur.</p></section><section className="mt-5 rounded-xl border border-slate-200 bg-white p-5"><h2 className="text-xl font-semibold">Accès de démonstration</h2>{!ready?<p>Chargement…</p>:session?<div><p className="mt-3">{session.name} · {session.role}</p><button disabled={busy} onClick={()=>void logout()} className="mt-4 rounded-lg bg-slate-800 px-4 py-2 text-white">Se déconnecter</button></div>:<form onSubmit={login} className="mt-4 grid max-w-md gap-3"><label htmlFor="email">Adresse e-mail</label><input id="email" name="email" type="email" required autoComplete="username" className="rounded-lg border p-2"/><label htmlFor="password">Mot de passe</label><input id="password" name="password" type="password" required autoComplete="current-password" className="rounded-lg border p-2"/><button disabled={busy} className="mt-2 rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white">Se connecter</button></form>}{message&&<p className="mt-3 text-red-700" role="alert">{message}</p>}</section><footer className="mt-6 text-sm text-slate-600">G1.1 · Socle local · <Link className="underline" to="/">Accueil</Link></footer></main>;
}
createRoot(document.getElementById('root')!).render(<BrowserRouter><Routes><Route path="*" element={<Foundation/>}/></Routes></BrowserRouter>);
