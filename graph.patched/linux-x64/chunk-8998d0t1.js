// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ot}from"./chunk-73xzgksk.js";function kyd(e){return ot().modToolServerConfigs.add(e),e}function Usn(e){return typeof e==="object"&&e!==null&&ot().modToolServerConfigs.has(e)}function X0n(e,o){if(e!==void 0&&Usn(e)&&Reflect.get(o,"type")===Reflect.get(e,"type")&&Reflect.get(o,"url")===Reflect.get(e,"url"))ot().modToolServerConfigs.add(o);return o}
export{kyd,Usn,X0n};
