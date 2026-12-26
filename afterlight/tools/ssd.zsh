# Source in a macOS zsh shell before project commands. No global changes.
if ! /sbin/mount | /usr/bin/grep -q ' on /Volumes/Ext ('; then
  print -u2 'GTAMO 暫停。請重新掛載外置 SSD Ext。'
  return 87
fi
typeset -g GTAMO_WORK_DIR=/Volumes/Ext/agent-tmp/GTAMO
export TMPDIR="$GTAMO_WORK_DIR/tmp"
export XDG_CACHE_HOME="$GTAMO_WORK_DIR/cache"
export PIP_CACHE_DIR="$GTAMO_WORK_DIR/pip-cache"
export npm_config_cache="$GTAMO_WORK_DIR/npm-cache"
export PLAYWRIGHT_BROWSERS_PATH="$GTAMO_WORK_DIR/browsers"
export PYTHONPYCACHEPREFIX="$XDG_CACHE_HOME/python"
export CLANG_MODULE_CACHE_PATH="$XDG_CACHE_HOME/clang"
export SWIFTPM_MODULECACHE_OVERRIDE="$XDG_CACHE_HOME/swift"
export ZIG_GLOBAL_CACHE_DIR="$TMPDIR/zig-global"
export ZIG_LOCAL_CACHE_DIR="$TMPDIR/zig-local"
export XDG_DATA_HOME="$GTAMO_WORK_DIR/app-data"
export XDG_STATE_HOME="$GTAMO_WORK_DIR/app-state"
mkdir -p "$TMPDIR" "$XDG_CACHE_HOME" "$PIP_CACHE_DIR" "$npm_config_cache" "$XDG_DATA_HOME" "$XDG_STATE_HOME"
if [[ -x "$GTAMO_WORK_DIR/geoenv/bin/python3" ]]; then
  typeset -U path
  path=("$GTAMO_WORK_DIR/geoenv/bin" $path)
fi
