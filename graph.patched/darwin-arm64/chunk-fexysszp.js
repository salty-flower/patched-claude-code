// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Clr,Cin}from"./chunk-4krec93f.js";var l=/^[CDG][A-Z0-9]{6,}$/;function bki(e){let n=e.replace(/^#/,"");return l.test(n)?`https://slack.com/app_redirect?channel=${n}`:null}var t=new Set(["slack_send_message","slack_post_message"]),kki="mcp-slack-send";function fZa(e){return t.has(e)}function pZa(e){let n=e.channel_id??e.channel;if(typeof n!=="string")return null;let r=Clr(n);if(!r)return null;return{label:`#${r.replace(/^#/,"")}`,url:bki(n)}}function mZa(){return{uiTableKey:kki,userFacingName(){return"Slacked"},renderToolUseMessage(e,n){return n.verbose?Cin(e,n):""}}}
export{bki,kki,fZa,pZa,mZa};
