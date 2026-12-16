// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{N}from"./chunk-jrabtc4a.js";import{xB,bq}from"./chunk-e87mrgwm.js";import{G}from"./chunk-8fptgj7w.js";var l=new G(()=>({locks:null}));function e(){return l.of(N().host)}function tze(){return e().locks}function G7a(o){e().locks=o}function c6d(){let o=e();if(o.locks?.disableAllHooks===!0)o.locks={...o.locks,disableAllHooks:!1,allowManagedHooksOnly:!0,managedPluginIds:new Set}}var s=new Set(["applied","none","local"]);function z7a(o,t){if((o==="ineligible"?bq()==="unsupported_subscription":s.has(o))&&xB()===t)e().locks=null}
export{tze,G7a,c6d,z7a};
