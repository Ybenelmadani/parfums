const {spawn}=require('child_process'), assert=require('assert'),fs=require('fs')
const profile=fs.mkdtempSync(require('path').join(require('os').tmpdir(),'nera'))
const proc=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-gpu','--user-data-dir='+profile,'--remote-debugging-port=0','about:blank'],{windowsHide:true})
const timer=setTimeout(()=>{proc.kill();process.exit(1)},35000)
proc.stderr.on('data',async data=>{
const port=String(data).match(/127\.0\.0\.1:(\d+)\/devtools/)
if(!port)return
const [page]=await (await fetch('http://127.0.0.1:'+port[1]+'/json')).json()
const ws=new WebSocket(page.webSocketDebuggerUrl)
let id=0
const run=(method,params)=>new Promise(resolve=>{ws.onmessage=e=>{let r=JSON.parse(e.data);if(r.id===id)resolve(r.result)};ws.send(JSON.stringify({method,params,id:++id}))})
const js=async expression=>(await run('Runtime.evaluate',{expression,returnByValue:true})).result.value
ws.onopen=async()=>{
process.env.PHOTO_DIR=fs.mkdtempSync(require('path').join(require('os').tmpdir(),'nera-test'))
process.env.ADMIN_KEY=require('crypto').randomBytes(24).toString('hex')
const server=await (await import('vite')).preview({preview:{host:'127.0.0.1',port:4192}})
try{
await run('Page.navigate',{url:server.resolvedUrls.local[0]})
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const click=async s=>{assert(await js('!!document.querySelector('+JSON.stringify(s)+')'),s);await js('document.querySelector('+JSON.stringify(s)+').click()');await delay(120)}
await delay(900)
for(const width of [1440,375]){
await run('Emulation.setDeviceMetricsOverride',{width,height:850,mobile:width<500,deviceScaleFactor:1})
assert(await js('document.body.scrollWidth<=document.documentElement.clientWidth'))
await click('#filters button:nth-child(2)')
assert.equal(await js('document.querySelectorAll(".card").length'),3)
await click('#filters button')
await click('.like')
await click('.tools button:nth-child(2)')
assert.equal(await js('document.querySelectorAll("dialog .card").length'),1)
await click('dialog .like')
await click('.close')
await click('.tools button')
await run('Input.insertText',{text:'ambre'})
await delay(180)
assert.equal(await js('document.querySelectorAll("dialog .card").length'),1)
await click('dialog .card a')
await click('.step button:last-child')
await click('.buy .cta')
assert.match(await js('decodeURIComponent(document.querySelector("dialog .wa").href)'),/240 DH/)
await click('.line button[aria-label=Retirer]')
await click('.close')
await click('.logo')
console.log(width,'OK')
}
await click('footer a')
const fill=async (name,text)=>{
 await js('document.querySelector("input[name='+name+']").select()')
 await run('Input.insertText',{text})
}
await fill('code',process.env.ADMIN_KEY)
await click('form button')
await click('.admin .line')
await fill('price','144')
await fill('volume','90')
await click('.admin .wa')
assert.match(await js('document.querySelector(".admin .line").textContent'),/144 DH/)
await click('.admin a')
await delay(300)
await click('.quick')
assert.match(await js('decodeURIComponent(document.querySelector("dialog .wa").href)'),/90 ml.*144 DH/)
console.log('Admin mobile et commande OK')
}finally{await server.close();await run('Browser.close',{});clearTimeout(timer)}
}
})


