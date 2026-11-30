// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ft}from"./chunk-tzv1r99n.js";function Dbl(e){return ft().modToolServerConfigs.add(e),e}function UTo(e){return typeof e==="object"&&e!==null&&ft().modToolServerConfigs.has(e)}function Pfn(e,o){if(e!==void 0&&UTo(e)&&Reflect.get(o,"type")===Reflect.get(e,"type")&&Reflect.get(o,"url")===Reflect.get(e,"url"))ft().modToolServerConfigs.add(o);return o}
export{Dbl,UTo,Pfn};
