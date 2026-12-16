// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{FZa,pEe,yD}from"./chunk-v1kyay09.js";function qGo(){let e=yD();if(e.error)return FZa()?"gateway":"no_creds";let r=e.headers["x-api-key"];return r&&pEe(r)===null?"gateway":null}
export{qGo};
