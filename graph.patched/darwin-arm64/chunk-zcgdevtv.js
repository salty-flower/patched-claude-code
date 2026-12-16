// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ye,ye}from"./chunk-zcwbv349.js";import{DH}from"./chunk-7gdptfp2.js";function _7(o){return ye().seenNotifications?.[o]??0}function WJ(o,e,i){Ye((n)=>{let t=n.seenNotifications?.[o]??0,s=i===void 0?t+1:Math.max(t,i);return s===t?n:{...n,seenNotifications:{...n.seenNotifications,[o]:s}}},e)}function FEt(o){let e=DH().countedNoticeImpressions;if(e.has(o))return!1;return e.add(o),!0}function rct(o){return DH().countedNoticeImpressions.has(o)}
export{_7,WJ,FEt,rct};
