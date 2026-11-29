#!/usr/bin/env bash
# Provision the OrbStack "dev" machine. Safe to re-run.
#   From the Mac:  orb -m dev bash ~/dotfiles/orb/setup.sh
set -euo pipefail

MAC_DOTFILES="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"   # /Users/<you>/dotfiles
cd "$HOME"   # never let mise see the Mac's config via the /Users mount
export MISE_IGNORED_CONFIG_PATHS="$(dirname "$MAC_DOTFILES")/.config/mise:$MAC_DOTFILES/mise.toml"

# keep that ignore rule for every shell / ssh session in dev
line="MISE_IGNORED_CONFIG_PATHS=$MISE_IGNORED_CONFIG_PATHS"
grep -qxF "export $line" "$HOME/.zshenv" 2>/dev/null || echo "export $line" >> "$HOME/.zshenv"
# mise shims for non-interactive shells (VS Code Remote, Claude over SSH, `orb -m dev cmd`)
shims='export PATH="$HOME/.local/bin:$HOME/.local/share/mise/shims:$PATH"'
grep -qxF "$shims" "$HOME/.zshenv" || echo "$shims" >> "$HOME/.zshenv"
grep -qxF "$line" /etc/environment || echo "$line" | sudo tee -a /etc/environment >/dev/null

# ~/dotfiles inside Linux points at the Mac's repo (one source of truth)
[ -e "$HOME/dotfiles" ] || ln -s "$MAC_DOTFILES" "$HOME/dotfiles"

# mise
if ! command -v mise >/dev/null && [ ! -x "$HOME/.local/bin/mise" ]; then
  curl -fsSL https://mise.run | sh
fi
export PATH="$HOME/.local/bin:$PATH"

# global config -> orb/mise.toml
mkdir -p "$HOME/.config/mise"
ln -sfn "$HOME/dotfiles/orb/mise.toml" "$HOME/.config/mise/config.toml"

mkdir -p "$HOME/code"
mise bootstrap -y

# zsh as login shell (installed by the apt packages above)
if [ "$(getent passwd "$USER" | cut -d: -f7)" != "/usr/bin/zsh" ]; then
  sudo chsh -s /usr/bin/zsh "$USER"
fi
