// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{N}from"./chunk-jrabtc4a.js";import{i}from"./chunk-j9mjsar2.js";import{r}from"./chunk-yqe5b9pc.js";import{sS,Ii,rz}from"./chunk-y32mf5k1.js";import{cd}from"./chunk-v1kyay09.js";import{G}from"./chunk-8fptgj7w.js";var t="--inherit-permission-mode";function d(e){return e===t||e.startsWith(`${t}=`)}class f{mode}var u=new G(()=>new f);function p(){return u.of(N().host)}function oWl({inheritPermissionModeCli:e,resolvedMode:n,storageV5:s}){if(!e&&!cd())return;p().mode=n,rz("--permission-mode",[t],n,void 0,s).catch((o)=>i(o))}async function rWl(e){let n=p(),s=n.mode;if(s===void 0)return;let o=r.CLAUDE_JOB_DIR;if(!o||r.CLAUDE_CODE_SESSION_KIND!=="bg"){n.mode=void 0;return}let m=await Ii(o,e);if(!m?.respawnFlags)return;if(!m.respawnFlags.some(d)){n.mode=void 0;return}await rz("--permission-mode",[t],s,void 0,e,void 0,(c)=>c.some(d)),sS(o);let a=await Ii(o,e);if(a?.respawnFlags&&!a.respawnFlags.some(d))n.mode=void 0}
export{oWl,rWl};
