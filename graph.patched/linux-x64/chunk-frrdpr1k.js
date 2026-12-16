// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var e={work:null,text:null,stopsAfterReply:!1,sentBashTextStops:null},aja="In this session, once your reply ends and until the user writes again, you may not be told when a background command ends, and a few minutes later the command is likely stopped along with every other process left running here; run in the foreground, with a long enough `timeout`, any command that must finish and can finish within the foreground maximum, and otherwise tell the user it will likely be stopped a few minutes after your reply.";function c0d(t){e.work=t}function Zpi(){return e.work?.()??!1}function u0d(t){e.text=t,e.stopsAfterReply=!1}function Tb(){if(!e.stopsAfterReply&&e.text?.()===!0)e.stopsAfterReply=!0;return e.stopsAfterReply}function lja(t){if(t!==void 0)e.sentBashTextStops=(e.sentBashTextStops??!0)&&t.includes(aja)}function f0d(){return e.sentBashTextStops===!0}
export{aja,c0d,Zpi,u0d,Tb,lja,f0d};
