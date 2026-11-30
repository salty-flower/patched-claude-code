// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{K}from"./chunk-kpsx6rkm.js";import{tf}from"./chunk-8ezg1sd8.js";import{bye}from"./chunk-26vfh9c9.js";import{Fe}from"./chunk-qr777a8f.js";var o="/v1/claudeai-agents/mcp",t="f688f3fc-1d05-5bd1-9c48-9854ec083044",gZa=new Fe(()=>({})),_Za=new Fe(()=>({}));function mgr(e,r){let s=e.servers.get(r.name);return s!==void 0&&r.config.type==="http"&&r.config.url===s&&e.heldSinceBoot(r.name)}var wze=/^file_[A-Za-z0-9_-]{1,128}$/,hgr="get_task";function Blo(e){return e==="start_task"||e==="update_task"}function zat(e){return bye(e,{path:o,serverId:t})}function yZa(e){if(e.config.type!=="http"||!tf(e.config.url))return!1;return K()?nds(e):zat(e)}function nds(e){if(e.config.type!=="http"||!tf(e.config.url))return!1;try{return new URL(e.config.url).searchParams.getAll("toolbox_mcp_server_id").some((r)=>r.toLowerCase()===t)}catch{return!1}}function hki(e){return zat(e)||K()&&nds(e)}
export{gZa,_Za,mgr,wze,hgr,Blo,zat,yZa,nds,hki};
