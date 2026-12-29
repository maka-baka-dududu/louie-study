import http from 'node:http'
import fs from 'node:fs'
const paths={'/':'private-ui/ai-hq-app.html','/ai-hq-app.js':'private-ui/ai-hq-app.js','/ai-hq-3d.js':'private-ui/ai-hq-3d.js','/ai-hq-icon-192.png':'ai-hq-assets/icon-192.png','/ai-hq-assets/hq-office.glb':'ai-hq-assets/hq-office.glb','/manifest.webmanifest':'ai-hq-assets/manifest.webmanifest'}
const json=k=>JSON.parse(fs.readFileSync('ai-hq-assets/'+k+'.json'))
http.createServer((req,res)=>{
let p=req.url.split('?')[0]
res.setHeader('Cache-Control','no-store')
if(req.method!=='GET'||req.headers.host!=='127.0.0.1:41738'){res.writeHead(403);return res.end()}
if(p==='/api/bootstrap')return res.end('{}')
if(p==='/api/ai-hq/state')return res.end(JSON.stringify({daily:json('daily'),quotas:json('quotas')}))
if(!Object.hasOwn(paths,p)){res.writeHead(404);return res.end()}
res.setHeader('Content-Type',p==='/'?'text/html;charset=utf-8':p.endsWith('js')?'text/javascript':p.endsWith('png')?'image/png':p.endsWith('glb')?'model/gltf-binary':'application/json')
res.end(fs.readFileSync(paths[p]))
}).listen(41738,'127.0.0.1')
