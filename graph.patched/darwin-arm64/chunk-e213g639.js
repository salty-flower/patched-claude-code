// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Vs}from"./chunk-j2zdxb82.js";import{nx}from"./chunk-tb6hnsag.js";function uwe(s){Vs({type:"system",subtype:"task_progress",task_id:s.taskId,run_id:nx(s.taskId),tool_use_id:s.toolUseId,description:s.description,subagent_type:s.subagentType,usage:{total_tokens:s.totalTokens,tool_uses:s.toolUses,duration_ms:Date.now()-s.startTime},last_tool_name:s.lastToolName,summary:s.summary,mcp_task_progress:s.mcpTaskProgress,workflow_progress:s.workflowProgress,workflow_agent_tool_calls:s.workflowAgentToolCalls,usage_limit_wait:s.usageLimitWait,resent:s.resent})}
export{uwe};
