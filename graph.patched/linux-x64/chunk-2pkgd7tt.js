// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{GM,G9}from"./chunk-9n7d9d87.js";import{on}from"./chunk-085g9rp2.js";import{i}from"./chunk-j9mjsar2.js";import{Tn,O_s}from"./chunk-vp18zr8r.js";import{ya}from"./chunk-w5s2mnhf.js";function p(){i(Error("session.append: a compaction's rows are kept as made"))}function hZt(c,m,{owner:l,before:f,answerOrigin:u,signal:r,...s}={isHookable:!0}){let o;try{let t=GM(G9({...s,keep:()=>{},rows:()=>m}),c.filter((n)=>!(O_s in n)),{fills:!0,answerOrigin:u});if(!(t instanceof Promise))return;o=t.catch(p),o=r?on(o,r,Error).catch(()=>{}):o;let e=l??ya()?.conversation?.(s.agentId),a=(n=e?.rows())=>n?.findLast(Tn)?.uuid,[g,y]=[e?.cuts(),a(f)],d=Promise.withResolvers();return e?.inOrder(()=>d.promise),{stands:o.then(()=>e?.cuts()===g&&a()===y),[Symbol.dispose]:d.resolve}}catch{return p(),o&&{stands:o.then(()=>!0),[Symbol.dispose]:()=>{}}}}
export{hZt};
