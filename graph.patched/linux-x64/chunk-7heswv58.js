// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{x}from"./chunk-ep78artf.js";import{ixe}from"./chunk-zyx4zzyh.js";import{Wt}from"./chunk-q1mxp8sw.js";import{pn}from"./chunk-dd1t9gxb.js";var RKa=(t)=>`${t.path} (${pn(t.bytes)})`;var Uli=(t,r)=>[t].filter((e)=>e>0).map((e)=>`and ${e} more ${x(e,r)} not named here`);var Nes=(t)=>(/^ */.exec(t)?.[0]??"")+Wt(t,ixe);var Bli=(t)=>[t].filter((r)=>r>0).map((r)=>`${r} ${x(r,"entry stays","entries stay")} on this machine (secrets, links, ignored files)`);var jli=(t)=>[t??[]].flat().flatMap((r)=>[`Writes this manifest first, to ${r.path}:`,...r.text.trimEnd().split(`
`)]);var a=(t)=>`stays here: ${t.path} (${t.words})`;var Wli=(t)=>[...t.files.map(RKa),...Uli(t.unnamed?.files??0,"file"),...t.stays.map(a),...Uli(t.unnamed?.stays??0,"entry")].map(Nes);export{RKa,Uli,Nes,Bli,jli,Wli};
