// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{APt,WHe}from"./chunk-4fn98tcm.js";var YKd=["accept","reject","cancelled"],_gs=["applied","refused"],ygs=["rule","hook","auto_mode","dont_ask"];function XKd(e){let{decision:n,source:r,reasonType:o,reasonCode:i,ruleSource:s,notByDenyRule:t}=Object(e.permissionDecision);if(e.toolDenialFromHost)return;if(WHe(APt.find((u)=>u===e.toolDenialKind)))return"auto_mode";if(n!=="reject")return;if(o==="hook"||r==="hook")return"hook";if(e.toolDenialAfterRun)return;if(o==="mode"&&i==="mode:dontAsk")return"dont_ask";return(o==="rule"||o==="subcommandResults"&&typeof s==="string")&&!t?"rule":void 0}
export{YKd,_gs,ygs,XKd};
