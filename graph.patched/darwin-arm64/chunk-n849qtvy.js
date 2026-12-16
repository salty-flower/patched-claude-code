// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{N}from"./chunk-fq96j556.js";import{i}from"./chunk-9yd6jbks.js";import{r}from"./chunk-3sgya0kt.js";import{aS,Li,cG}from"./chunk-106fc3jm.js";import{cd}from"./chunk-zcwbv349.js";import{j}from"./chunk-q3r3pmdc.js";var t="--inherit-permission-mode";function d(e){return e===t||e.startsWith(`${t}=`)}class f{mode}var u=new j(()=>new f);function p(){return u.of(N().host)}function gGl({inheritPermissionModeCli:e,resolvedMode:n,storageV5:s}){if(!e&&!cd())return;p().mode=n,cG("--permission-mode",[t],n,void 0,s).catch((o)=>i(o))}async function _Gl(e){let n=p(),s=n.mode;if(s===void 0)return;let o=r.CLAUDE_JOB_DIR;if(!o||r.CLAUDE_CODE_SESSION_KIND!=="bg"){n.mode=void 0;return}let m=await Li(o,e);if(!m?.respawnFlags)return;if(!m.respawnFlags.some(d)){n.mode=void 0;return}await cG("--permission-mode",[t],s,void 0,e,void 0,(c)=>c.some(d)),aS(o);let a=await Li(o,e);if(a?.respawnFlags&&!a.respawnFlags.some(d))n.mode=void 0}
export{gGl,_Gl};
