let registration

export function register(on) {
  on("session.start", async ($, event, next) => {
    if (!registration) {
      registration = $.command.register({
        name: "later",
        description: "Schedule a prompt; use 10m or [YYYY-MM-dd] HH:mm[:ss]",
      })
    }
    await registration
    return next(event)
  })
}
