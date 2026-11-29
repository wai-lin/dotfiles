
#!/bin/bash
# A script to bridge Yazi selections into Helix

# Fallback path if no file is open
CURRENT_FILE="${1:-.}"
TMP_FILE="/tmp/hx-yazi-chooser"

# Ensure clean state
rm -f "$TMP_FILE"

# Open Yazi targeted at the current buffer or root
if [ -f "$CURRENT_FILE" ]; then
    yazi "$CURRENT_FILE" --chooser-file="$TMP_FILE"
else
    yazi . --chooser-file="$TMP_FILE"
fi

# Restore the alternate screen capability to prevent layout glitches
printf "\x1b[?1049h\x1b[?2004h" > /dev/tty

# If a file was selected, tell Helix to open it
if [ -f "$TMP_FILE" ]; then
    SELECTED_FILE=$(cat "$TMP_FILE")
    if [ -n "$SELECTED_FILE" ]; then
        echo ":open $SELECTED_FILE"
    fi
    rm -f "$TMP_FILE"
fi
