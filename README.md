# Codex 凭证导出助手（Codex Auth Exporter）

![Manifest V3](https://img.shields.io/badge/Manifest-V3-2563EB?style=flat-square)
![Browser](https://img.shields.io/badge/Browser-Chrome%20%7C%20Edge-059669?style=flat-square)
![Privacy](https://img.shields.io/badge/Privacy-Local%20Only-0F172A?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-64748B?style=flat-square)

一个纯本地运行的 Chrome / Edge（Manifest V3）浏览器扩展，用于从当前浏览器已登录的 ChatGPT 网页会话中导出 Codex CLI 可用的 `auth.json` 凭证文件，并内置 **Windows / macOS / Linux 一键部署命令**。

---

## 核心特性

- **自动检测登录态 & 手动刷新**：打开弹窗时自动请求 `https://chatgpt.com/api/auth/session`，清晰区分「已登录」「未登录」「网络/验证异常」状态；点击右上角刷新按钮即可重新检测，无需关闭弹窗。
- **清爽浅色卡片界面**：原创浅色圆角卡片 UI 与原创 `16 / 48 / 128` 图标，不加载任何外部字体、CSS 或第三方头像 CDN（头像异常时自动回退到本地首字母头像）。
- **覆盖式导出 `auth.json`**：使用自包含的 `data:` URL 与 `conflictAction: "overwrite"` 导出到默认下载目录，重复导出始终覆盖旧文件，避免产生 `auth (1).json`。
- **一键复制部署命令**：内置「快速部署到 Codex」卡片，自动按操作系统默认选中 `PowerShell`、`CMD` 或 `macOS / Linux` 标签页，一键复制命令并自动创建 `.codex` 目录、覆盖目标文件。
- **最小权限与稳定性**：
  - 仅申请 `downloads` 与 `https://chatgpt.com/*` 权限（修复仅匹配根路径导致的权限问题）。
  - 请求携带 `credentials: "include"`、`cache: "no-store"` 及 10 秒超时保护。
  - 使用现代 `TextEncoder` 实现 UTF-8 安全的 Base64Url 编码。

---

## 安装方式

### 方式一：通过 Git 克隆仓库

```bash
git clone https://github.com/ktk20204-oss/codex-auth-exporter.git
```

### 方式二：下载源码压缩包

1. 点击本仓库页面右上角的 **Code → Download ZIP**（或从 Releases 下载打包好的压缩包）。
2. 将压缩包解压到本地固定目录（**请勿在安装后删除或移动该目录**，否则浏览器将无法加载扩展）。

### 在 Chrome / Edge 中加载扩展

1. 打开浏览器扩展管理页面：
   - **Chrome**：地址栏输入 `chrome://extensions/`
   - **Edge**：地址栏输入 `edge://extensions/`
2. 开启页面右上角（或左侧）的 **「开发者模式」**。
3. 点击 **「加载已解压的扩展程序」**（Edge 为「加载解压缩的扩展」）。
4. 选择包含 `manifest.json` 的 `codex-auth-exporter` 文件夹即可完成安装。
5. 建议将扩展图标固定到浏览器工具栏，方便随时使用。

---

## 完整使用教程

### 第 1 步：登录 ChatGPT 网页版

在安装本扩展的同一个浏览器配置文件中，访问并登录 <https://chatgpt.com/>。

### 第 2 步：打开扩展核对账号状态

点击工具栏中的 **Codex 凭证导出助手** 图标，弹窗会自动读取当前会话并展示：

- 账号头像、昵称、邮箱与套餐类型（`FREE` / `PLUS` / `PRO` / `TEAM` / `ENTERPRISE`）
- 当前会话状态（`会话有效`）
- Token 有效期至及实时剩余时间倒计时

> 如果提示「未检测到 ChatGPT 登录」，可点击 **「前往 ChatGPT 登录」**，登录后重新点击右上角刷新按钮检测。

### 第 3 步：导出 `auth.json`

点击 **「导出 auth.json」** 按钮，浏览器会将凭证文件下载到默认下载目录（`Downloads/auth.json`），若已存在同名文件将自动覆盖。

### 第 4 步：执行一键部署命令

在 **「快速部署到 Codex」** 卡片中选择对应终端，点击 **「复制命令」** 并粘贴到终端执行：

- **Windows（PowerShell）**

  ```powershell
  New-Item -ItemType Directory -Force "$env:USERPROFILE\.codex" | Out-Null; Move-Item -Force "$env:USERPROFILE\Downloads\auth.json" "$env:USERPROFILE\.codex\auth.json"
  ```

- **Windows（CMD）**

  ```cmd
  if not exist "%USERPROFILE%\.codex" mkdir "%USERPROFILE%\.codex" && move /Y "%USERPROFILE%\Downloads\auth.json" "%USERPROFILE%\.codex\auth.json"
  ```

- **macOS / Linux**

  ```bash
  mkdir -p ~/.codex && mv -f ~/Downloads/auth.json ~/.codex/auth.json && chmod 600 ~/.codex/auth.json
  ```

目标文件路径：

| 操作系统 | Codex 凭证路径 |
| --- | --- |
| Windows | `%USERPROFILE%\.codex\auth.json` |
| macOS / Linux | `~/.codex/auth.json` |

### 第 5 步：启动或重启 Codex

文件放置完成后，直接启动或重启你的 Codex 客户端 / CLI，即可自动加载授权配置。

---

## 导出格式说明

导出的 `auth.json` 为标准 Codex 会话配置格式（以下为脱敏示例）：

```json
{
  "auth_mode": "chatgpt",
  "OPENAI_API_KEY": null,
  "tokens": {
    "id_token": "<本地合成的无签名 JWT，以 .synthetic 结尾>",
    "access_token": "<从当前 ChatGPT 会话提取的真实 accessToken>",
    "refresh_token": "",
    "account_id": "<session.account.id>"
  },
  "last_refresh": "2026-12-22T01:26:46.912Z"
}
```

字段说明：

- `auth_mode`：固定为 `"chatgpt"`，指示 Codex 使用 ChatGPT 账号登录态。
- `OPENAI_API_KEY`：固定为 `null`。
- `tokens.access_token`：从 `https://chatgpt.com/api/auth/session` 获取的真实访问令牌。
- `tokens.id_token`：在浏览器本地按 JWT 结构拼接的无签名合成令牌（`alg: "none"`, `cpa_synthetic: true`），包含账号 ID、套餐类型、用户 ID、邮箱与过期时间。
- `tokens.refresh_token`：网页端 session 接口不提供该字段，因此为空字符串。
- `tokens.account_id`：当前账号 ID。
- `last_refresh`：导出时的 ISO 8601 时间戳。

---

## 目录结构

```text
codex-auth-exporter/
├── manifest.json       # Chrome/Edge Manifest V3 清单文件
├── background.js       # Service Worker：本地请求 ChatGPT session 接口
├── popup/
│   ├── popup.html      # 扩展弹窗页面结构
│   ├── popup.css       # 浅色清爽卡片样式
│   └── popup.js        # 交互逻辑、auth.json 生成、下载与一键复制
├── icons/
│   ├── icon-16.png     # 16×16 工具栏图标
│   ├── icon-48.png     # 48×48 扩展管理页图标
│   └── icon-128.png    # 128×128 扩展商店/详情图标
├── .gitignore
├── LICENSE
└── README.md
```

---

## 常见问题（FAQ）

<details>
<summary><strong>1. 明明登录了 ChatGPT，但提示「未检测到 ChatGPT 登录」？</strong></summary>

- 请确认你是在**同一个浏览器及同一个用户配置（Profile）**中登录的 `https://chatgpt.com/`（无痕窗口会话默认不互通）。
- 刷新一次 ChatGPT 网页确认未退出登录，然后点击弹窗右上角刷新按钮重试。

</details>

<details>
<summary><strong>2. 提示「页面返回非 JSON 数据（可能需要先在 ChatGPT 网页完成验证）」？</strong></summary>

- 通常是因为站点触发了 Cloudflare / 人机验证或网络代理异常。请先打开 `https://chatgpt.com/` 正常加载页面完成验证，再回到扩展点击 **「重新检测」**。

</details>

<details>
<summary><strong>3. 执行部署命令提示找不到 <code>Downloads\auth.json</code>？</strong></summary>

- 如果你修改过浏览器的默认下载目录，请手动把下载到的 `auth.json` 移动到目标目录（Windows：`%USERPROFILE%\.codex\auth.json`；macOS / Linux：`~/.codex/auth.json`），或把命令中的下载路径替换为你自己的实际路径。

</details>

<details>
<summary><strong>4. Token 过期后怎么办？</strong></summary>

- 由于网页端会话不提供 `refresh_token`，本扩展导出的 `auth.json` 无法自动续期。当弹窗显示「已过期」或 Codex 提示重新授权时，重新导出并执行部署命令覆盖即可。
- 若未来新版 Codex 加强对 `id_token` 签名的校验，此导出方案可能不再适用。

</details>

---

## 隐私与安全声明

- **纯本地处理**：本扩展唯一的网络请求为 `GET https://chatgpt.com/api/auth/session`，不向任何第三方服务器上传数据，无统计埋点，无远程脚本或字体加载。
- **零网页注入**：未声明 `content_scripts`，不会读取或篡改你浏览的其他网页内容。
- **妥善保管凭证**：导出的 `auth.json` 包含你 ChatGPT 账号的**明文 `access_token`**。切勿将其分享给他人、截图外传或提交到任何 Git 仓库（本项目 `.gitignore` 已默认忽略 `auth.json`）。

---

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。
