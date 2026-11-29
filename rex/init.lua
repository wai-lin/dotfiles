-- Rex config, migrated from zellij, Herdr and Ghostty.
-- cmd+k keeps Rex's default (session picker).

---------------------------------------------------------------------------
-- Shared helper: run an action, then return to normal (no mode).
---------------------------------------------------------------------------
rex.action{
  name  = "then_normal",
  title = "Run an action and return to normal mode",
  args  = { action = "string", args = "object?" },
  run   = function(ctx, args)
    rex.client.queue(args.action, args.args or {})
    rex.client.queue("client.mode.exit_all")
  end,
}

---------------------------------------------------------------------------
-- zellij (~/.config/zellij/config.kdl, clear-defaults=true)
---------------------------------------------------------------------------

-- Keys from `shared_except "locked"` (config.kdl:141-161): they work in
-- normal mode and in every zellij mode except locked.
local zellij_shared = {
  { "alt+left",  "pane.focus",      { direction = "left" } },     -- :141
  { "alt+down",  "pane.focus",      { direction = "down" } },     -- :142
  { "alt+up",    "pane.focus",      { direction = "up" } },       -- :143
  { "alt+right", "pane.focus",      { direction = "right" } },    -- :144
  { "ctrl+g",    "client.mode.enter", { name = "locked" } },      -- :151
  { "alt+h",     "pane.focus",      { direction = "left" } },     -- :152
  { "alt+i",     "client.tab.move", { direction = "backward" } }, -- :153
  { "alt+j",     "pane.focus",      { direction = "down" } },     -- :154
  { "alt+k",     "pane.focus",      { direction = "up" } },       -- :155
  { "alt+l",     "pane.focus",      { direction = "right" } },    -- :156
  { "alt+n",     "pane.split",      { direction = "auto" } },     -- :157
  { "alt+o",     "client.tab.move", { direction = "forward" } },  -- :158
}

-- Mode-entry keys (config.kdl:164-182), with the modes each one is
-- excluded from (where it means something else or nothing).
local zellij_mode_keys = {
  { "ctrl+h", "move",   { move = true } },                       -- :164
  { "ctrl+b", "tmux",   { tmux = true } },                       -- :170
  { "ctrl+t", "tab",    { tab = true } },                        -- :176
  { "ctrl+p", "pane",   { pane = true } },                       -- :179
  { "ctrl+n", "resize", { resize = true } },                     -- :182
}

local function bind_shared(prefix, mode)
  for _, b in ipairs(zellij_shared) do
    rex.bind(prefix .. b[1], b[2], b[3])
  end
  for _, m in ipairs(zellij_mode_keys) do
    if not m[3][mode or ""] then
      rex.bind(prefix .. m[1], "client.mode.enter", { name = m[2] })
    end
  end
end

-- Normal mode: plain keys.
bind_shared("", nil)

-- Modes the user stays in are exclusive.
rex.mode("pane",   { exclusive = true })
rex.mode("tab",    { exclusive = true })
-- (resize is declared exclusive in the Herdr section below)
rex.mode("move",   { exclusive = true })
rex.mode("tmux",   { exclusive = true })

for _, mode in ipairs({ "pane", "tab", "move", "tmux" }) do
  bind_shared(mode .. "/", mode)
  rex.bind(mode .. "/enter", "client.mode.exit_all")             -- :185
  rex.bind(mode .. "/esc", "client.mode.exit_all")               -- :188
end
-- resize: enter/esc come from Herdr below (Herdr won that conflict).
bind_shared("resize/", "resize")

-- locked: keys pass through to the program; only ctrl+g leaves.
rex.bind("locked/ctrl+g", "client.mode.exit_all")                -- :7
for _, b in ipairs(zellij_shared) do
  if b[1] ~= "ctrl+g" then
    rex.bind("locked/" .. b[1], "pane.send_key", { key = b[1] })
  end
end
for _, m in ipairs(zellij_mode_keys) do
  rex.bind("locked/" .. m[1], "pane.send_key", { key = m[1] })
end

-- pane mode (config.kdl:9-29, 191)
rex.bind("pane/left",  "pane.focus", { direction = "left" })
rex.bind("pane/down",  "pane.focus", { direction = "down" })
rex.bind("pane/up",    "pane.focus", { direction = "up" })
rex.bind("pane/right", "pane.focus", { direction = "right" })
rex.bind("pane/c", "then_normal", { action = "pane.rename" })
rex.bind("pane/d", "then_normal", { action = "pane.split", args = { direction = "down" } })
rex.bind("pane/f", "then_normal", { action = "pane.zoom" })
rex.bind("pane/h", "pane.focus", { direction = "left" })
rex.bind("pane/j", "pane.focus", { direction = "down" })
rex.bind("pane/k", "pane.focus", { direction = "up" })
rex.bind("pane/l", "pane.focus", { direction = "right" })
rex.bind("pane/n", "then_normal", { action = "pane.split", args = { direction = "auto" } })
rex.bind("pane/p", "pane.focus_next")
rex.bind("pane/ctrl+p", "client.mode.exit_all")
rex.bind("pane/r", "then_normal", { action = "pane.split", args = { direction = "right" } })
rex.bind("pane/x", "then_normal", { action = "pane.close" })

-- tab mode (config.kdl:31-57)
rex.bind("tab/left",  "client.tab.previous")
rex.bind("tab/down",  "client.tab.next")
rex.bind("tab/up",    "client.tab.previous")
rex.bind("tab/right", "client.tab.next")
for i = 1, 9 do
  rex.bind("tab/" .. i, "then_normal", { action = "client.tab.goto", args = { index = i } })
end
rex.bind("tab/b", "then_normal", { action = "pane.move_to_new_tab" })
rex.bind("tab/h", "client.tab.previous")
rex.bind("tab/j", "client.tab.next")
rex.bind("tab/k", "client.tab.previous")
rex.bind("tab/l", "client.tab.next")
rex.bind("tab/n", "then_normal", { action = "client.tab.new" })
rex.bind("tab/r", "then_normal", { action = "client.tab.rename" })
rex.bind("tab/ctrl+t", "client.mode.exit_all")
rex.bind("tab/x", "then_normal", { action = "client.tab.close" })

-- resize mode (config.kdl:59-75; arrows come from Herdr below)
rex.bind("resize/h", "pane.resize", { direction = "left" })
rex.bind("resize/j", "pane.resize", { direction = "down" })
rex.bind("resize/k", "pane.resize", { direction = "up" })
rex.bind("resize/l", "pane.resize", { direction = "right" })
rex.bind("resize/ctrl+n", "client.mode.exit_all")

-- move mode (config.kdl:77-89)
rex.bind("move/left",  "pane.move", { direction = "left" })
rex.bind("move/down",  "pane.move", { direction = "down" })
rex.bind("move/up",    "pane.move", { direction = "up" })
rex.bind("move/right", "pane.move", { direction = "right" })
rex.bind("move/h", "pane.move", { direction = "left" })
rex.bind("move/ctrl+h", "client.mode.exit_all")
rex.bind("move/j", "pane.move", { direction = "down" })
rex.bind("move/k", "pane.move", { direction = "up" })
rex.bind("move/l", "pane.move", { direction = "right" })

-- tmux mode (config.kdl:191, 228-248)
rex.bind("tmux/left",  "then_normal", { action = "pane.focus", args = { direction = "left" } })
rex.bind("tmux/down",  "then_normal", { action = "pane.focus", args = { direction = "down" } })
rex.bind("tmux/up",    "then_normal", { action = "pane.focus", args = { direction = "up" } })
rex.bind("tmux/right", "then_normal", { action = "pane.focus", args = { direction = "right" } })
rex.bind("tmux/shift+'", "then_normal", { action = "pane.split", args = { direction = "down" } })
rex.bind("tmux/shift+5", "then_normal", { action = "pane.split", args = { direction = "right" } })
rex.bind("tmux/,", "then_normal", { action = "client.tab.rename" })
rex.bind("tmux/ctrl+b", "then_normal", { action = "pane.send_key", args = { key = "ctrl+b" } })
rex.bind("tmux/c", "then_normal", { action = "client.tab.new" })
rex.bind("tmux/h", "then_normal", { action = "pane.focus", args = { direction = "left" } })
rex.bind("tmux/j", "then_normal", { action = "pane.focus", args = { direction = "down" } })
rex.bind("tmux/k", "then_normal", { action = "pane.focus", args = { direction = "up" } })
rex.bind("tmux/l", "then_normal", { action = "pane.focus", args = { direction = "right" } })
rex.bind("tmux/n", "then_normal", { action = "client.tab.next" })
rex.bind("tmux/o", "pane.focus_next")
rex.bind("tmux/p", "then_normal", { action = "client.tab.previous" })
rex.bind("tmux/z", "then_normal", { action = "pane.zoom" })
rex.bind("tmux/x", "then_normal", { action = "pane.close" })

---------------------------------------------------------------------------
-- Herdr (~/.config/herdr/config.toml), prefix ctrl+;
---------------------------------------------------------------------------
rex.bind("ctrl+;>ctrl+;", "pane.send_key", { key = "ctrl+;" })

rex.bind("ctrl+;>s", "client.settings")
rex.bind("ctrl+;>shift+r", "client.config.reload")
rex.bind("ctrl+;>w", "session.switch")
rex.bind("ctrl+;>g", "session.switch")
rex.bind("ctrl+;>shift+n", "session.new")
rex.bind("ctrl+;>shift+w", "session.rename")
rex.bind("ctrl+;>shift+d", "session.close")
rex.bind("ctrl+;>shift+\\", "pane.split", { direction = "right" })
rex.bind("ctrl+;>-", "pane.split", { direction = "down" })
rex.bind("ctrl+;>x", "pane.close")
rex.bind("ctrl+;>b", "client.sidebar.toggle")

-- Herdr's resize mode (shared with zellij's resize mode)
rex.mode("resize", { exclusive = true })
rex.bind("resize/enter", "client.mode.exit")
rex.bind("resize/escape", "client.mode.exit")
rex.bind("ctrl+;>r", "client.mode.enter", { name = "resize" })
rex.bind("resize/left", "pane.resize", { direction = "left" })
rex.bind("resize/down", "pane.resize", { direction = "down" })
rex.bind("resize/up", "pane.resize", { direction = "up" })
rex.bind("resize/right", "pane.resize", { direction = "right" })
