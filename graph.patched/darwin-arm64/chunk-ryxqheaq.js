// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{x}from"./chunk-rtrpjy8e.js";import{Sxe}from"./chunk-2s11jbcg.js";import{jt}from"./chunk-x8tx87sw.js";import{pn}from"./chunk-g1jqgkge.js";var oKa=(t)=>`${t.path} (${pn(t.bytes)})`;var Ddi=(t,r)=>[t].filter((e)=>e>0).map((e)=>`and ${e} more ${x(e,r)} not named here`);var xts=(t)=>(/^ */.exec(t)?.[0]??"")+jt(t,Sxe);var Ldi=(t)=>[t].filter((r)=>r>0).map((r)=>`${r} ${x(r,"entry stays","entries stay")} on this machine (secrets, links, ignored files)`);var Ndi=(t)=>[t??[]].flat().flatMap((r)=>[`Writes this manifest first, to ${r.path}:`,...r.text.trimEnd().split(`
`)]);var a=(t)=>`stays here: ${t.path} (${t.words})`;var Fdi=(t)=>[...t.files.map(oKa),...Ddi(t.unnamed?.files??0,"file"),...t.stays.map(a),...Ddi(t.unnamed?.stays??0,"entry")].map(xts);export{oKa,Ddi,xts,Ldi,Ndi,Fdi};
