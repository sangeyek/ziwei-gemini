# ziwei-gemini · 紫微斗数

基于 Next.js + Cloudflare Pages + Google Gemini API 的紫微斗数应用。可一键部署到**你自己的 Cloudflare 账号**，数据存储在你自己的 KV 中，完全独立运行。

## 部署到你自己的 Cloudflare Pages

1. Fork 本仓库并在 **Cloudflare Dashboard → Workers & Pages → Create → Pages** 关联你的仓库。
2. 构建配置：
   - Build output directory：`.vercel/output/static`
   - Compatibility flag：`nodejs_compat`
3. 在 **Settings → Functions → KV namespace bindings** 绑定你自己创建的 KV 命名空间：
   - Variable name：`ARCHIVE_KV`
4. 在 **Settings → Variables and Secrets** 配置环境变量（建议选 Encrypt/Secret）：
   - `GEMINI_API_KEY_1`：你的 Google Gemini API Key（必填；可选添加 `_2` / `_3` 自动轮询）
   - `ADMIN_USER`：管理后台用户名（默认 `admin`）
   - `ADMIN_PASSWORD`：管理后台密码（必填）
   - `AUTH_TOKEN`：随机长字符串，用于后台接口鉴权（必填）
5. 触发部署即可使用。详见 `.env.example`。
