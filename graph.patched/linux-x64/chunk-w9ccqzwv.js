// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{pr}from"./chunk-jrabtc4a.js";import{r}from"./chunk-yqe5b9pc.js";import{Wh}from"./chunk-m89hvyt4.js";import{basename as n}from"path";var i=["MCP","symlink","grep","regex","localhost","codebase","TypeScript","JSON","OAuth","webhook","gRPC","dotfiles","subagent","worktree"],s=["VS Code","IDE","webview","IntelliSense"];function c(e){return e.replace(/([a-z])([A-Z])/g,"$1 $2").split(/[-_./\s]+/).map((t)=>t.trim()).filter((t)=>t.length>2&&t.length<=20)}var a=50;async function SRr(){let e=new Set([...r.CLAUDE_CODE_ENTRYPOINT==="claude-vscode"?s:[],...i]);try{let t=pr();if(t){let o=n(t);if(o.length>2&&o.length<=50)e.add(o)}}catch{}try{let t=await Wh();if(t)for(let o of c(t))e.add(o)}catch{}return[...e].slice(0,a)}
export{SRr};
