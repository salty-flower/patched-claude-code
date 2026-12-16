// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{KI,lin}from"./chunk-w5kadyk9.js";function GTr(s,{toDesktop:e}={toDesktop:!1}){return`Every session you can continue here is archived. ${e||KI()&&lin()?`Run \`claude ${e?"--desktop ":""}--resume ${s}\` to open the most recent one.`:"Run `claude --resume` and press Ctrl+S to show them."}`}
export{GTr};
