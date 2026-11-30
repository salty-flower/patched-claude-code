// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Qo}from"./chunk-kpsx6rkm.js";import{Ai}from"./chunk-z28tqp6m.js";import{Jka,U6s}from"./chunk-rv54t7j6.js";import{i}from"./chunk-tf0snzjn.js";import{t8l}from"./chunk-xv20h9sv.js";import{R}from"./chunk-5kq44zrd.js";async function DHs(r){let m=R([Qo(),Ai()]).filter((t)=>t!==null);for(let t of m)try{let o=await Jka(r,t);if(o!==void 0){let e=await t8l(t,o.gitRoot,r);if(typeof e==="string")U6s(e,o.gitRoot,o.canonicalRoot)}}catch(o){i(o)}}
export{DHs};
