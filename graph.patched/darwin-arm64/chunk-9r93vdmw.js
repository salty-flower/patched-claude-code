// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{sfe,ife,tu,mv,QA,MN}from"./chunk-zcwbv349.js";function n(){let e=tu();if(e==="opus"&&sfe()&&!MN(mv()))return{alias:"opus[1m]",name:"Opus 1M",multiplier:5};else if(e==="sonnet"&&ife()&&!MN(QA()))return{alias:"sonnet[1m]",name:"Sonnet 1M",multiplier:5};return null}function act(e){let t=n();if(!t)return null;switch(e){case"warning":return`/model ${t.alias}`;case"tip":return`Tip: You have access to ${t.name} with ${t.multiplier}x more context`;default:return null}}
export{act};
