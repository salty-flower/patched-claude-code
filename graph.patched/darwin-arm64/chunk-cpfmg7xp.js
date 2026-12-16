// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import"./chunk-9vf5ftvd.js";import"./chunk-h90d56dx.js";import"./chunk-sdc2yvh4.js";import{f}from"./chunk-m9cwgt3r.js";import{zs}from"./chunk-c0s9zzba.js";import{IC}from"./chunk-3sg0xnyh.js";var t="Claude wants to send this session\u2019s work to a Claude Project",r=zs({kind:"permission_continue_in_projects",payload:f(()=>IC((e)=>typeof e==="object"&&e!==null&&("requestId"in e)&&("toolName"in e)&&("permissionResult"in e))),result:f(()=>IC((e)=>typeof e==="object"&&e!==null&&("behavior"in e))),default:{behavior:"cancelled"}});export{t as CONTINUE_NOTIFICATION,r as projectContinuePermissionDialog};
