// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{B}from"./chunk-kpsx6rkm.js";import{QEa}from"./chunk-3h03n3jx.js";import{xwe}from"./chunk-tyd17gxs.js";var t=/^chat:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;function rki(){let e=QEa();if(!e)return"unset";if(!t.test(e))return"malformed";return xwe()?"ignored":"used"}function o(){return rki()==="used"?QEa():void 0}function oki(){let e=o();return e===void 0?{key:B(),fromHost:!1}:{key:e,fromHost:!0}}function y9e(){return oki().key}
export{rki,oki,y9e};
