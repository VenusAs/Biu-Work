#!/bin/bash
# Biu-Work Standard · macOS
set -euo pipefail
umask 077
cd "$(dirname "$0")"
ROOT="$PWD"
if [ "$(uname -s)" = Linux ]; then
  exec node ./linux.mjs "$@"
fi
export DSH_HOME="$ROOT/home"
APP="/Applications/DeepSeek Harness.app/Contents"
DSH="$APP/Resources/runtime/cli/bin/dsh"
fail() { echo "Biu-Work 启动失败。$1" >&2; exit 1; }
[ -x "$DSH" ] && [ -x "$APP/MacOS/DeepSeek Harness" ] || fail '请将 DeepSeek Harness 桌面版安装到「应用程序」。'
[ "$("$DSH" --version)" = "0.3.0-rc.1" ] || fail '此课堂版本配套 DeepSeek Harness 0.3.0-rc.1，请核对版本。'
if [ ! -f biu-work.env ]; then
  cp biu-work.env.example biu-work.env
  echo '已创建 biu-work.env，请填入三项课堂密钥，保存后重新打开。也可以复制自己的第一阶段配置。'
  if [ -t 0 ]; then open -e "$ROOT/biu-work.env"; fi
  exit 1
fi
chmod 600 biu-work.env
# 只读约定的变量，不执行配置里的命令。
unset AIHUBMIX_API_KEY YUNFAN_OA_KEY YUNFAN_KB_KEY YUNFAN_KB_URL YUNFAN_OA_URL
while IFS= read -r line || [ -n "$line" ]; do
  line=${line%$'\r'}
  key=${line%%=*}
  value=${line#*=}
  case "$key" in
    AIHUBMIX_API_KEY|YUNFAN_OA_KEY|YUNFAN_OA_URL|YUNFAN_KB_KEY|YUNFAN_KB_URL|NO_PROXY|no_proxy)
      case "$value" in \"*\") value=${value:1:${#value}-2};; \'*\') value=${value:1:${#value}-2};; esac
      export "$key=$value" ;;
  esac
done < biu-work.env
for key in AIHUBMIX_API_KEY YUNFAN_OA_URL YUNFAN_OA_KEY YUNFAN_KB_URL YUNFAN_KB_KEY; do
  [ -n "${!key:-}" ] || fail "请在 biu-work.env 中填写 $key。"
done
plugin="$ROOT/plugins/weknora"
if [ ! -f "$plugin/dist/index.js" ]; then
  echo '首次启动，正在安装知识库插件…'
  temp=$(mktemp -d "$ROOT/plugins/.setup.XXXXXXXX")
  trap 'rm -rf "$temp"' EXIT
  curl -fsSL --max-time 60 --retry 2 https://registry.npmjs.org/@wxg-prc-cpg/dsh-weknora/-/dsh-weknora-0.1.0.tgz -o "$temp/plugin.tgz" || fail '无法下载知识库插件，请检查网络。'
  hash=$(openssl dgst -sha512 -binary "$temp/plugin.tgz" | openssl base64 -A)
  [ "$hash" = 'L6q32rNrDBU3Q8xE0SGYMlieC8sKswrp5GOslGka4UnH+f4boxLXLLMgkceE+Ub/c+C2tQ2rsaHXky9bO3pXlw==' ] || fail '知识库插件校验失败。'
  tar -xzf "$temp/plugin.tgz" -C "$temp"
  [ -f "$temp/package/dist/index.js" ] && [ ! -e "$plugin" ] || fail '插件目录异常，请重新解压标准包。'
  mv "$temp/package" "$plugin"
  rm -rf "$temp"
  trap - EXIT
fi
for profile in desktop biu-work; do
  modules="$DSH_HOME/profiles/$profile/node_modules"
  mkdir -p "$modules/@wxg-prc-cpg"
  for pkg in biu-work-brand biu-work-write-guard; do
    ln -sfn "../../../../plugins/$pkg" "$modules/dsh-$pkg"
  done
  ln -sfn "../../../../../plugins/weknora" "$modules/@wxg-prc-cpg/dsh-weknora"
done
workdir="${YUNFAN_WORKDIR:-$HOME/Biu-Work-4.0工作区}"
mkdir -p "$workdir/Biu-Work产出"
cd "$workdir"
case "${1:-}" in
  --check)
    "$DSH" --profile biu-work --dump-config >/dev/null
    echo '配置和插件加载成功。账号和服务状态请在连接器里检查。' ;;
  --web)
    shift
    exec "$DSH" --profile biu-work --port "${YUNFAN_PORT:-3095}" "$@" ;;
  "") exec "$APP/MacOS/DeepSeek Harness" --user-data-dir="$HOME/Library/Application Support/BiuWorkStandard" ;;
  *) fail '未知启动选项。' ;;
esac
