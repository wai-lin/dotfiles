# ~/.zshrc -> ~/dotfiles/zsh/.zshrc
# Small on purpose. Per-topic config lives in ~/dotfiles/zsh/conf.d/*.zsh

export DOTFILES="$HOME/dotfiles"

# --- PATH -------------------------------------------------------------------
typeset -gU path PATH
path=(
  "$HOME/.local/bin"      # mise, claude
  "/opt/homebrew/bin"     # formulae/casks installed by mise bootstrap
  "/opt/homebrew/sbin"
  "/Applications/OrbStack.app/Contents/MacOS/xbin"  # docker, docker compose, kubectl
  $path
)
export PATH

# --- mise (tools + env) -----------------------------------------------------
eval "$(mise activate zsh)"

# --- topic config -----------------------------------------------------------
for f in "$DOTFILES"/zsh/conf.d/*.zsh(N.); do source "$f"; done

# --- prompt + plugins (keep syntax-highlighting last) -----------------------
eval "$(starship init zsh)"
# (Homebrew prefix on the Mac, /usr/share on the OrbStack Ubuntu machine)
for p in zsh-autosuggestions zsh-syntax-highlighting; do
  for dir in /opt/homebrew/share /usr/share; do
    [[ -f "$dir/$p/$p.zsh" ]] && { source "$dir/$p/$p.zsh"; break; }
  done
done

# machine-specific, not in git
[[ -f "$HOME/.zshrc.local" ]] && source "$HOME/.zshrc.local"
