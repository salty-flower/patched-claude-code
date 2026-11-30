// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{N}from"./chunk-bhankhfx.js";import{i}from"./chunk-8k72f2yb.js";import{s}from"./chunk-e49737k9.js";import{m_,Vs,$2}from"./chunk-asy4ynqg.js";import{W}from"./chunk-acvdgrxm.js";var t="--inherit-permission-mode";function d(e){return e===t||e.startsWith(`${t}=`)}class f{mode}var c=new W(()=>new f);function p(){return c.of(N().host)}function rGa({inheritPermissionModeCli:e,resolvedMode:n,storageV5:r}){if(!e)return;p().mode=n,$2("--permission-mode",[t],n,void 0,r).catch((o)=>i(o))}async function sGa(e){let n=p(),r=n.mode;if(r===void 0)return;let o=s.CLAUDE_JOB_DIR;if(!o||s.CLAUDE_CODE_SESSION_KIND!=="bg"){n.mode=void 0;return}let a=await Vs(o,e);if(!a?.respawnFlags)return;if(!a.respawnFlags.some(d)){n.mode=void 0;return}await $2("--permission-mode",[t],r,void 0,e,void 0,(u)=>u.some(d)),m_(o);let m=await Vs(o,e);if(m?.respawnFlags&&!m.respawnFlags.some(d))n.mode=void 0}
export{rGa,sGa};
