// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ye,ye}from"./chunk-v1kyay09.js";import{Ix}from"./chunk-r2xzmvfm.js";function c9(o){return ye().seenNotifications?.[o]??0}function LJ(o,e,i){Ye((n)=>{let t=n.seenNotifications?.[o]??0,s=i===void 0?t+1:Math.max(t,i);return s===t?n:{...n,seenNotifications:{...n.seenNotifications,[o]:s}}},e)}function yvt(o){let e=Ix().countedNoticeImpressions;if(e.has(o))return!1;return e.add(o),!0}function jdt(o){return Ix().countedNoticeImpressions.has(o)}
export{c9,LJ,yvt,jdt};
