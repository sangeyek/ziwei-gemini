import { NextRequest, NextResponse } from 'next/server';
import { getRequestContext } from '@cloudflare/next-on-pages';

export const runtime = 'edge';

function getRuntimeEnv(name: string): string {
  try {
    const ctx = getRequestContext();
    const val = (ctx?.env as Record<string, string | undefined> | undefined)?.[name];
    if (val) return val.trim();
  } catch {}
  return (process.env[name] || '').trim();
}

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json();

    const adminUser = getRuntimeEnv('ADMIN_USER') || 'admin';
    const expectedPass = getRuntimeEnv('ADMIN_PASSWORD');
    const authToken = getRuntimeEnv('AUTH_TOKEN');
    if (!expectedPass || !authToken) {
      return NextResponse.json({ error: '服务端未配置登录密钥' }, { status: 500 });
    }
    if (username === adminUser && password === expectedPass) {
      return NextResponse.json({
        success: true,
        token: authToken,
        username: adminUser,
      });
    }

    return NextResponse.json(
      { error: '账号或密码错误，请核对后重试' },
      { status: 401 }
    );
  } catch {
    return NextResponse.json({ error: '登录参数异常' }, { status: 400 });
  }
}
