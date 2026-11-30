// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import"./chunk-rtrpjy8e.js";import"./chunk-e8dbbm3k.js";import{p}from"./chunk-9d17dr18.js";import{bs}from"./chunk-ek5mc0ec.js";import{vk}from"./chunk-sdzb6ced.js";var t="Claude wants to send this session\u2019s work to a Claude Project",r=bs({kind:"permission_continue_in_projects",payload:p(()=>vk((e)=>typeof e==="object"&&e!==null&&("requestId"in e)&&("toolName"in e)&&("permissionResult"in e))),result:p(()=>vk((e)=>typeof e==="object"&&e!==null&&("behavior"in e))),default:{behavior:"cancelled"}});export{t as CONTINUE_NOTIFICATION,r as projectContinuePermissionDialog};
