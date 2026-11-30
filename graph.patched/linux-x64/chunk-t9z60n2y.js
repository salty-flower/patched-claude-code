// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{N}from"./chunk-kpsx6rkm.js";import{Wr,ITn,Sha}from"./chunk-v3w532z1.js";import{Ps}from"./chunk-rkap53dk.js";import{ad}from"./chunk-6bm6jz2w.js";import{j}from"./chunk-0e40zycy.js";var r=new j(()=>ad());function c4e(){let e=ITn({whenUnreadable:!1}),o=r.of(N().host),t=o.get();if(t===null)o.set(e?Sha().stamp:null);else{let{stamp:s,hasAnswered:a}=Sha();o.set(a&&s===t?null:t)}return o.get()!==null||e||Wr("hipaa")}var pwn="cc-plugin-hipaa-default";var gBe=pwn+"@"+Ps;export{c4e,pwn,gBe};
