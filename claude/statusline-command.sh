#!/bin/bash
# Claude Code status line: model | folder | git branch | context used | rate limits
input=$(cat)

model=$(echo "$input" | jq -r '.model.display_name // empty')
dir=$(echo "$input" | jq -r '.workspace.current_dir // .cwd // empty')
used=$(echo "$input" | jq -r '.context_window.used_percentage // empty')
five=$(echo "$input" | jq -r '.rate_limits.five_hour.used_percentage // empty')
week=$(echo "$input" | jq -r '.rate_limits.seven_day.used_percentage // empty')

folder=""
[ -n "$dir" ] && folder=$(basename "$dir")

branch=""
if [ -n "$dir" ] && [ -d "$dir" ]; then
  branch=$(GIT_OPTIONAL_LOCKS=0 git -C "$dir" symbolic-ref --short HEAD 2>/dev/null \
    || GIT_OPTIONAL_LOCKS=0 git -C "$dir" rev-parse --short HEAD 2>/dev/null)
fi

parts=()
[ -n "$model" ] && parts+=("$(printf '\033[36m%s\033[0m' "$model")")
[ -n "$folder" ] && parts+=("$(printf '\033[34m%s\033[0m' "$folder")")
[ -n "$branch" ] && parts+=("$(printf '\033[32m%s\033[0m' "$branch")")
[ -n "$used" ] && parts+=("$(printf 'ctx %.0f%%' "$used")")

limits=""
[ -n "$five" ] && limits="5h:$(printf '%.0f' "$five")%"
[ -n "$week" ] && limits="${limits:+$limits }7d:$(printf '%.0f' "$week")%"
[ -n "$limits" ] && parts+=("$limits")

out=""
for p in "${parts[@]}"; do
  out="${out:+$out | }$p"
done
printf '%s' "$out"
