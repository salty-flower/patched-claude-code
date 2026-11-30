// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{d}from"./chunk-kn4g4q73.js";import{t}from"./chunk-7f9wwz2z.js";import{C}from"./chunk-qg37gakr.js";import{Tve,Z2}from"./chunk-7v0685sc.js";var e={disabled:"The Windows Secondary Logon service (seclogon) is disabled; an administrator must set its startup type to Manual (`sc.exe config seclogon start= demand`). The sandbox cannot start without it.",missing:"The Windows Secondary Logon service (seclogon) is not present on this machine; the sandbox cannot start without it."};function kur(n){return n?.seclogon==="disabled"||n?.seclogon==="missing"?e[n.seclogon]:void 0}async function Eur(){if(C()!=="windows")return;let n=await Tve({srtWin:Z2()}).catch((o)=>{t(`[sandbox] could not read the sandbox status: ${d(o)}`,{level:"error"});return});return kur(n?.user)}
export{kur,Eur};
