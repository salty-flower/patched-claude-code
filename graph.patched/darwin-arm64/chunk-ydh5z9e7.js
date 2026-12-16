// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{pt}from"./chunk-9yd6jbks.js";import{Ae}from"./chunk-n9rrw51h.js";import{y0}from"./chunk-n8qepb3w.js";import{On}from"./chunk-3nvd5yhw.js";import{usd}from"./chunk-k42rvg2g.js";import{TYd}from"./chunk-ycv0bcaz.js";function Cut(e){return PQe(e)===void 0}function PQe({forFolderLink:e=!1}={}){if(pt()||Ae()!=="firstParty")return"egress";return On("allow_remote_sessions")&&(!y0()||TYd()||e&&usd()==="on")?void 0:"policy_org"}
export{Cut,PQe};
