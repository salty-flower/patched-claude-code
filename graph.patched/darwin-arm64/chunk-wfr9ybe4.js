// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{V}from"./chunk-bhankhfx.js";import{of}from"./chunk-xvvmaj66.js";import{Dye}from"./chunk-12bm84bm.js";import{Fe}from"./chunk-515c3dzf.js";var o="/v1/claudeai-agents/mcp",t="f688f3fc-1d05-5bd1-9c48-9854ec083044",Rtl=new Fe(()=>({})),xtl=new Fe(()=>({}));function r_o(e,r){let s=e.servers.get(r.name);return s!==void 0&&r.config.type==="http"&&r.config.url===s&&e.heldSinceBoot(r.name)}var PGe=/^file_[A-Za-z0-9_-]{1,128}$/,s_o="get_task";function qdr(e){return e==="start_task"||e==="update_task"}function clt(e){return Dye(e,{path:o,serverId:t})}function Otl(e){if(e.config.type!=="http"||!of(e.config.url))return!1;return V()?Ecs(e):clt(e)}function Ecs(e){if(e.config.type!=="http"||!of(e.config.url))return!1;try{return new URL(e.config.url).searchParams.getAll("toolbox_mcp_server_id").some((r)=>r.toLowerCase()===t)}catch{return!1}}function dvi(e){return clt(e)||V()&&Ecs(e)}
export{Rtl,xtl,r_o,PGe,s_o,qdr,clt,Otl,Ecs,dvi};
