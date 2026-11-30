// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{b2t,Yse}from"./chunk-4e8t2rb8.js";import{lue,dOe,f$e}from"./chunk-6rxnkj86.js";var c=["shift+up","shift+down","ctrl+="].map(lue);function Trn(s,o){let t=dOe(s,"Chat",o),e=t.at(-1)??null,r=b2t()??"",n=Yse()!==null||/^(tmux|screen|ssh-session)/.test(r);if(!n&&r!=="Apple_Terminal")return e;return t.findLast((i)=>!i.some((f)=>c.some((a)=>f$e(a,f))))??(n?e:null)}
export{Trn};
