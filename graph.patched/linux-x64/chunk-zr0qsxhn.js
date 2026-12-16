// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Kn}from"./chunk-73xzgksk.js";import{Mt,nt}from"./chunk-ztr9xbkh.js";import{Lo,io}from"./chunk-v1kyay09.js";import{_nt}from"./chunk-8ndw60d8.js";import{fa}from"./chunk-78esz8ym.js";import{wt}from"./chunk-veaqfq9b.js";import{ke}from"./chunk-rv2k942z.js";import{Ae}from"./chunk-dp8yg2m6.js";var TW=Kn,Hbe=new Set([ke,wt,Ae,Mt,nt,Lo,io]),KId="device_bash",lPt=new Set(["sync_files","mcp_task","fetch_chat_files"]);function VId(o){return o.filter((e)=>e.mcpInfo?.serverName!==TW||!SUa(e.mcpInfo.toolName))}function SUa(o){return Hbe.has(_nt(o)??o)||o===fa}function qId(o){return o.filter((e)=>e.mcpInfo?.serverName!==TW||!lPt.has(e.mcpInfo.toolName))}
export{TW,Hbe,KId,lPt,VId,SUa,qId};
