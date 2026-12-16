// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{G,ie}from"./chunk-kznr7yj4.js";import{pe}from"./chunk-fq96j556.js";import{Be}from"./chunk-9vf5ftvd.js";import{ot}from"./chunk-fkyy2fbg.js";import{PKo}from"./chunk-872997pb.js";import{WQa,PS,jQa}from"./chunk-pbr38nfg.js";import{jue,fxe}from"./chunk-qg7x9qhk.js";import{ko}from"./chunk-2ka6c5j2.js";async function _na(){if(PS()&&jQa())await ie(Promise.resolve(ot().headlessConnectorsAtStart),fxe())}async function _zs(o,t){if(o.startsWith("claude_ai_"))return _na();try{let r=()=>t().filter((c)=>!WQa(c.config)),e=o.startsWith("mcp__")&&PKo(o,r()),i=e?o:ko(Be(o,":")),n=Date.now()+(e?jue():Math.min(fxe(),jue()));while((e||PS())&&pe()&&Date.now()<n&&PKo(i,r()))await G(50)}catch{}}function RKl(o,t,r){if(o===null||!/^\/(claude_ai_|mcp__|[\w-]+:)/.test(o))return null;try{return t()?_zs(o.slice(1),r):null}catch{return _zs(o.slice(1),r)}}
export{_na,_zs,RKl};
