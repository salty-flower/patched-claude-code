// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,H,x,u}from"./chunk-sdc2yvh4.js";import{f}from"./chunk-m9cwgt3r.js";import{at}from"./chunk-23k6rn55.js";var r=f(()=>u({reads:x(u({docId:n(),read:u({method:H("project_read"),path:n(),version:n().optional(),content:n(),created_at:n().nullable()}),hash:n().optional()}))}));function iZ(e){if(!a(e))return;let{reads:t}=e;return t.filter((o)=>at(o.docId)!==null)}function a(e){return r().safeParse(e).success}
export{iZ};
