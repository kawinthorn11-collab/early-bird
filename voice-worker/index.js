// This public worker can read only its own static assets. Safari also probes
// bytes=0-1 before playing. All voice assets in a release are < 1 MiB.
export function byteSpan(header,length) {
  if (!header) return null;
  const match=/^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!match || !match[1] && !match[2]) return null; // Ignore multipart or malformed ranges.
  const start=match[1]?Number(match[1]):Math.max(0,length-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(Number(match[2]),length-1):length-1;
  return start>end || start>=length ? false : {start,end};
}

export default {
  async fetch(req,env) {
    const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'HEAD, GET, OPTIONS',
      'Access-Control-Allow-Headers':'Range, If-Range','Access-Control-Expose-Headers':'Content-Length, Content-Range, Accept-Ranges, ETag'};
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
    if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405,headers:cors});
    const url=new URL(req.url);
    url.search='';
    const source=await env.ASSETS.fetch(new Request(url,{method:req.method}));
    if(!source.ok) return new Response(null,{status:source.status,headers:cors});
    const h=new Headers(source.headers);
    for(const [k,v] of Object.entries(cors))h.set(k,v);
    h.set('Accept-Ranges','bytes');
    h.set('Cache-Control','public, max-age=31536000, immutable');
    h.set('X-Content-Type-Options','nosniff');
    const ifRange=req.headers.get('If-Range');
    const range=req.method==='GET' && (!ifRange || ifRange===h.get('ETag')) && req.headers.get('Range');
    if(!range)return new Response(source.body,{headers:h});
    const bytes=await source.arrayBuffer();
    const span=byteSpan(range,bytes.byteLength);
    if(span===null)return new Response(bytes,{headers:h});
    if(!span){
      h.set('Content-Range','bytes */'+bytes.byteLength);h.set('Content-Length','0');
      return new Response(null,{status:416,headers:h});
    }
    const {start,end}=span;
    h.set('Content-Range','bytes '+start+'-'+end+'/'+bytes.byteLength);
    h.set('Content-Length',String(end-start+1));
    return new Response(bytes.slice(start,end+1),{status:206,headers:h});
  }
};
