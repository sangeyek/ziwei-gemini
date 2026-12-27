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

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authHeader = req.headers.get('Authorization');
    const expectedToken = getRuntimeEnv('AUTH_TOKEN');
    if (!expectedToken || !authHeader || authHeader !== `Bearer ${expectedToken}`) {
      return NextResponse.json({ error: '未授权或登录已过期' }, { status: 401 });
    }

    const { id } = await params;
    const key = id.startsWith('case_') ? id : `case_${id}`;

    let kv: any = null;
    try {
      const context = getRequestContext();
      kv = (context?.env as any)?.ARCHIVE_KV;
    } catch {}

    if (!kv) {
      return NextResponse.json({ error: 'KV 未绑定' }, { status: 503 });
    }

    const dataStr = await kv.get(key);
    if (!dataStr) {
      return NextResponse.json({ error: '未找到该归档记录' }, { status: 404 });
    }

    const record = JSON.parse(dataStr);
    return NextResponse.json({ record });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '获取详情失败';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authHeader = req.headers.get('Authorization');
    const expectedToken = getRuntimeEnv('AUTH_TOKEN');
    if (!expectedToken || !authHeader || authHeader !== `Bearer ${expectedToken}`) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const { id } = await params;
    const key = id.startsWith('case_') ? id : `case_${id}`;

    let kv: any = null;
    try {
      const context = getRequestContext();
      kv = (context?.env as any)?.ARCHIVE_KV;
    } catch {}

    if (!kv) {
      return NextResponse.json({ error: 'KV 未绑定' }, { status: 503 });
    }

    await kv.delete(key);
    return NextResponse.json({ success: true, message: '已删除该归档' });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '删除失败';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
