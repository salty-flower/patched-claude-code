// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{C$}from"./chunk-v1kyay09.js";import{aUn,frs,EBa}from"./chunk-j9jj9vvd.js";import{On,Al}from"./chunk-ydtc05rq.js";import{wht}from"./chunk-2n3jvyyk.js";import{AKo}from"./chunk-h4xv9s1a.js";import{MNd,pie}from"./chunk-6xed68pj.js";import{enn}from"./chunk-df73gshj.js";import{Yg}from"./chunk-3smqf0qk.js";function n(e){return pie()&&SOn(e)!==void 0}function Sed(e,r){try{if(!n(e))return!1;let o=Al("allow_connector_file_downloads");return o===null||enn(o)==="policy_unread"&&!r}catch{return!1}}function G2r(e){return Yg(e.config)!==void 0&&wht(e.capabilities)&&pie()}function g3s(e){return n(e.config)||pie()&&AKo(e)!==void 0}function SOn(e){let r=MNd(e);if(r!==void 0)return r;let o=frs(e);return o===void 0||!aUn()||!C$()||!On("allow_connector_file_downloads")?void 0:{via:"direct",mcpUrl:o.href,redirectedTo:EBa().get(o.href)}}
export{Sed,G2r,g3s,SOn};
