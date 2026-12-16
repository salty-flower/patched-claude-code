// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ie}from"./chunk-9wjmp5tb.js";import{WO}from"./chunk-0kazk08f.js";import{Ywr}from"./chunk-h9ph5vmq.js";import{jz,n5r}from"./chunk-872997pb.js";import{gfe}from"./chunk-9kekh9m1.js";import{soe}from"./chunk-zcwbv349.js";import{ir,Gae}from"./chunk-dewrx3y1.js";import{Cn,bZ,go}from"./chunk-sb0wg4hp.js";import{Qin,mi}from"./chunk-zx8fmk8z.js";function U2r(t){let r=M(t);if(r===null)return null;let o=ir(t.totalTokens-t.rawMaxTokens),a=ir(t.rawMaxTokens);if(r==="hard_limit"){let c=Ie(process.env.DISABLE_COMPACT)?"/clear":"/compact or /clear";return`Context exceeds the ${a}-token limit by ${o} tokens \u2014 run ${c} to continue.`}let m=Ie(process.env.DISABLE_COMPACT)?"/clear":"/compact";return`Context is ${o} tokens past the ${a}-token compaction window \u2014 run ${m} to reduce usage.`}function M(t){if(t.totalTokens<=t.rawMaxTokens)return null;return t.autocompactSource==="auto"?"hard_limit":"compaction_window"}var B=10;function B2r(t,{isBounded:r=!1,isTotalEstimated:o=!1}={}){let{categories:a,totalTokens:m,rawMaxTokens:c,percentage:p,model:u,memoryFiles:k,mcpTools:f,agents:x,skills:d,messageBreakdown:v,systemTools:w,systemPromptSections:T}=t,e=`## Context Usage

`;if(e+=`**Model:** ${soe(u)}  
`,e+=`**Tokens:** ${ir(m)} / ${ir(c)} (${p}%)
`,t.loadRaise)e+=`
**Auto-compact window:** raised from ${ir(t.loadRaise.fromWindow)} to ${ir(t.loadRaise.toWindow)} tokens in this conversation, to fit what loads with every request
`;let y=U2r(t);if(y)e+=`${t.loadRaise?`
`:""}**Over limit:** ${y}
`;if(e+=`
`,o)e+=`This token count is an estimate.

`;let g=a.filter((s)=>s.tokens>0&&s.kind!=="free"&&s.kind!=="buffer");if(g.length>0){e+=`### Estimated usage by category

`,e+=`| Category | Tokens | Percentage |
`,e+=`|----------|--------|------------|
`;for(let n of g){let i=(n.tokens/c*100).toFixed(1);e+=`| ${n.name} | ${ir(n.tokens)} | ${i}% |
`}let s=a.find((n)=>n.kind==="free");if(s&&s.tokens>0){let n=(s.tokens/c*100).toFixed(1);e+=`| ${s.name} | ${ir(s.tokens)} | ${n}% |
`}let l=a.find((n)=>n.kind==="buffer");if(l&&l.tokens>0){let n=(l.tokens/c*100).toFixed(1);e+=`| ${l.name} | ${ir(l.tokens)} | ${n}% |
`}e+=`
`}let h=r&&a.some((s)=>s.id==="mcp_tools_deferred"),C=h?f.filter((s)=>s.isLoaded!==!1):f;if(C.length>0){let{kept:s,moreRow:l}=S(C,r);e+=`### MCP Tools

`,e+=`| Tool | Server | Tokens |
`,e+=`|------|--------|--------|
`;for(let n of s)e+=`| ${n.name} | ${n.serverName} | ${ir(n.tokens)} |
`;e+=l,e+=`
`}if(h){let s=P(f);if(s.length>0){let{kept:l,moreRow:n}=S(s,r);e+=`### Other MCP tools, by server

`,e+=`| Server | Tools | Tokens if all were loaded |
`,e+=`|--------|-------|---------------------------|
`;for(let i of l)e+=`| ${i.serverName} | ${i.count} | ${ir(i.tokens)} |
`;e+=n,e+=`
`}}if(w&&w.length>0,T&&T.length>0,x.length>0){let{kept:s,moreRow:l}=S(x,r);e+=`### Custom Agents

`,e+=`| Agent Type | Source | Tokens |
`,e+=`|------------|--------|--------|
`;for(let n of s){let i;switch(n.source){case"projectSettings":i="Project";break;case"userSettings":i="User";break;case"localSettings":i="Local";break;case"flagSettings":i="Flag";break;case"policySettings":i="Policy";break;case"plugin":i="Plugin";break;case"built-in":i="Built-in";break;default:i=String(n.source)}e+=`| ${n.agentType} | ${i} | ${ir(n.tokens)} |
`}e+=l,e+=`
`}if(k.length>0){let{kept:s,moreRow:l}=S(k,r);e+=`### Memory Files

`,e+=`| Type | Path | Tokens |
`,e+=`|------|------|--------|
`;for(let n of s)e+=`| ${n.type} | ${n.path} | ${ir(n.tokens)} |
`;e+=l,e+=`
`}if(d&&d.tokens>0&&d.skillFrontmatter.length>0){let{kept:s,moreRow:l}=S(d.skillFrontmatter,r,Gae);e+=`### Skills

`,e+=`| Skill | Source | Tokens |
`,e+=`|-------|--------|--------|
`;for(let n of s){let i=Ywr(n.source)+(n.pluginName&&n.source!=="syncedSkills"?` (${n.pluginName})`:"");e+=`| ${n.name} | ${i} | ${Gae(n.tokens)} |
`}e+=l,e+=`
`}return e}function S(t,r,o=ir){if(!r||t.length<=B)return{kept:t,moreRow:""};let a=t.toSorted((p,u)=>u.tokens-p.tokens),m=a.slice(B),c=m.reduce((p,u)=>p+u.tokens,0);return{kept:a.slice(0,B),moreRow:`| and ${m.length} more |  | ${o(c)} |
`}}function P(t){let r=new Map;for(let o of t)if(o.isLoaded===!1){let a=r.get(o.serverName);r.set(o.serverName,{count:(a?.count??0)+1,tokens:(a?.tokens??0)+o.tokens})}return Array.from(r,([o,a])=>({serverName:o,...a}))}async function pQe(t){let{session:r,messages:o,getAppState:a,options:{mainLoopModel:m,agentDefinitions:c,customSystemPrompt:p,appendSystemPrompt:u,systemPromptSnapshot:k,excludeDynamicSections:f,mcpClients:x},detail:d,terminalWidth:v,localPaths:w}=t,T=go(o),e=a(),y=await n5r(T,m,async()=>e.toolPermissionContext,WO(t),c,{session:r,toolUseContext:{options:{customSystemPrompt:p,appendSystemPrompt:u,systemPromptSnapshot:k,mcpClients:x},getMcp:t.getMcp,storageV5:t.storageV5,credentials:t.credentials,agentId:t.agentId,stickyBetas:t.stickyBetas},originalMessages:T,configuredWindow:e.autoCompactWindow,excludeDynamicSections:f,detail:d,terminalWidth:v,localPaths:w}),g=T[0],h=g!==void 0&&bZ(g),C=g!==void 0&&Cn(g)&&!h&&g.remoteSourced!==!0?{...y,lastCompactedAt:g.timestamp}:y;return Qin(r)?{...C,deferredBuiltinTools:void 0,systemTools:void 0,systemPromptSections:void 0}:C}async function GIc(t,r){let o=await pQe(r),m=mi(r.session)?{...o,memoryFiles:[]}:o,c=Qin(r.session),p=jz(go(r.messages)),u=m.categories.filter((k)=>k.kind==="used"&&k.id!=="messages").reduce((k,f)=>k+f.tokens,0);return{type:"text",value:B2r(c?{...m,messageBreakdown:void 0}:m,{isTotalEstimated:c&&(m.apiUsage===null||p?.handedOff===!0||u>gfe(m.apiUsage))}),contextUsage:eSc(m)}}function eSc(t){let r=M(t);return{model:t.model,total_tokens:t.totalTokens,raw_max_tokens:t.rawMaxTokens,percentage:t.percentage,...r!==null&&{over_limit:{tokens_over:t.totalTokens-t.rawMaxTokens,kind:r}},categories:t.categories.map((o)=>({name:o.name,tokens:o.tokens,kind:o.kind})),mcp_tools:t.mcpTools.map((o)=>({name:o.name,server_name:o.serverName,tokens:o.tokens})),memory_files:t.memoryFiles.map((o)=>({path:o.path,type:o.type,tokens:o.tokens})),agents:t.agents.map((o)=>({agent_type:o.agentType,source:o.source,tokens:o.tokens})),...t.skills&&t.skills.skillFrontmatter.length>0&&{skills:t.skills.skillFrontmatter.map((o)=>({name:o.name,source:o.source,...o.pluginName!==void 0&&{plugin_name:o.pluginName},tokens:o.tokens}))}}}
export{U2r,B2r,pQe,GIc,eSc};
