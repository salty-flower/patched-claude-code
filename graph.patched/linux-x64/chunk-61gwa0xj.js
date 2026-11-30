// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{c,m,l}from"./chunk-za45hsjw.js";import{Ula,Mda}from"./chunk-6bm6jz2w.js";import{ee,AC}from"./chunk-ep78artf.js";import{i}from"./chunk-tf0snzjn.js";import{mVi,hVi}from"./chunk-z9wdpp31.js";import{hostname as a}from"os";var s=16;async function $Ye(e,r){if(!mVi())return e;let n=null;try{n=await Ula(r)}catch{i(Error("[bridge] Could not read or create the machine id for the machine-id session tag; going on without it"))}if(n===null)return l("bridge_session_machine_tags","no_machine_id"),e;c("bridge_session_machine_tags");let t=e??[];return t.length>=s||t.some((o)=>o.startsWith(Mda))?e:[...t,Mda+n]}var d=128;function $$a(){if(!hVi())return;try{let e=ee(AC(a()),d).trim();return c("bridge_session_machine_name"),{machine_name:e||null}}catch{return i(Error("[bridge] Could not read the host name to report it")),m("bridge_session_machine_name","build_failed"),{machine_name:null}}}
export{$Ye,$$a};
