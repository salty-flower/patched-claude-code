// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{qzt,lie}from"./chunk-med2v1nd.js";import{Eue,bPe,T$e}from"./chunk-s9nrmt4z.js";var c=["shift+up","shift+down","ctrl+="].map(Eue);function Gon(s,o){let t=bPe(s,"Chat",o),e=t.at(-1)??null,r=qzt()??"",n=lie()!==null||/^(tmux|screen|ssh-session)/.test(r);if(!n&&r!=="Apple_Terminal")return e;return t.findLast((i)=>!i.some((f)=>c.some((a)=>T$e(a,f))))??(n?e:null)}
export{Gon};
