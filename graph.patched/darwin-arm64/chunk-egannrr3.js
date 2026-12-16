// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{W}from"./chunk-fq96j556.js";import{SAl}from"./chunk-p6c67wxy.js";import{upe}from"./chunk-hy32pez9.js";var t=/^chat:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;function Oga(){let e=SAl();if(!e)return"unset";if(!t.test(e))return"malformed";return upe()?"ignored":"used"}function o(){return Oga()==="used"?SAl():void 0}function Iga(){let e=o();return e===void 0?{key:W(),fromHost:!1}:{key:e,fromHost:!0}}function put(){return Iga().key}
export{Oga,Iga,put};
