import express from 'express'
import sharp from 'sharp'
import {randomBytes,timingSafeEqual} from 'node:crypto'
import {readFileSync,existsSync,writeFileSync,mkdirSync,statSync,renameSync,unlinkSync} from 'node:fs'
import {resolve} from 'node:path'
import {parfums} from './catalogue.js'

export function photoApi(){
 if(!process.env.ADMIN_KEY){
   if(!existsSync('.env.local')) writeFileSync('.env.local','ADMIN_KEY='+randomBytes(24).toString('base64url')+'\n',{flag:'wx',mode:0o600})
   process.loadEnvFile('.env.local')
 }
 if(!/^[A-Za-z0-9_-]{24,128}$/.test(process.env.ADMIN_KEY||'')) throw Error('Configurez ADMIN_KEY dans .env.local')
 const key=Buffer.from('Bearer '+process.env.ADMIN_KEY)
 const dir=resolve(process.env.PHOTO_DIR||'photos')
 mkdirSync(dir,{recursive:true})
 const path=id=>resolve(dir,id+'.webp')
 const database=resolve(dir,'catalogue.json')
 let db=existsSync(database)?JSON.parse(readFileSync(database,'utf8')):{
   next:parfums.length,
   items:parfums.map(([name,type,price,description,image],id)=>({id,name,type,price,description,image,volume:50,visible:true}))
 }
 function commit(data){
   writeFileSync(database+'.tmp',JSON.stringify(data))
   renameSync(database+'.tmp',database)
   db=data
 }
 const find=id=>db.items.find(p=>String(p.id)===id)
 const image=id=>{
   const stat=statSync(path(id),{throwIfNoEntry:false})
   return stat?'/api/photos/'+id+'?v='+stat.mtimeMs:null
 }
 const catalog=(admin=false)=>db.items.filter(p=>admin||p.visible).map(p=>({...p,image:image(p.id)??p.image}))
 const api=express()
 api.get('/products',(req,res)=>res.set('Cache-Control','no-store').json(catalog()))
 api.use((req,res,next)=>{
   res.set('Cache-Control','no-store')
   res.set('X-Content-Type-Options','nosniff')
   next()
 })
 api.param('id',(req,res,next,id)=>{
   if(!/^\d+$/.test(id)||!find(id))return res.sendStatus(404)
   next()
 })
 api.get('/photos',(req,res)=>{
   const result={}
   db.items.filter(p=>p.visible).forEach(({id})=>{
     const stat=statSync(path(id),{throwIfNoEntry:false})
     if(stat)result[id]='/api/photos/'+id+'?v='+stat.mtimeMs
   })
   res.json(result)
 })
 api.get('/photos/:id',(req,res)=>res.sendFile(path(req.params.id)))
 api.use((req,res,next)=>{
   const given=Buffer.from(req.headers.authorization||'')
   if(given.length!==key.length||!timingSafeEqual(given,key))return res.sendStatus(401)
   next()
 })
 api.post('/login',(req,res)=>res.sendStatus(204))
 async function convert(bytes){
     const input=sharp(bytes,{limitInputPixels:55000000})
     if(!['jpeg','png','webp','heif','avif'].includes((await input.metadata()).format))throw Error('Format')
     return await input.rotate().resize(1200,1200,{fit:'cover'}).webp({quality:86}).toBuffer()
 }
 api.get('/admin/products',(req,res)=>res.json(catalog(true)))
 api.delete('/products/:id',(req,res)=>{
   const id=Number(req.params.id)
   commit({...db,items:db.items.filter(p=>p.id!==id)})
   if(existsSync(path(id)))unlinkSync(path(id))
   res.json(catalog(true))
 })
 async function save(req,res){
   const {name,type,price,volume,description,visible,photo,restore}=req.body??{}
   const valid=(s,n)=>typeof s==='string'&&s.trim()&&s.length<=n
   if(!valid(name,80)||!valid(description,2000)||!['Homme','Femme','Mixte'].includes(type)
      ||!Number.isInteger(volume)||volume<1||volume>5000||typeof visible!=='boolean'
      ||!Number.isFinite(price)||price<=0||price>1000000||Number(price.toFixed(2))!==price)return res.sendStatus(400)
   let data
   if(photo){
     try{
       const bytes=Buffer.from(photo,'base64')
       if(bytes.length>12*1024*1024)return res.sendStatus(413)
       data=await convert(bytes)
     }catch{return res.sendStatus(415)}
   }
   const old=find(req.params.id)
   if(req.params.id&&!old)return res.sendStatus(404)
   const id=old?.id??db.next
   const item={id,name:name.trim(),type,price,volume,description:description.trim(),visible,image:old?.image??null}
   const file=path(id)
   if(data){
     writeFileSync(file+'.tmp',data)
     renameSync(file+'.tmp',file)
   }else if(restore===true&&existsSync(file))unlinkSync(file)
   commit({next:old?db.next:id+1,items:old?db.items.map(p=>p.id===id?item:p):[...db.items,item]})
   res.json(catalog(true))
 }
 api.post('/products',express.json({limit:'17mb'}),save)
 api.put('/products/:id',express.json({limit:'17mb'}),save)
 api.put('/photos/:id',express.raw({type:'image/*',limit:'12mb'}),async(req,res)=>{
   if(!req.body?.length)return res.sendStatus(400)
   let data
   try{data=await convert(req.body)}catch{return res.sendStatus(415)}
   if(!find(req.params.id))return res.sendStatus(404)
   const target=path(req.params.id)
   writeFileSync(target+'.tmp',data)
   renameSync(target+'.tmp',target)
   res.sendStatus(204)
 })
 api.delete('/photos/:id',(req,res)=>{
   const file=path(req.params.id)
   if(existsSync(file))unlinkSync(file)
   res.sendStatus(204)
 })
 api.use((err,req,res,next)=>res.sendStatus(err.status||500))
 return api
}



