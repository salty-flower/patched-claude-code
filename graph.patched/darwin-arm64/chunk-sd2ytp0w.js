// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{N}from"./chunk-fq96j556.js";import{IU,O3}from"./chunk-0tke9r7c.js";import{j}from"./chunk-q3r3pmdc.js";var l=new j(()=>({locks:null}));function e(){return l.of(N().host)}function SGe(){return e().locks}function dZa(o){e().locks=o}function Z9d(){let o=e();if(o.locks?.disableAllHooks===!0)o.locks={...o.locks,disableAllHooks:!1,allowManagedHooksOnly:!0,managedPluginIds:new Set}}var s=new Set(["applied","none","local"]);function cZa(o,t){if((o==="ineligible"?O3()==="unsupported_subscription":s.has(o))&&IU()===t)e().locks=null}
export{SGe,dZa,Z9d,cZa};
