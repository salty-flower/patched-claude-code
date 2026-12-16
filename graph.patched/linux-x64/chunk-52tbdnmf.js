// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{de}from"./chunk-c1yw9ee7.js";import{bg,bx}from"./chunk-rj7j1d01.js";import{vYa,aot,cue,JWn}from"./chunk-nt21y4h7.js";function _wo(){let n=bg();return n?{entrypoint:n.toLowerCase().slice(0,64)}:{}}function eki(){let n=vYa();return n&&!bx()?{session_id:n}:{}}var kYa=3600000;function Gfs(){let n=de().sessionHintsRefusedAt;if(n!==void 0&&Date.now()-n<kYa)return{};return{..._wo(),...eki()}}function zfs(){de().sessionHintsRefusedAt=Date.now()}var tki=["entrypoint","session_id","request_id"],u=new Set(tki);function Kfs(n,s,i){let o=tki.filter((t)=>i[t]!==void 0);if(n!==400||o.length===0)return[];let e=cue(s);if(!aot.test(e))return[];let r=o.filter((t)=>JWn(e,t));if(r.length>0)return r;return Object.keys(i).some((t)=>!u.has(t)&&JWn(e,t))?[]:o}function Mir(n){return n.includes("entrypoint")||n.includes("session_id")}function fzd(n){let{entrypoint:s,session_id:i,request_id:o,...e}=n;return e}
export{_wo,eki,kYa,Gfs,zfs,tki,Kfs,Mir,fzd};
