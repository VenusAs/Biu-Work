# Biu-Work 3.0 个人远程网页版 · Ubuntu 服务器

这套网页连接机主已有的 3.0 工作区，包括对话、文件、连接器、OA、知识库和午休时光。登录者拥有机主的工作台权限，包括可以在工作台中申请运行命令。请只供本人使用。**只映射 3094**。3092 是内部工作台，3093 是独立午休服务，两者都不加入公网映射。

## 在 Ubuntu 服务器上使用

通过 SSH 登录 Ubuntu，在项目根目录执行以下命令查看初始账号和密码。全新安装的默认账号是 `owner`，已有部署沿用其原账号。密码由主机随机生成，请在第一次登录前保存到密码管理器。首次登录成功会删除初始明文文件，原密码仍然有效。不会向网页提供注册、找回密码或重置密码入口。

```bash
./Biu-Work远程管理 登录信息
```

网页服务在 Ubuntu 服务器上运行。映射后，电脑或手机通过 HTTPS 域名访问。映射前可以从电脑用 SSH 转发预览。将下面的用户名和地址换成实际的 Ubuntu 登录信息。

```bash
ssh -N -L 127.0.0.1:3094:127.0.0.1:3094 user@server-address
```

保持 SSH 连接，再从电脑浏览器打开 [个人登录页](http://127.0.0.1:3094/)。使用完毕点工作台上方「退出」。也可以打开当前站点的 `/__yf/logout` 确认退出。单次登录有效期 8 小时，服务重启会结束当前的所有网页登录。

## 使用路由器端口转发

路由器只转发 TCP 时，可在 Ubuntu 上运行 Nginx 处理 HTTPS。路由器的内网目标使用服务器网卡地址，Nginx 的上游使用服务器回环地址。二者可以使用相同的端口号。

| 位置 | 示例配置 |
|---|---|
| 浏览器 | `https://work.example.com:3094/` |
| 路由器 | 公网 TCP 3094 转给 `192.168.1.100:3094` |
| Ubuntu 的 Nginx | 仅在 `192.168.1.100:3094` 提供 HTTPS |
| Biu-Work登录服务 | 仅在 `127.0.0.1:3094` 提供本地 HTTP |

[NAT 入口示例](nginx-nat.conf.example) 是完整站点配置，可单独放入 Nginx 的 `http` 配置层。换成自己的内网地址、域名和证书路径。域名须解析到实际公网入口，证书须覆盖该域名。先核实已使用独立强密码，再加载配置并仅放行对应网卡地址的 TCP 3094。无需映射 3092 或 3093。若前端设备已经处理 HTTPS，请参照下一节。

### 单次登录

Nginx 直接显示Biu-Work的独立登录页。使用工作台现有账号和密码即可，无需额外的浏览器验证。公网入口保留 HTTPS、登录限速和会话过期。建议使用独立的长随机密码，执行 `./Biu-Work远程管理 重置密码` 可更换密码并保留账号名。

## 配置反向代理或内网穿透

在Biu-Work主机运行代理或穿透客户端，配置一个独立 HTTPS 域名。由该服务处理公网证书和 HTTPS 连接，往本机转发 HTTP。下表中示例域名要换成你自己的域名。

| 设置 | 值 |
|---|---|
| 外部入口 | `https://work.example.com/`，站点根路径 |
| 内部目标 | `http://127.0.0.1:3094` |
| 请求头 | 保留浏览器原始 `Host`，非标准端口一并保留。代理覆盖设置 `X-Forwarded-Proto` 为 `https`。保持原始 `Origin` |
| 实时连接 | 开启 WebSocket 和 HTTP/1.1 转发，透传 Upgrade、Connection，建议读取超时 3600 秒 |
| 缓存与文件 | 关闭页面及接口缓存、响应缓冲。示例限制单次上传 100 MB，宿主自身限制仍有效 |

主机只在本机回环地址监听。独立 Docker 网络中的代理无法直接用自身的 127.0.0.1 访问主机服务。请将代理放在同一主机网络中，或在Biu-Work主机使用穿透客户端。不要把本地 3094 作为裸 HTTP 端口直接对外发布。

Nginx 可将 [nginx-http.conf](nginx-http.conf) 放到 `http` 块，将 [nginx-location.conf](nginx-location.conf) 放到本域名已配置有效证书的 `server` 块。先运行 `nginx -t` 检查。若使用可视化面板，按表设置即可。公网登录页若显示「请使用已配置的 HTTPS 站点」，先核对原始 Host、HTTPS 标记以及域名是否与锁定值一致。

首次部署支持自动识别代理传入的 HTTPS 域名。确定域名后，建议锁定为具体来源。执行以下操作会让已有会话退出，下次登录即可生效。

```bash
./Biu-Work远程管理 域名 https://work.example.com
```

从另一台设备通过公网域名登录，检查连接器、对话连接和午休音乐。退出后刷新，应该再次看到登录页。不要分享个人域名中的登录状态、原工作台令牌、OA 密钥或配置文件。午休游戏延续局域网邀请机制，个人入口不向同事开放游戏房间或办公权限。

## 在 Ubuntu 上管理服务

| 命令 | 用途 |
|---|---|
| `./Biu-Work远程管理 安装服务` | 安装用户级 systemd 服务，启用自启并重启工作台。再次运行会中断当前登录 |
| `./Biu-Work远程管理 取消自启` | 保留本次运行，取消自启 |
| `./Biu-Work远程管理 状态` | 检查用户级后台服务 |
| `./Biu-Work远程管理 停止` | 停止远程网页及其启动的本机工作台 |
| `./Biu-Work远程管理 启动` | 启动工作台及网页登录服务，约需数秒 |
| `./Biu-Work远程管理 前台` | 无用户级 systemd 时在终端启动，需保持终端运行 |
| `./Biu-Work远程管理 重置密码` | 在本机生成新密码并使已有会话失效 |
| `./Biu-Work远程管理 域名` | 查看当前域名设置 |
| `./Biu-Work远程管理 域名 自动` | 恢复自动识别 |

安装服务后，单元文件位于 `~/.config/systemd/user/biu-work3-web.service`。执行 `systemctl --user is-enabled biu-work3-web` 核对自启状态。执行 `loginctl show-user "$USER" -p Linger` 核对是否允许未登录时运行。若显示 `Linger=no` 且希望在服务器启动时运行，请在服务器上执行 `loginctl enable-linger "$USER"`。若需要切回原本机启动方式，请先停止远程版，再执行 `./启动Biu-Work3`，二者共用 3092。账号配置保存在本机 `~/.config/biu-work3-web`，与个人办公配置分开。

## 在另一台 Ubuntu 服务器安装

解压完整包，进入 `Biu-Work-3.0`。使用兼容的 Node.js（已验证 Ubuntu 22.04.5 LTS 和 Node.js 24.22.3）。在 `Biu-Work-Standard` 中执行 `npm ci --ignore-scripts`，按 `biu-work.env.example` 创建本人 `biu-work.env`，设置文件权限 600。返回上一级，执行 `./启动Biu-Work3 --check`，再执行 `./Biu-Work远程管理 安装服务`，按本页首节获取新主机密码。压缩包不含工作区文件、历史会话、本人账号、课堂密钥或依赖目录。迁移主机不会自动同步私人数据。

## 验证记录

本机 Nginx 使用临时测试证书模拟 HTTPS。已验证独立登录、进入工作台、本人 OA 只读查询、连接器、午休音乐、退出、旧 WebSocket 关闭及重新连接被拒。未向 OA 写入数据。正式域名、外部证书和真实公网链路由部署时验证。

在本目录运行 `node --test test/gateway.test.mjs` 可复测访问控制。会话与实时连接的处理参考 [OWASP 会话管理指南](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) 和 [WebSocket 安全指南](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html)。
