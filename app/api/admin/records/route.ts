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

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('Authorization');
    const expectedToken = getRuntimeEnv('AUTH_TOKEN');
    if (!expectedToken || !authHeader || authHeader !== `Bearer ${expectedToken}`) {
      return NextResponse.json({ error: '未授权或登录已过期' }, { status: 401 });
    }

    let kv: any = null;
    try {
      const context = getRequestContext();
      kv = (context?.env as any)?.ARCHIVE_KV;
    } catch {}

    if (!kv) {
      return NextResponse.json({
        error: 'Cloudflare KV 命名空间未绑定或正在初始化'
      }, { status: 503 });
    }

    // 列出所有以 case_ 开头的记录
    const listRes = await kv.list({ prefix: 'case_', limit: 100 });
    const records = (listRes.keys || [])
      .map((k: any) => k.metadata || { key: k.name, id: k.name.replace('case_', ''), name: '案例' })
      .sort((a: any, b: any) => (b.createdAt || 0) - (a.createdAt || 0));

    return NextResponse.json({
      records,
      total: records.length,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '获取归档列表失败';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
