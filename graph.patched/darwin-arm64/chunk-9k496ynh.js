// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{IXe}from"./chunk-1szmrbw7.js";import{Kr}from"./chunk-bkhq5d6w.js";import{mIe}from"./chunk-n1tv067c.js";function dfo({lineage:s,agentId:e},r){return s&&Object.values(r.all()).find((t)=>[t.id,mIe(t)].some((i)=>s.has(i))&&(!Kr(t.status)||t.id!==e&&IXe(t)))}
export{dfo};
