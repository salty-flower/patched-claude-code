// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{j}from"./chunk-jrabtc4a.js";import{ebl}from"./chunk-rj7j1d01.js";import{ope}from"./chunk-w3wc579h.js";var t=/^chat:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;function Vma(){let e=ebl();if(!e)return"unset";if(!t.test(e))return"malformed";return ope()?"ignored":"used"}function o(){return Vma()==="used"?ebl():void 0}function qma(){let e=o();return e===void 0?{key:j(),fromHost:!1}:{key:e,fromHost:!0}}function Xct(){return qma().key}
export{Vma,qma,Xct};
