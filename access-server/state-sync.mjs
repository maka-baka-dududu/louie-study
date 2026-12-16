// The normal edit route can reconstruct a JSON text splice against its visible
// revision. The caller still validates and merges the result before publishing.
const limit=32_000_000;
const utf8=new TextEncoder();
export async function readStateWrite(request,readJSON,allowCompact){
 if(request.headers.get('content-type')!=='application/vnd.louie.state+gzip')
   return readJSON(request,limit);
 if(!allowCompact||!request.body||Number(request.headers.get('content-length'))>limit)
   throw Error('INVALID_STATE_BODY');
 const body=request.body.pipeThrough(new DecompressionStream('gzip'));
 // Bound the inflated stream, including requests without Content-Length.
 return readJSON(new Response(body),limit);
}
export async function expandStateChange(base,change){
 const {start,end,insert,digest}=change;
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||
    typeof insert!=='string'||typeof digest!=='string'||!/^[a-f0-9]{64}$/.test(digest))
   throw Error('INVALID_STATE_CHANGE');
 const original=JSON.stringify(base);
 if(end>original.length)return null;
 if(original.length-(end-start)+insert.length>limit)throw Error('STATE_TOO_LARGE');
 const result=original.slice(0,start)+insert+original.slice(end);
 const bytes=utf8.encode(result);
 if(bytes.length>limit)throw Error('STATE_TOO_LARGE');
 const checksum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(checksum!==digest)return null;
 return JSON.parse(result);
}
