// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{p}from"./chunk-xw6rnqhx.js";import{c}from"./chunk-g34f0fj3.js";import{Ba}from"./chunk-nh47fcr1.js";function WGi(){let t=Ba().daemonStart?.rule;return t==="held"||t==="flag_unread"}function KLo(t){let r=Ba(),{daemonStart:e}=r;if(e===null||!WGi())return!1;if(r.firstSyncPromise===null)c("skills_sync_daemon_start",{trigger:p(t),cause:p(e.rule),wait_ms:Date.now()-e.bootedAt}),e.start();return r.firstSyncPromise!==null&&!r.firstRoundSettled}
export{WGi,KLo};
