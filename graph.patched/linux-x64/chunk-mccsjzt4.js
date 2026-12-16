// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{e2r,nOn}from"./chunk-0t57jsmd.js";var l=/^[CDG][A-Z0-9]{6,}$/;function upa(e){let n=e.replace(/^#/,"");return l.test(n)?`https://slack.com/app_redirect?channel=${n}`:null}var t=new Set(["slack_send_message","slack_post_message"]),fpa="mcp-slack-send";function LQl(e){return t.has(e)}function HQl(e){let n=e.channel_id??e.channel;if(typeof n!=="string")return null;let r=e2r(n);if(!r)return null;return{label:`#${r.replace(/^#/,"")}`,url:upa(n)}}function NQl(){return{uiTableKey:fpa,userFacingName(){return"Slacked"},renderToolUseMessage(e,n){return n.verbose?nOn(e,n):""}}}
export{upa,fpa,LQl,HQl,NQl};
