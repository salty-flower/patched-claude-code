// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{p}from"./chunk-rmwzrnq2.js";import{c}from"./chunk-dwtesng1.js";import{Ua}from"./chunk-t5181d3f.js";function IWi(){let t=Ua().daemonStart?.rule;return t==="held"||t==="flag_unread"}function WMo(t){let r=Ua(),{daemonStart:e}=r;if(e===null||!IWi())return!1;if(r.firstSyncPromise===null)c("skills_sync_daemon_start",{trigger:p(t),cause:p(e.rule),wait_ms:Date.now()-e.bootedAt}),e.start();return r.firstSyncPromise!==null&&!r.firstRoundSettled}
export{IWi,WMo};
