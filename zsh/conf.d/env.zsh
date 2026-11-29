export EDITOR="hx"
export VISUAL="code --wait"
export LANG="en_US.UTF-8"

export XDG_CONFIG_HOME="$HOME/.config"
export XDG_DATA_HOME="$HOME/.local/share"
export XDG_CACHE_HOME="$HOME/.cache"

export STARSHIP_CONFIG="$DOTFILES/starship/starship.toml"
export GPG_TTY=$(tty)

# history
HISTFILE="$HOME/.zsh_history"
HISTSIZE=50000
SAVEHIST=50000
setopt autocd share_history hist_ignore_all_dups hist_ignore_space extended_history

# completion
autoload -Uz compinit && compinit -C
zstyle ':completion:*' matcher-list 'm:{a-z}={A-Za-z}'
zstyle ':completion:*' menu select

# fzf: Ctrl-T files, Ctrl-R history, Alt-C cd
export FZF_DEFAULT_COMMAND='fd --type f --hidden --exclude .git'
export FZF_CTRL_T_COMMAND="$FZF_DEFAULT_COMMAND"
command -v fzf >/dev/null && source <(fzf --zsh)

# ring the bell after each command (terminal/agent notifications)
precmd() { echo -ne "\a" }
