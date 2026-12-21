import {useState,useEffect} from 'react'
import {Camera,LogOut,Pencil,Plus,Trash2} from 'lucide-react'

function encode(file){
 return new Promise((resolve,reject)=>{
   const reader=new FileReader()
   reader.onload=()=>resolve(reader.result.split(',')[1])
   reader.onerror=reject
   reader.readAsDataURL(file)
 })
}
const blank={name:'',price:'',volume:50,type:'Mixte',visible:true,description:'',image:null}

export default function Admin({Photo}){
 const [key,setKey]=useState('')
 const [items,setItems]=useState([])
 const [draft,setDraft]=useState(null)
 const [file,setFile]=useState(null)
 const [url,setUrl]=useState('')
 const [busy,setBusy]=useState(false)
 const [notice,tell]=useState('')
 const [term,search]=useState('')
 const editing=draft?.id!=null
 useEffect(()=>{
   if(!file){setUrl('');return}
   const src=URL.createObjectURL(file)
   setUrl(src)
   return ()=>URL.revokeObjectURL(src)
 },[file])
 function edit(item){
   setDraft(item);setFile(null);tell('');scrollTo(0,0)
 }
 function update(values){setDraft({...draft,...values})}
 async function send(method,password=key){
   if(busy)return
   setBusy(true);tell('')
   try{
     const login=method==='GET'
     const route=login?'admin/products':'products'+(editing?'/'+draft.id:'')
     const body=login||method==='DELETE'?undefined:JSON.stringify({
       ...draft,price:Number(draft.price),volume:Number(draft.volume),photo:file?await encode(file):null
     })
     const response=await fetch('/api/'+route,{method,headers:{Authorization:'Bearer '+password,'Content-Type':'application/json'},body})
     if(response.status===401){setKey('');tell('Code incorrect ou expiré.');return}
     if(!response.ok){
       tell(({400:'Vérifiez les champs et les montants.',413:'Photo trop volumineuse.',415:'Utilisez une photo JPEG, PNG ou WebP.',404:'Ce parfum a déjà été supprimé.'})[response.status]||'Enregistrement impossible. Réessayez.')
       scrollTo(0,0);return
     }
     setItems(await response.json())
     if(login){setKey(password);return}
     edit(null);search('')
     tell(draft.name+' · '+(method==='DELETE'?'Parfum supprimé.':draft.visible?'Fiche publiée.':'Fiche masquée.'))
   }catch{tell('Connexion impossible. Vérifiez votre réseau et réessayez.');scrollTo(0,0)}
   finally{setBusy(false)}
 }
 return <main className="admin">
 <a href="#">← Boutique</a>
 <h2>{draft?(editing?'Modifier le parfum':'Nouveau parfum'):'Espace vendeur'}</h2>
 {notice&&<p role="status">{notice}</p>}
 {!key?<form onSubmit={e=>{e.preventDefault();send('GET',e.target.elements.code.value.trim())}}>
 <label>Code vendeur<input name="code" type="password" autoComplete="current-password" required/></label>
 <button className="cta" disabled={busy}>Se connecter</button></form>:<>
 {!draft?<><div className="manage"><button className="cta" onClick={()=>edit(blank)}><Plus/>Ajouter</button>
 <button onClick={()=>{setKey('');setItems([]);tell('')}}><LogOut/> Déconnexion</button></div>
 <input type="search" aria-label="Rechercher un parfum" placeholder="Rechercher un parfum…" value={term} onChange={e=>search(e.target.value)}/>
 {items.filter(p=>p.name.toLowerCase().includes(term.trim().toLowerCase())).map(p=>
 <button className="line" key={p.id} onClick={()=>edit(p)}><Photo p={p}/><span>{p.name}<small>{p.price} DH · {p.volume} ml · {p.visible?'Publié':'Masqué'}</small></span><Pencil/></button>)}
 </>:<form onSubmit={e=>{e.preventDefault();send(editing?'PUT':'POST')}}>
 <fieldset disabled={busy}>
 <section>
 {url?<img className="photo" src={url} alt="Aperçu" onError={()=>{tell('Photo illisible. Choisissez une autre image.');setFile(null)}}/>:draft.restore?<p>La photo par défaut sera restaurée.</p>:<Photo p={draft}/>}
 <label className="cta"><Camera/>Choisir une photo<input type="file" accept="image/*" onChange={e=>{
 const next=e.target.files[0];e.target.value=''
 if(!next)return
 tell('');setFile(null)
 if(next.size>12*1024*1024)tell('La photo dépasse 12 Mo.')
 else {update({restore:false});setFile(next)}
 }}/></label>
 {file?<button type="button" onClick={()=>setFile(null)}>Annuler la nouvelle photo</button>:draft.image?.startsWith?.('/api/photos/')&&<button type="button" onClick={()=>update({restore:!draft.restore})}>{draft.restore?'Garder la photo actuelle':'Restaurer la photo par défaut'}</button>}
 </section>
 <label>Nom<input name="name" value={draft.name} required maxLength={80} onChange={e=>update({name:e.target.value})}/></label>
 <div className="pair">
 <label>Prix (DH)<input name="price" type="number" inputMode="decimal" min="0.01" max="1000000" step="0.01" required value={draft.price} onChange={e=>update({price:e.target.value})}/></label>
 <label>Volume (ml)<input name="volume" type="number" inputMode="numeric" min="1" max="5000" required value={draft.volume} onChange={e=>update({volume:e.target.value})}/></label>
 </div>
 <label>Catégorie<select value={draft.type} onChange={e=>update({type:e.target.value})}>{['Femme','Homme','Mixte'].map(t=><option key={t}>{t}</option>)}</select></label>
 <label>Description<textarea name="description" rows="5" required maxLength={2000} value={draft.description} onChange={e=>update({description:e.target.value})}/></label>
 <label className="visibility"><input type="checkbox" checked={draft.visible} onChange={e=>update({visible:e.target.checked})}/>Visible dans la boutique</label>
 <button className="wa">{busy?'Enregistrement…':'Enregistrer'}</button>
 <button type="button" onClick={()=>edit(null)}>Annuler</button>
 {editing&&<button type="button" className="danger" onClick={()=>confirm('Supprimer définitivement « '+draft.name+' » et sa photo ?')&&send('DELETE')}><Trash2/>Supprimer ce parfum</button>}
 </fieldset></form>}
 </>}
 </main>
}
