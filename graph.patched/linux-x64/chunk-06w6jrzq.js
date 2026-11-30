// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{NB}from"./chunk-6bm6jz2w.js";import{ft}from"./chunk-v334rs6j.js";import{In,$a}from"./chunk-14sqc5qa.js";import{QQe}from"./chunk-1ex37dk6.js";import{Sgr}from"./chunk-ncebxeyd.js";import{mMl,qJ}from"./chunk-hd2zz418.js";import{bjt}from"./chunk-vmak7hke.js";import{Amn,tAo}from"./chunk-hm9x1h0f.js";import{Eh}from"./chunk-yevs3b16.js";function n(e){return qJ()&&Ain(e)!==void 0}function fZa(e,r){try{if(!n(e))return!1;let o=$a("allow_connector_file_downloads");return o===null||bjt(o)==="policy_unread"&&!r}catch{return!1}}function Nlo(e){return Eh(e.config)!==void 0&&QQe(e.capabilities)&&qJ()}function Qls(e){return n(e.config)||qJ()&&Sgr(e)!==void 0}function Ain(e){let r=mMl(e);if(r!==void 0)return r;let o=tAo(e);return o===void 0||!Amn()||!NB()||!In("allow_connector_file_downloads")?void 0:{via:"direct",mcpUrl:o.href,redirectedTo:ft().redirectedMcpAddresses.get(o.href)}}
export{fZa,Nlo,Qls,Ain};
