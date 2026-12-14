import { useEffect,useState,useRef,type ReactNode } from 'react';
import { Link } from 'react-router';
import type { Page } from '../../../../packages/shared/hotel.ts';
const messages:Record<string,string>={AUTH_REQUIRED:'Session expirée. Reconnectez-vous.',FORBIDDEN:'Accès non autorisé.',ORIGIN_FORBIDDEN:'Origine de la requête refusée.',VALIDATION:'Vérifiez les champs saisis.',JSON_REQUIRED:'Format de requête invalide.',INVALID_JSON:'Format de requête invalide.',ROOM_CONFLICT:'Code de chambre déjà utilisé ou modification refusée.',CUSTOMER_CONFLICT:'Fiche client en conflit.',STALE_RECORD:'La fiche a changé. Actualisez-la avant de modifier.',REQUEST_REUSED:'Cette demande existe avec des informations différentes. Actualisez la liste.',RESERVATION_CONFLICT:'Chambre indisponible, dates déjà réservées ou tarif modifié. Actualisez le planning et le tarif.',PAST_ARRIVAL:'La date d’arrivée doit être aujourd’hui ou ultérieure.',CANCELLATION_NOT_ALLOWED:'Annulation non autorisée pour ce séjour.',NOT_FOUND:'Fiche introuvable.',INTERNAL_ERROR:'Erreur interne. Aucun succès ne peut être confirmé.'};
export async function hotelApi<T>(path:string,init?:RequestInit):Promise<T>{
  let r:Response;
  const headers=new Headers(init?.headers);if(init?.body)headers.set('Content-Type','application/json');
  try{r=await fetch('/api/v1/hotel'+path,{credentials:'same-origin',...init,headers});}
  catch(e){if(e instanceof DOMException&&e.name==='AbortError')throw e;throw new Error('Connexion interrompue. Résultat non confirmé ; actualisez avant une nouvelle demande.');}
  if(!r.ok){const info=await r.json().catch(()=>null);throw new Error(messages[info?.error]??`Requête refusée (${r.status}).`);}
  return r.json() as Promise<T>;
}
export function useLoad<T>(path:string){
  const [version,setVersion]=useState(0);
  const [state,setState]=useState<{key:string;data:T|null;error:string}>({key:'',data:null,error:''});
  const key=path+'|'+version;
  useEffect(()=>{const controller=new AbortController();let live=true;hotelApi<T>(path,{signal:controller.signal}).then(data=>{if(live)setState({key,data,error:''});},error=>{if(live)setState({key,data:null,error:error instanceof Error?error.message:'Chargement impossible.'});});return()=>{live=false;controller.abort();};},[path,key]);
  return {data:state.key===key?state.data:null,error:state.key===key?state.error:'',loading:state.key!==key,refresh:()=>setVersion(v=>v+1)};
}
/** A retry with the same payload keeps its identifier. A different payload is a new operation. */
export function useCreateKey(){const ref=useRef<{payload:string;id:string}|null>(null);return {get:(payload:unknown)=>{const serial=JSON.stringify(payload);if(ref.current?.payload!==serial)ref.current={payload:serial,id:crypto.randomUUID()};return ref.current.id;},clear:()=>{ref.current=null;}};}
export function amount(value:number){return new Intl.NumberFormat('fr-FR',{maximumFractionDigits:0}).format(value)+' Ar';}
export function dateLabel(value:string){return value.split('-').reverse().join('/');}
export function reference(prefix:string,number:number){return prefix+'-'+String(number).padStart(6,'0');}
export const roomLabels={ready:'Prête',cleaning:'En nettoyage',maintenance:'En maintenance'} as const;
export const errorText=(error:unknown)=>error instanceof Error?error.message:'Opération non confirmée.';
export function PageTitle({eyebrow,title,description,actions}:{eyebrow:string;title:string;description:string;actions?:ReactNode}){return <header className="hotel-page-title"><div><p className="hotel-eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p></div>{actions}</header>;}
export function Panel({title,children}:{title?:string;children:ReactNode}){return <section className="hotel-panel">{title&&<h2>{title}</h2>}{children}</section>;}
export function Notice({error,children}:{error?:boolean;children:ReactNode}){return <div role={error?'alert':'status'} className={error?'hotel-notice hotel-error':'hotel-notice'}>{children}</div>;}
export function LoadState({loading,error,retry}:{loading:boolean;error:string;retry:()=>void}){return error?<Notice error>{error} <button className="hotel-text-button" onClick={retry}>Réessayer</button></Notice>:loading?<Notice>Chargement…</Notice>:null;}
export function Pager<T>({data,onPage}:{data:Page<T>;onPage:(n:number)=>void}){return <div className="hotel-pagination"><span>{data.total} résultat{data.total===1?'':'s'} · Page {data.page} / {Math.max(1,Math.ceil(data.total/data.limit))}</span><div><button className="hotel-secondary" disabled={data.page<=1} onClick={()=>onPage(data.page-1)}>Précédent</button> <button className="hotel-secondary" disabled={data.page*data.limit>=data.total} onClick={()=>onPage(data.page+1)}>Suivant</button></div></div>;}
export function Search({label,value,onChange}:{label:string;value:string;onChange:(value:string)=>void}){const [draft,setDraft]=useState(value);return <form className="hotel-search" onSubmit={e=>{e.preventDefault();onChange(draft.trim());}}><label>{label}<input type="search" value={draft} maxLength={100} onChange={e=>setDraft(e.target.value)} placeholder="Rechercher…"/></label><div className="hotel-actions"><button className="hotel-secondary" type="submit">Rechercher</button>{value&&<button className="hotel-text-button" type="button" onClick={()=>{setDraft('');onChange('');}}>Effacer</button>}</div></form>;}
export function Empty({children}:{children:ReactNode}){return <p className="hotel-empty">{children}</p>;}
export function BackLink({to,children}:{to:string;children:ReactNode}){return <Link className="hotel-text-button" to={to}>{children}</Link>;}
