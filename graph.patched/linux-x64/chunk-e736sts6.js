// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
class a{port=null}var e=new a;function Spc(o){let t=e.port;return e.port=o,t}function Ny(){return e.port}function zbt(o,t){return o.value===!t&&o.source==="payload"&&o.defaultHost?!t:t}function xr(o,t){let r=Ny();if(!r)return t;try{return zbt(r.protectionRead(o,t),t)}catch{return t}}
export{Spc,Ny,zbt,xr};
