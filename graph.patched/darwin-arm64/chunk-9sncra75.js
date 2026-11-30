// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{B}from"./chunk-bhankhfx.js";import{GTa}from"./chunk-d3eg5azc.js";import{jwe}from"./chunk-hdqga7ne.js";var t=/^chat:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;function rvi(){let e=GTa();if(!e)return"unset";if(!t.test(e))return"malformed";return jwe()?"ignored":"used"}function o(){return rvi()==="used"?GTa():void 0}function svi(){let e=o();return e===void 0?{key:B(),fromHost:!1}:{key:e,fromHost:!0}}function MYe(){return svi().key}
export{rvi,svi,MYe};
