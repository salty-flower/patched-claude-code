const CONTROL_CHARACTERS = /[\p{Cc}\p{Cf}]/u
const pathCache = new Map()

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return null
  const trim = (value) => value.replace(/\.0$/, "")
  const kb = bytes / 1024
  if (kb < 1) return `${bytes} bytes`
  if (kb < 1024) return `${trim(kb.toFixed(1))}KB`
  const mb = kb / 1024
  if (mb < 1024) return `${trim(mb.toFixed(1))}MB`
  const gb = mb / 1024
  return `${trim(gb.toFixed(1))}GB`
}

function basename(filePath) {
  if (typeof filePath !== "string" || filePath.length === 0) return null
  const name = filePath.split(/[\\/]/).pop() || filePath
  return name.length > 0 && !CONTROL_CHARACTERS.test(name) ? name : null
}

function readInputPath(messages, id) {
  for (const message of messages ?? []) {
    if (message?.role !== "assistant" || !Array.isArray(message.content)) continue
    for (const block of message.content) {
      if (block?.type === "tool_use" && block.id === id && block.name === "Read") {
        const path = block.input?.file_path
        if (typeof path === "string") return path
      }
    }
  }
  return null
}

function bold(value) {
  return { type: "Text", props: { bold: true }, children: [String(value)] }
}

function summary(output) {
  const file = output?.file
  if (!file || typeof file !== "object") return null
  if (output.type === "text") {
    if (typeof file.content !== "string") return null
    const lines = file.content.endsWith("\n") ? file.content.split("\n").length - 1 : file.content.split("\n").length
    return ["Read ", bold(lines), lines === 1 ? " line" : " lines"]
  }
  if (output.type === "image") {
    const size = formatFileSize(file.originalSize)
    return size === null ? null : [`Read image (${size})`]
  }
  if (output.type === "notebook") {
    if (!Array.isArray(file.cells) || file.cells.length < 1) return null
    const cells = file.cells.length
    return ["Read ", bold(cells), cells === 1 ? " cell" : " cells"]
  }
  if (output.type === "pdf") {
    const size = formatFileSize(file.originalSize)
    return size === null ? null : [`Read PDF (${size})`]
  }
  if (output.type === "parts") {
    const size = formatFileSize(file.originalSize)
    if (size === null || !Number.isSafeInteger(file.count) || file.count < 1) return null
    return ["Read ", bold(file.count), file.count === 1 ? " page (" : " pages (", size, ")"]
  }
  return null
}

export function register(on) {
  on("ui.render", { component: "ToolResult" }, async ($, event, next) => {
    const { tool, output, isErrored, tool_use_id } = event.props
    if (tool !== "Read" || isErrored) return next(event)
    const content = summary(output)
    if (!content) return next(event)
    let filePath = pathCache.get(tool_use_id) ?? null
    if (!filePath) {
      try {
        const messages = await $.session.messages({ as: "api" })
        filePath = readInputPath(messages, tool_use_id)
        if (filePath) {
          if (pathCache.size >= 512) pathCache.delete(pathCache.keys().next().value)
          pathCache.set(tool_use_id, filePath)
        }
      } catch {
        filePath = null
      }
    }
    if (!filePath && typeof output.file?.filePath === "string") filePath = output.file.filePath
    const name = basename(filePath)
    if (!name) return next(event)
    return {
      type: "Text",
      children: ["  ⎿  ", ...content, ` (${name})`],
    }
  })
}
