import {useEffect,useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {Heart,ShoppingBag,Search,ArrowRight,Plus,X,MessageCircle,Menu,Trash2} from 'lucide-react'
import '@fontsource-variable/manrope/index.css'
import '@fontsource/cormorant-garamond/latin-500.css'
import '@fontsource/cormorant-garamond/latin-500-italic.css'
import './style.css'
import {whatsapp} from './catalogue'

import Admin from './Admin'
import {supabase} from './supabaseClient'
const money=n=>Number(n.toFixed(2))
const productImages=[
 '/photos/French%20Avenue%20Liquid%20Brun%20Eau%20de%20Parfum%20per%20Uomo%20100%20ml%20_%20Profumo%20Arabo%20Originale.jfif',
 '/photos/Vulcan%20Feu%20Perfume%20100ml%20Neutral%20Arabic%20Fragrance%20Long%20Lasting%20for%20Men%20_women_.jfif',
 '/photos/%F0%9F%A5%83%20Lattafa%20Asad%20Bourbon%20EDP%20%28100%20ml%29.jfif'
]
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
function useSaved(key){
 const [value,set]=useState(()=>{try{return JSON.parse(localStorage[key])||{}}catch{return {}}})
 useEffect(()=>{try{localStorage[key]=JSON.stringify(value)}catch{}},[value,key])
 return [value,set]
}
function Photo({p}){
 const n=p.image
 if(n==null)return <div className="photo emptyPhoto"><ShoppingBag/></div>
 return typeof n==='number'?<div className="photo" role="img" aria-label={p.name} style={{backgroundPosition:(n%4)*100/3+'% '+Math.floor(n/4)*100+'%'}}/>:<img className="photo" src={n} alt={p.name}/>
}
function Quantity({n,change}){
 return <div className="step"><button aria-label="Diminuer" onClick={()=>change(-1)}>−</button>{n}<button aria-label="Augmenter" onClick={()=>change(1)}>+</button></div>
}
function Checkout({cart,catalog}){
 const lines=catalog.filter(p=>cart[p.id])
 const sum=lines.reduce((s,p)=>s+p.price*cart[p.id],0)
 const message=['Bonjour, je souhaite commander chez Ghazouani Parfums',...lines.map(p=>cart[p.id]+' × '+p.name+' ('+p.volume+' ml) — '+money(cart[p.id]*p.price)+' DH'),'Total hors livraison : '+money(sum)+' DH','Pouvez-vous confirmer la disponibilité et les frais de livraison ?'].join('\n')
 return <><a className="wa" target="_blank" rel="noopener noreferrer" href={'https://wa.me/'+whatsapp+'?text='+encodeURIComponent(message)}><MessageCircle/>Commander sur WhatsApp</a>
 <p className="note">{whatsapp?'Confirmez la livraison avec le vendeur sur WhatsApp.':'Choisissez le contact du vendeur dans WhatsApp.'}</p></>
}
function Product({p,add}){
 const [qty,set]=useState(1)
 return <article><Photo p={p}/><div><small>Eau de parfum · {p.type} · {p.volume} ml</small><h1>{p.name}</h1><strong>{p.price} DH</strong><p>{p.description}</p>
 <div className="buy"><Quantity n={qty} change={d=>set(Math.max(1,qty+d))}/><button className="cta" onClick={()=>add(p.id,qty)}>Ajouter au panier</button></div>
 <Checkout catalog={[p]} cart={{[p.id]:qty}}/></div></article>
}
function Drawer({close,title,children}){
 const ref=useRef()
 useEffect(()=>{ref.current.showModal();ref.current.querySelector('input')?.focus()},[])
 return <dialog ref={ref} onCancel={close} onClick={e=>{if(e.target===ref.current&&e.clientX<ref.current.getBoundingClientRect().left)close()}}>
 <button aria-label="Fermer" className="close" onClick={close}><X/></button><h2>{title}</h2>{children}</dialog>
}
function App(){
 const [products,setProducts]=useState([])
 const [status,setStatus]=useState('Chargement…')
 useEffect(()=>{
   let seq=0
   async function sync(){
     const id=++seq
     try{
       if(!supabase)throw Error()
       const {data,error}=await supabase.from('products').select('*').eq('visible',true).order('id')
       if(error)throw error
       const items=data.map((p,index)=>({id:p.id,name:p.name,type:p.category,price:Number(p.price),volume:p.volume||50,description:p.description,image:p.image_url||productImages[index%productImages.length]}))
       if(id===seq){setProducts(items);setStatus('')}
     }catch(error){
       console.error('Supabase products error:',error)
       if(id===seq)setStatus('Erreur Supabase : '+(error?.message||'connexion impossible'))
     }
   }
   sync()
   const timer=setInterval(()=>{if(!document.hidden)sync()},30000)
   window.addEventListener('focus',sync)
   window.addEventListener('hashchange',sync)
   return ()=>{seq++;clearInterval(timer);window.removeEventListener('focus',sync);window.removeEventListener('hashchange',sync)}
 },[])
 const featured=products.find(p=>p.id===0)
 const [hash,setHash]=useState(location.hash)
 const [cart,setCart]=useSaved('nera')
 const [likes,setLikes]=useSaved('nera-likes')
 const [panel,show]=useState('')
 const [category,filter]=useState('Tous')
 const [query,search]=useState('')
 const [sort,order]=useState('')
 const current=products.find(p=>p.id===Number(hash.match(/^#parfum-(\d+)$/)?.[1]))
 const inCart=products.filter(p=>cart[p.id]>0)
 const saved=products.filter(p=>likes[p.id])
 const match=p=>normalize(p.name+' '+p.description).includes(normalize(query))
 const list=products.filter(p=>(category==='Tous'||category===p.type))
 if(sort) list.sort((a,b)=>sort==='az'?a.name.localeCompare(b.name,'fr'):(a.price-b.price)*Number(sort))
 useEffect(()=>{
 const sync=()=>{setHash(location.hash);show('')}
 window.addEventListener('hashchange',sync)
 return ()=>window.removeEventListener('hashchange',sync)
 },[])
 useEffect(()=>{
 document.title=(current?.name||'Maison de parfums')+' | Ghazouani Parfums'
 if(hash==='#collection')document.getElementById('collection')?.scrollIntoView()
 else scrollTo(0,0)
 },[hash,current?.id])
 function add(id,n){
 setCart(old=>({...old,[id]:Math.max(0,(old[id]||0)+n)}))
 show('Mon panier')
 }
 function browse(type){
 filter(type);search('');show('')
 location.hash='collection'
 }
 if(hash==="#admin")return <Admin Photo={Photo}/>
 const cards=items=><div className="grid">{items.map(p=><div className="card" key={p.id}>
 <a href={'#parfum-'+p.id} onClick={()=>show('')}><Photo p={p}/><small>{p.type} · {p.volume} ml</small><strong>{p.name}</strong>{p.price} DH</a>
 <button className="like" aria-label={'Favori '+p.name} aria-pressed={!!likes[p.id]} onClick={()=>setLikes({...likes,[p.id]:!likes[p.id]})}><Heart fill={likes[p.id]?'currentColor':'none'}/></button>
 <button className="quick" aria-label={'Ajouter '+p.name} onClick={()=>add(p.id,1)}><Plus/></button></div>)}</div>
 const links=<><a href="#" onClick={()=>show('')}>Accueil</a>{['Femme','Homme','Mixte'].map(t=><button key={t} onClick={()=>browse(t)}>{t}</button>)}<button onClick={()=>show('Comment commander ?')}>Guide de commande</button></>
 return <>
 <header><button className="mobile" aria-label="Menu" onClick={()=>show('Menu')}><Menu/></button>
 <a className="logo brand-name" href="#">Ghazouani<small>PARFUMS</small></a>
 <nav>{links}</nav><div className="tools">
 <button aria-label="Recherche" onClick={()=>{search('');show('Recherche')}}><Search/></button>
 <button aria-label="Favoris" onClick={()=>show('Mes favoris')}><Heart/>{saved.length>0&&<b>{saved.length}</b>}</button>
 <button aria-label="Panier" onClick={()=>show('Mon panier')}><ShoppingBag/><b>{inCart.reduce((s,p)=>s+cart[p.id],0)}</b></button></div></header>
 {current?<main id="detail"><a href="#collection">← Retour à la collection</a><Product key={current.id} p={current} add={add}/>
 <h2>À découvrir aussi</h2>{cards(products.filter(p=>p!==current).slice(0,4))}</main>:<main>
 <section className="hero"><small>Maison de parfums</small><h1>Votre parfum,<br/><i>votre signature.</i></h1>
 <button className="cta" onClick={()=>browse('Tous')}>Découvrir la collection <ArrowRight/></button>
 {featured&&<a className="feature" href="#parfum-0">{featured.name} · {featured.price} DH <ArrowRight/></a>}</section>
 <section id="collection"><div className="bar"><h2>Nos parfums</h2><div id="filters">{['Tous','Femme','Homme','Mixte'].map(t=><button key={t} aria-pressed={category===t} onClick={()=>filter(t)}>{t}</button>)}</div>
 <select aria-label="Trier par" value={sort} onChange={e=>order(e.target.value)}><option value="">Trier par</option><option value="1">Prix croissant</option><option value="-1">Prix décroissant</option><option value="az">Nom A–Z</option></select></div>
 {list.length?cards(list):<p>{status||'Aucun parfum disponible dans cette sélection.'}</p>}</section></main>}
 <footer><a href="#admin">Espace vendeur</a><a href="#">Ghazouani Parfums</a><button onClick={()=>show('Comment commander ?')}>Comment commander ?</button></footer>
 {panel&&<Drawer key={panel} title={panel} close={()=>{show('');search('')}}>
 {panel==='Menu'&&<div className="menu">{links}</div>}
 {panel==='Recherche'&&<><input autoFocus type="search" placeholder="Parfum ou note olfactive…" value={query} onChange={e=>search(e.target.value)}/>{products.some(match)?cards(products.filter(match)):<p>Aucun parfum trouvé.</p>}</>}
 {panel==='Mes favoris'&&(saved.length?cards(saved):<p>Touchez le cœur sur un parfum pour le retrouver ici.</p>)}
 {panel==='Comment commander ?'&&<><p>Choisissez vos parfums et ajoutez-les au panier. Ajustez les quantités puis ouvrez WhatsApp.</p><p>Envoyez le message prérempli au vendeur pour confirmer les produits, le paiement et la livraison.</p><button className="cta" onClick={()=>browse('Tous')}>Explorer la collection <ArrowRight/></button></>}
 {panel==='Mon panier'&&(inCart.length?<>{inCart.map(p=><div className="line" key={p.id}><Photo p={p}/><div>{p.name}<Quantity n={cart[p.id]} change={n=>add(p.id,n)}/></div>{money(cart[p.id]*p.price)} DH<button aria-label="Retirer" onClick={()=>add(p.id,-cart[p.id])}><Trash2/></button></div>)}
 <strong>Total · {money(inCart.reduce((s,p)=>s+cart[p.id]*p.price,0))} DH</strong><Checkout catalog={products} cart={cart}/><button onClick={()=>show('')}>← Continuer mes achats</button></>:<><p>Votre panier est vide.</p><button className="cta" onClick={()=>browse('Tous')}>Voir les parfums</button></>)}
 </Drawer>}
 </>
}
createRoot(document.getElementById('root')).render(<App/>)





