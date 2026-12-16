// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
class a{port=null}var e=new a;function pgc(o){let t=e.port;return e.port=o,t}function Uy(){return e.port}function ukt(o,t){return o.value===!t&&o.source==="payload"&&o.defaultHost?!t:t}function Tr(o,t){let r=Uy();if(!r)return t;try{return ukt(r.protectionRead(o,t),t)}catch{return t}}
export{pgc,Uy,ukt,Tr};
