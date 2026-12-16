// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var e={isDiskless:()=>!1,isDisklessProcess:()=>!1,reportBuilt:()=>{}};function lgc(o){e=o}function UCe(){return e.isDiskless()}function ZLs(){return e.isDisklessProcess()}var r="NoConfigHomeError";function ZYt(o){try{return typeof o==="object"&&o!==null&&"name"in o&&o.name===r}catch{return!1}}
export{lgc,UCe,ZLs,ZYt};
