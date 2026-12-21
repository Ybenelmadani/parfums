import {preview} from 'vite'
import {mkdtempSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
import {whatsapp} from './catalogue.js'
assert.equal(whatsapp,'212702816972')
process.env.PHOTO_DIR=mkdtempSync(join(tmpdir(),'nera-'))
const server=await preview({preview:{host:'127.0.0.1',port:4197}})
try{
const base=server.resolvedUrls.local[0]
const api=base+'api/'
const headers={Authorization:'Bearer '+process.env.ADMIN_KEY,'Content-Type':'image/png'}
assert.ok(!(await (await fetch(base+'.env.local')).text()).includes(process.env.ADMIN_KEY))
assert.equal((await fetch(api+'login',{method:'POST',headers})).status,204)
const url=api+'photos/1'
assert.equal((await fetch(url,{method:'PUT'})).status,401)
assert.equal((await fetch(url,{method:'PUT',headers,body:'abc'})).status,415)
assert.equal((await fetch(url,{method:'PUT',headers,body:readFileSync('collection.png')})).status,204)
const list=await (await fetch(api+'photos')).json()
assert.equal((await fetch(new URL(list[1],base))).headers.get('content-type'),'image/webp')
assert.equal((await fetch(url,{method:'DELETE',headers})).status,204)
assert.deepEqual(await (await fetch(api+'photos')).json(),{})
const send=(method,path,body)=>fetch(api+path,{method,headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(body)})
const products=async()=> (await fetch(api+'products')).json()
const original=(await products())[0]
const product={...original,price:139.95,volume:80,name:'Test',description:'Nouveau parfum'}
assert.equal((await fetch(api+'products/0',{method:'DELETE'})).status,401)
assert.equal((await send('PUT','products/0',{...product,price:-1})).status,400)
assert.equal((await send('PUT','products/0',product)).status,200)
assert.deepEqual((await products())[0],product)
const created=(await (await send('POST','products',{...product,photo:readFileSync('collection.png').toString('base64')})).json()).at(-1)
assert.ok(created.image.startsWith('/api/photos/'))
assert.notEqual(created.id,0)
const endpoint='products/'+created.id
assert.equal((await send('PUT',endpoint,{...created,visible:false})).status,200)
assert.ok(!(await products()).some(p=>p.id===created.id))
assert.ok((await (await fetch(api+'admin/products',{headers})).json()).some(p=>p.id===created.id))
assert.equal((await send('DELETE',endpoint)).status,200)
assert.equal((await send('DELETE',endpoint)).status,404)
console.log('Photos et catalogue OK')
}finally{await server.close()}



