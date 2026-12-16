import { register as fileRead } from "./file-read-path-context.js"
import { register as laterCommand } from "./later-command.js"
import { register as prompt } from "./system-prompt-section-overrides.js"

export function register(on, options) {
  fileRead(on)
  laterCommand(on)
  prompt(on, options)
}
