// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{xe}from"./chunk-e54b0xqx.js";import{NO}from"./chunk-yd3z1ysb.js";import{HSr}from"./chunk-1pdsdjmk.js";import{HK,w6r}from"./chunk-e7v5b1rc.js";import{sfe}from"./chunk-mwmz1mec.js";import{Jne}from"./chunk-v1kyay09.js";import{ir,Dae}from"./chunk-w3qzh7b4.js";import{Tn,uZ,ho}from"./chunk-vp18zr8r.js";import{min,pi}from"./chunk-7ervkfmx.js";function $jr(t){let r=M(t);if(r===null)return null;let o=ir(t.totalTokens-t.rawMaxTokens),a=ir(t.rawMaxTokens);if(r==="hard_limit"){let c=xe(process.env.DISABLE_COMPACT)?"/clear":"/compact or /clear";return`Context exceeds the ${a}-token limit by ${o} tokens \u2014 run ${c} to continue.`}let m=xe(process.env.DISABLE_COMPACT)?"/clear":"/compact";return`Context is ${o} tokens past the ${a}-token compaction window \u2014 run ${m} to reduce usage.`}function M(t){if(t.totalTokens<=t.rawMaxTokens)return null;return t.autocompactSource==="auto"?"hard_limit":"compaction_window"}var B=10;function Ujr(t,{isBounded:r=!1,isTotalEstimated:o=!1}={}){let{categories:a,totalTokens:m,rawMaxTokens:c,percentage:p,model:u,memoryFiles:k,mcpTools:f,agents:x,skills:d,messageBreakdown:v,systemTools:w,systemPromptSections:T}=t,e=`## Context Usage

`;if(e+=`**Model:** ${Jne(u)}  
`,e+=`**Tokens:** ${ir(m)} / ${ir(c)} (${p}%)
`,t.loadRaise)e+=`
**Auto-compact window:** raised from ${ir(t.loadRaise.fromWindow)} to ${ir(t.loadRaise.toWindow)} tokens in this conversation, to fit what loads with every request
`;let y=$jr(t);if(y)e+=`${t.loadRaise?`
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
`}if(d&&d.tokens>0&&d.skillFrontmatter.length>0){let{kept:s,moreRow:l}=S(d.skillFrontmatter,r,Dae);e+=`### Skills

`,e+=`| Skill | Source | Tokens |
`,e+=`|-------|--------|--------|
`;for(let n of s){let i=HSr(n.source)+(n.pluginName&&n.source!=="syncedSkills"?` (${n.pluginName})`:"");e+=`| ${n.name} | ${i} | ${Dae(n.tokens)} |
`}e+=l,e+=`
`}return e}function S(t,r,o=ir){if(!r||t.length<=B)return{kept:t,moreRow:""};let a=t.toSorted((p,u)=>u.tokens-p.tokens),m=a.slice(B),c=m.reduce((p,u)=>p+u.tokens,0);return{kept:a.slice(0,B),moreRow:`| and ${m.length} more |  | ${o(c)} |
`}}function P(t){let r=new Map;for(let o of t)if(o.isLoaded===!1){let a=r.get(o.serverName);r.set(o.serverName,{count:(a?.count??0)+1,tokens:(a?.tokens??0)+o.tokens})}return Array.from(r,([o,a])=>({serverName:o,...a}))}async function JJe(t){let{session:r,messages:o,getAppState:a,options:{mainLoopModel:m,agentDefinitions:c,customSystemPrompt:p,appendSystemPrompt:u,systemPromptSnapshot:k,excludeDynamicSections:f,mcpClients:x},detail:d,terminalWidth:v,localPaths:w}=t,T=ho(o),e=a(),y=await w6r(T,m,async()=>e.toolPermissionContext,NO(t),c,{session:r,toolUseContext:{options:{customSystemPrompt:p,appendSystemPrompt:u,systemPromptSnapshot:k,mcpClients:x},getMcp:t.getMcp,storageV5:t.storageV5,credentials:t.credentials,agentId:t.agentId,stickyBetas:t.stickyBetas},originalMessages:T,configuredWindow:e.autoCompactWindow,excludeDynamicSections:f,detail:d,terminalWidth:v,localPaths:w}),g=T[0],h=g!==void 0&&uZ(g),C=g!==void 0&&Tn(g)&&!h&&g.remoteSourced!==!0?{...y,lastCompactedAt:g.timestamp}:y;return min(r)?{...C,deferredBuiltinTools:void 0,systemTools:void 0,systemPromptSections:void 0}:C}async function Kxc(t,r){let o=await JJe(r),m=pi(r.session)?{...o,memoryFiles:[]}:o,c=min(r.session),p=HK(ho(r.messages)),u=m.categories.filter((k)=>k.kind==="used"&&k.id!=="messages").reduce((k,f)=>k+f.tokens,0);return{type:"text",value:Ujr(c?{...m,messageBreakdown:void 0}:m,{isTotalEstimated:c&&(m.apiUsage===null||p?.handedOff===!0||u>sfe(m.apiUsage))}),contextUsage:Zhc(m)}}function Zhc(t){let r=M(t);return{model:t.model,total_tokens:t.totalTokens,raw_max_tokens:t.rawMaxTokens,percentage:t.percentage,...r!==null&&{over_limit:{tokens_over:t.totalTokens-t.rawMaxTokens,kind:r}},categories:t.categories.map((o)=>({name:o.name,tokens:o.tokens,kind:o.kind})),mcp_tools:t.mcpTools.map((o)=>({name:o.name,server_name:o.serverName,tokens:o.tokens})),memory_files:t.memoryFiles.map((o)=>({path:o.path,type:o.type,tokens:o.tokens})),agents:t.agents.map((o)=>({agent_type:o.agentType,source:o.source,tokens:o.tokens})),...t.skills&&t.skills.skillFrontmatter.length>0&&{skills:t.skills.skillFrontmatter.map((o)=>({name:o.name,source:o.source,...o.pluginName!==void 0&&{plugin_name:o.pluginName},tokens:o.tokens}))}}}
export{$jr,Ujr,JJe,Kxc,Zhc};
