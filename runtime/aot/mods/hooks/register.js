import { register as accountEmail } from "./account-email-context.js"
import { register as askUserQuestionUnlimited } from "./ask-user-question-unlimited.js"
import { register as channelAccess } from "./channel-access.js"
import { register as fileRead } from "./file-read-path-context.js"
import { register as laterCommand } from "./later-command.js"
import { register as localPromptAblation } from "./local-prompt-ablation.js"
import { register as modelEffortCapabilities } from "./model-effort-capabilities.js"
import { register as perModelContextWindow } from "./per-model-context-window.js"
import { register as perModelEndpoint } from "./per-model-endpoint.js"
import { register as resume1mDefaults } from "./resume-1m-model-defaults.js"
import { register as signatureBlock } from "./signature-block-custom-endpoint.js"
import { register as prompt } from "./system-prompt-section-overrides.js"
import { register as webSearchModel } from "./web-search-model.js"

export function register(on, options) {
  accountEmail(on, options)
  askUserQuestionUnlimited(on)
  channelAccess(on)
  fileRead(on)
  laterCommand(on)
  localPromptAblation(on)
  modelEffortCapabilities(on)
  perModelContextWindow(on)
  perModelEndpoint(on)
  prompt(on, options)
  resume1mDefaults(on)
  signatureBlock(on, options)
  webSearchModel(on)
}
