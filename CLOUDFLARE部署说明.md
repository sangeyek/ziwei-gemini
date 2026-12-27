# 紫微斗数 Gemini 1.5 版 (Cloudflare Pages 云端部署指南)

本版本位于 `D:\Program Files\ziwei-gemini-cf`，采用 **BYOK（Bring Your Own Key）模式**，专为部署到 Cloudflare Pages 设计，任何人打开网站都能使用自己的 Google 免费额度进行紫微斗数 AI 解盘！

---

## 核心设计原理

1. **谁使用，谁出额度**：
   - 用户打开网站后，点击右上角 **【🔑 设置Key】**；
   - 弹窗内附带了前往 **Google AI Studio (aistudio.google.com)** 的直达链接；
   - 用户使用自己的 Google 账号登录后一键生成官方免费 Key，填入网站；
   - **Key 仅存储在用户自己的浏览器本地 LocalStorage**，不会上传给第三方，隐私安全有保障。
2. **纯 Edge Runtime（极致适配 Cloudflare Pages）**：
   - 后端全部采用标准的 Edge 流式响应（Web Fetch API + ReadableStream），直接对接 Google Gemini 官方 `streamGenerateContent` 接口。
   - 内置支持：
     - `gemini-1.5-flash`（极速免费推荐）
     - `gemini-1.5-pro`（深度推理）
     - `gemini-2.0-flash-exp`（实验模型）

---

## 如何一键部署到 Cloudflare Pages

### 第一步：推送到你的 GitHub 仓库
在 `D:\Program Files\ziwei-gemini-cf` 目录下（不需要上传 `node_modules` 和 `.next`）：
```bash
git init
git add .
git commit -m "feat: ziwei gemini 1.5 cloudflare edition"
git branch -M main
git remote add origin <你的GitHub仓库地址>
git push -u origin main
```

### 第二步：在 Cloudflare Dashboard 中创建 Pages
1. 登录 [Cloudflare 控制台](https://dash.cloudflare.com/)；
2. 进入 **Workers 和 Pages (Workers & Pages)** -> **创建 (Create)** -> **Pages** -> **连接到 Git (Connect to Git)**；
3. 选择刚刚推送的仓库；
4. 配置构建设置（Build Settings）：
   - **框架预设 (Framework preset)**：选择 `Next.js`
   - **构建命令 (Build command)**：`npx @cloudflare/next-on-pages`
   - **构建输出目录 (Build output directory)**：`.vercel/output/static`
   - **环境变量 (Environment variables)**：
     - `NODE_VERSION` = `20`
     - （可选）`GEMINI_API_KEY` = 填入你自己的 Key（作为全站未填 Key 用户的公共兜底）
5. 点击 **保存并部署 (Save and Deploy)**。

部署成功后，你就会获得一个全球 CDN 加速的专属公网网址（例如 `https://ziwei-gemini.pages.dev`）！任何人打开你的网站，都能在手机或电脑上用他们自己的 Google 账号测算紫微斗数！
