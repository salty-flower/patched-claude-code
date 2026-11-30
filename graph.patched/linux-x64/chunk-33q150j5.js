// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Fo}from"./chunk-kpsx6rkm.js";import{s}from"./chunk-xc5r471z.js";import{Qm}from"./chunk-rv54t7j6.js";import{basename as r}from"path";var n=["MCP","symlink","grep","regex","localhost","codebase","TypeScript","JSON","OAuth","webhook","gRPC","dotfiles","subagent","worktree"],i=["VS Code","IDE","webview","IntelliSense"];function c(e){return e.replace(/([a-z])([A-Z])/g,"$1 $2").split(/[-_./\s]+/).map((t)=>t.trim()).filter((t)=>t.length>2&&t.length<=20)}var a=50;async function X5r(){let e=new Set([...s.CLAUDE_CODE_ENTRYPOINT==="claude-vscode"?i:[],...n]);try{let t=Fo();if(t){let o=r(t);if(o.length>2&&o.length<=50)e.add(o)}}catch{}try{let t=await Qm();if(t)for(let o of c(t))e.add(o)}catch{}return[...e].slice(0,a)}
export{X5r};
