// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{KP,J7}from"./chunk-t0av7mp1.js";import{on}from"./chunk-kznr7yj4.js";import{i}from"./chunk-9yd6jbks.js";import{Cn,$Ss}from"./chunk-sb0wg4hp.js";import{Sa}from"./chunk-shxc5g64.js";function p(){i(Error("session.append: a compaction's rows are kept as made"))}function jZt(c,m,{owner:l,before:f,answerOrigin:u,signal:r,...s}={isHookable:!0}){let o;try{let t=KP(J7({...s,keep:()=>{},rows:()=>m}),c.filter((n)=>!($Ss in n)),{fills:!0,answerOrigin:u});if(!(t instanceof Promise))return;o=t.catch(p),o=r?on(o,r,Error).catch(()=>{}):o;let e=l??Sa()?.conversation?.(s.agentId),a=(n=e?.rows())=>n?.findLast(Cn)?.uuid,[g,y]=[e?.cuts(),a(f)],d=Promise.withResolvers();return e?.inOrder(()=>d.promise),{stands:o.then(()=>e?.cuts()===g&&a()===y),[Symbol.dispose]:d.resolve}}catch{return p(),o&&{stands:o.then(()=>!0),[Symbol.dispose]:()=>{}}}}
export{jZt};
