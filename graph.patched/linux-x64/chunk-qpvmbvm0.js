// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,x,P,u}from"./chunk-pkcz3wzh.js";import{f}from"./chunk-m2j3hc35.js";import{at}from"./chunk-8j8rfzrq.js";var r=f(()=>u({reads:P(u({docId:n(),read:u({method:x("project_read"),path:n(),version:n().optional(),content:n(),created_at:n().nullable()}),hash:n().optional()}))}));function QQ(e){if(!a(e))return;let{reads:t}=e;return t.filter((o)=>at(o.docId)!==null)}function a(e){return r().safeParse(e).success}
export{QQ};
