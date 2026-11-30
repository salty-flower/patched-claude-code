// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{N}from"./chunk-kpsx6rkm.js";import{i}from"./chunk-tf0snzjn.js";import{s}from"./chunk-xc5r471z.js";import{f_,zs,OG}from"./chunk-nqjwzxrr.js";import{j}from"./chunk-0e40zycy.js";var t="--inherit-permission-mode";function d(e){return e===t||e.startsWith(`${t}=`)}class f{mode}var c=new j(()=>new f);function p(){return c.of(N().host)}function uWa({inheritPermissionModeCli:e,resolvedMode:n,storageV5:r}){if(!e)return;p().mode=n,OG("--permission-mode",[t],n,void 0,r).catch((o)=>i(o))}async function fWa(e){let n=p(),r=n.mode;if(r===void 0)return;let o=s.CLAUDE_JOB_DIR;if(!o||s.CLAUDE_CODE_SESSION_KIND!=="bg"){n.mode=void 0;return}let a=await zs(o,e);if(!a?.respawnFlags)return;if(!a.respawnFlags.some(d)){n.mode=void 0;return}await OG("--permission-mode",[t],r,void 0,e,void 0,(u)=>u.some(d)),f_(o);let m=await zs(o,e);if(m?.respawnFlags&&!m.respawnFlags.some(d))n.mode=void 0}
export{uWa,fWa};
