// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{oW,RX}from"./chunk-9kekh9m1.js";import{nqs}from"./chunk-67kpm968.js";import{Ct}from"./chunk-mzagynaj.js";var l=Ct(oW(),1);import{createServer as P}from"http";class v extends nqs{#t=P((t,e)=>{let r=URL.parse(t.url??"","http://localhost")?.pathname;if(r==="/metrics")this.#r(e);else if(r===void 0)e.statusCode=400,e.end("Bad Request");else e.statusCode=404,e.end()}).unref();#e;constructor(){super();let t=RX("OTEL_EXPORTER_PROMETHEUS_PORT")||9464,e=process.env.OTEL_EXPORTER_PROMETHEUS_HOST||void 0;this.#e=new Promise((r)=>{this.#t.on("error",(o)=>{l.diag.error(String(o)),r()}).listen({port:t,host:e},r)}).catch((r)=>l.diag.error(String(r)))}async#r(t){t.setHeader("content-type","text/plain");try{t.end(E(await this.collect()))}catch(e){t.end(`# failed to export metrics: ${s(String(e))}`)}}async forceFlush(){}async onShutdown(){if(await this.#e,this.#t.listening)await new Promise((t)=>this.#t.close(t))}}function E({resource:t,scopeMetrics:e}){let r=a(t.attributes),o="";for(let{scope:n,metrics:m}of e){let g=a({otel_scope_name:n.name,...n.version&&{otel_scope_version:n.version}});for(let c of m){let{description:h,unit:d}=c.descriptor,i=p(c.descriptor.name).replace(/(_total)?$/,"_total");o+=`# HELP ${i} ${s(h||"description missing")}
`,o+=d?`# UNIT ${i} ${s(d)}
`:"",o+=`# TYPE ${i} counter
`;for(let{attributes:_,value:f}of c.dataPoints){let u=a(_);o+=`${i}{${u&&`${u},`}${g}} ${f===1/0?"+Inf":f}
`}}}return`# HELP target_info Target metadata
# TYPE target_info gauge
target_info${r&&`{${r}}`} 1
${o||"# no registered metrics"}`}function a(t){let e="";for(let[r,o=""]of Object.entries(t)){let n=typeof o==="string"?o:JSON.stringify(o);e+=`${e&&","}${p(r)}="${s(n).replaceAll('"',"\\\"")}"`}return e}function p(t){return t.replace(/[\W_]+/g,"_").replace(/^\d/,"_$&")}function s(t){return t.replaceAll("\\","\\\\").replaceAll(`
`,"\\n")}export{v as PrometheusExporter};
