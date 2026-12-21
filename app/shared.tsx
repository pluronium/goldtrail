import {useRef,useEffect,type ReactNode} from 'react'
import {X} from 'lucide-react'
export function read<T,>(key:string,fallback:T):T{try{return JSON.parse(localStorage.getItem('goldtrail:'+location.pathname+':'+(key.startsWith('p:')||key.startsWith('t:')?'gt6:':'gt3:')+key)||'null')??fallback}catch{return fallback}}
export function write(key:string,data:unknown){try{localStorage.setItem('goldtrail:'+location.pathname+':'+(key.startsWith('p:')||key.startsWith('t:')?'gt6:':'gt3:')+key,JSON.stringify(data))}catch{}}
export function Modal({label,close,children}:{label:string,close:()=>void,children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const d=ref.current!;d.showModal();return ()=>d.close()},[])
 return <dialog ref={ref} aria-label={label} onCancel={close} onClick={e=>{if(e.target===e.currentTarget)close()}}><section><div className="modal-head"><h2>{label}</h2><button aria-label="Close" onClick={close}><X/></button></div>{children}</section></dialog>
}
