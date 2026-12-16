// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{_}from"./chunk-6h7haswc.js";import{VCn}from"./chunk-ch956f4q.js";import{G}from"./chunk-8fptgj7w.js";var r=2000,i=/^(?:GH_|GITHUB_|XDG_|DBUS_|PATH|HOME$|APPDATA$)/i;class a{#t;async read(n){let o=_(Object.entries(process.env).filter(([t])=>i.test(t))),e=this.#t;if(e?.env===o&&(e.settledAt===void 0||n.monotonicNow()-e.settledAt<=r)){let t=await e.status.catch(()=>{return});if(t?.status==="authenticated"||t?.status==="not_authenticated")return t}let s={env:o,status:VCn({allowNetworkFallbackForOldGh:!1}),settledAt:void 0};this.#t=s;try{return await s.status}finally{s.settledAt=n.monotonicNow()}}}var YLr=new G(()=>new a);
export{YLr};
