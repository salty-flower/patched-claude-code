// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{basename as n,join as o}from"path";var Gmn="bundles",V_s=27,K_s=3600000,ccr=o("claude.app","Contents","MacOS","claude"),t=String.raw`(\d[A-Za-z0-9._+-]*)@[0-9a-f]{12}\.[0-9a-f]{8}`,wAo=new RegExp(`^${t}$`),YPt=".unlinked-",r=new RegExp(String.raw`[\\/]versions[\\/]bundles[\\/]${t}[\\/]claude\.app[\\/]Contents[\\/]MacOS[\\/]claude$`);function Fue(e){return r.exec(e)?.[1]}function EKt(e){return Fue(e)??n(e)}function zmn(e){return Number(e.uid)===process.getuid?.()&&(Number(e.mode)&18)===0}
export{Gmn,V_s,K_s,ccr,wAo,YPt,Fue,EKt,zmn};
