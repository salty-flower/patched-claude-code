// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ft}from"./chunk-v334rs6j.js";function ISl(e){return ft().modToolServerConfigs.add(e),e}function qvr(e){return typeof e==="object"&&e!==null&&ft().modToolServerConfigs.has(e)}function ifn(e,o){if(e!==void 0&&qvr(e)&&Reflect.get(o,"type")===Reflect.get(e,"type")&&Reflect.get(o,"url")===Reflect.get(e,"url"))ft().modToolServerConfigs.add(o);return o}
export{ISl,qvr,ifn};
