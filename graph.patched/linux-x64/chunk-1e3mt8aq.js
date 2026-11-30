// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{wao,ein}from"./chunk-mpq07yqr.js";var l=/^[CDG][A-Z0-9]{6,}$/;function Cwi(e){let n=e.replace(/^#/,"");return l.test(n)?`https://slack.com/app_redirect?channel=${n}`:null}var t=new Set(["slack_send_message","slack_post_message"]),Rwi="mcp-slack-send";function eJa(e){return t.has(e)}function tJa(e){let n=e.channel_id??e.channel;if(typeof n!=="string")return null;let r=wao(n);if(!r)return null;return{label:`#${r.replace(/^#/,"")}`,url:Cwi(n)}}function nJa(){return{uiTableKey:Rwi,userFacingName(){return"Slacked"},renderToolUseMessage(e,n){return n.verbose?ein(e,n):""}}}
export{Cwi,Rwi,eJa,tJa,nJa};
