# copy-template AGENTS.md  -> copies ~/dotfiles/templates/<name> into $PWD
copy-template() {
  local dir="$DOTFILES/templates" name="$1"
  if [[ -z "$name" ]]; then
    echo "Usage: copy-template <file>"; ls -1 "$dir"; return 1
  fi
  [[ -f "$dir/$name" ]] || { echo "No template '$name' in $dir"; return 1; }
  [[ -e "$PWD/$name" ]] && { echo "'$name' already exists here. Skipping."; return 0; }
  cp "$dir/$name" "$PWD/$name" && echo "Copied '$name' to $PWD"
}
alias init-agents-file='copy-template AGENTS.md'
