// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{eDt,uPe}from"./chunk-z1x34f1t.js";var y3d=["accept","reject","cancelled"],rSs=["applied","refused"],sSs=["rule","hook","auto_mode","dont_ask"];function S3d(e){let{decision:n,source:r,reasonType:o,reasonCode:i,ruleSource:s,notByDenyRule:t}=Object(e.permissionDecision);if(e.toolDenialFromHost)return;if(uPe(eDt.find((u)=>u===e.toolDenialKind)))return"auto_mode";if(n!=="reject")return;if(o==="hook"||r==="hook")return"hook";if(e.toolDenialAfterRun)return;if(o==="mode"&&i==="mode:dontAsk")return"dont_ask";return(o==="rule"||o==="subcommandResults"&&typeof s==="string")&&!t?"rule":void 0}
export{y3d,rSs,sSs,S3d};
