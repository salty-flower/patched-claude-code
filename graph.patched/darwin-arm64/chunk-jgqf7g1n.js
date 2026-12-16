// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{O1}from"./chunk-zcwbv349.js";import{rUn,Kss,sja}from"./chunk-h7pe5tem.js";import{On,vl}from"./chunk-3nvd5yhw.js";import{$ht}from"./chunk-sfmpcm79.js";import{DVo}from"./chunk-8yagbqz9.js";import{f$d,wie}from"./chunk-ctm9gq2s.js";import{vnn}from"./chunk-70c877mj.js";import{Jg}from"./chunk-pstxtxxr.js";function n(e){return wie()&&oIn(e)!==void 0}function yod(e,r){try{if(!n(e))return!1;let o=vl("allow_connector_file_downloads");return o===null||vnn(o)==="policy_unread"&&!r}catch{return!1}}function nVr(e){return Jg(e.config)!==void 0&&$ht(e.capabilities)&&wie()}function s7s(e){return n(e.config)||wie()&&DVo(e)!==void 0}function oIn(e){let r=f$d(e);if(r!==void 0)return r;let o=Kss(e);return o===void 0||!rUn()||!O1()||!On("allow_connector_file_downloads")?void 0:{via:"direct",mcpUrl:o.href,redirectedTo:sja().get(o.href)}}
export{yod,nVr,s7s,oIn};
