// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Y6r,NOn}from"./chunk-9ebex9qc.js";var l=/^[CDG][A-Z0-9]{6,}$/;function hha(e){let n=e.replace(/^#/,"");return l.test(n)?`https://slack.com/app_redirect?channel=${n}`:null}var t=new Set(["slack_send_message","slack_post_message"]),gha="mcp-slack-send";function mtd(e){return t.has(e)}function htd(e){let n=e.channel_id??e.channel;if(typeof n!=="string")return null;let r=Y6r(n);if(!r)return null;return{label:`#${r.replace(/^#/,"")}`,url:hha(n)}}function gtd(){return{uiTableKey:gha,userFacingName(){return"Slacked"},renderToolUseMessage(e,n){return n.verbose?NOn(e,n):""}}}
export{hha,gha,mtd,htd,gtd};
