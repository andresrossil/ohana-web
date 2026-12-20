const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=cp.execFileSync(process.execPath,[path.join(__dirname,'build-pages.mjs')],{encoding:'utf8'}).trim();
const files=new Set(['tienda-dev/index.html','tienda-dev.js','catalog-dev.js','commercial-auth.js','supabase-dev.js','product-dev.js','style.css','INICIO.png','FONDO CATALOGO.png']);
http.createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;
 let f=decodeURIComponent(p.replace(/^\/ohana-web\//,''));
 if (f==='tienda-dev/') f+='index.html';
 if (!files.has(f)&&!/^assets\/(?:[\w-]+\/)*[\w-]+\.(?:png|jpe?g|webp)$/i.test(f)){res.writeHead(404).end();return;}
 const dest=path.join(root,f);
 if (!fs.existsSync(dest)){res.writeHead(404).end();return;}
 res.writeHead(200,{'Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Type':{'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'}[path.extname(f)]||'application/octet-stream'});
 fs.createReadStream(dest).pipe(res);
}).listen(4197,'127.0.0.1',()=>console.log('OHANA dev http://127.0.0.1:4197/ohana-web/tienda-dev/'));
