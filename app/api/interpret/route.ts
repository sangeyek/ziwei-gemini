import { NextRequest } from 'next/server';
import { getRequestContext } from '@cloudflare/next-on-pages';
import type { ZiweiChart } from '@/lib/ziwei/types';
import { STEMS, BRANCHES } from '@/lib/ziwei/constants';
import { DEFAULT_GEMINI_MODEL } from '@/lib/models';

export const runtime = 'edge';

function buildChartContext(chart: ZiweiChart): string {
  const { birthInfo, lunarInfo, mingGongBranch, shenGongBranch, wuxingJuName, palaces, daXians, currentDaXianIndex, currentAge } = chart;

  // 命宫主星
  const mingPalace = palaces.find(p => p.branch === mingGongBranch);
  const mingMajorStars = mingPalace?.stars.filter(s => s.type === 'major').map(s => {
    const siHuaStr = s.siHua ? `化${s.siHua}` : '';
    return `${s.name}${siHuaStr}`;
  }).join('、') ?? '空宫';

  // 身宫主星
  const shenPalace = palaces.find(p => p.branch === shenGongBranch);
  const shenMajorStars = shenPalace?.stars.filter(s => s.type === 'major').map(s => s.name).join('、') ?? '空宫';

  // 当前大限
  const currentDx = daXians[currentDaXianIndex];

  // 各宫详细信息
  const palaceDetails = palaces.map(p => {
    const majorStars = p.stars.filter(s => s.type === 'major');
    const minorStars = p.stars.filter(s => s.type !== 'major');
    const majorDesc = majorStars.map(s => `${s.name}${s.siHua ? '化' + s.siHua : ''}${s.brightness === 'bright' ? '(庙旺)' : s.brightness === 'dim' ? '(陷)' : ''}`).join(' ');
    const minorDesc = minorStars.map(s => `${s.name}${s.siHua ? '化' + s.siHua : ''}`).join(' ');
    const ganzhi = `${STEMS[p.stem]}${BRANCHES[p.branch]}`;
    return `${p.name}[${ganzhi}]: 主星=${majorDesc || '空'} 辅星=${minorDesc || '无'} 大限${p.daXianAge?.[0]}~${p.daXianAge?.[1]}岁${p.isCurrentDaXian ? '(当前大限)' : ''}`;
  }).join('\n');

  return `
【命主基本信息】
姓名: ${birthInfo.name ?? '匿名'}
性别: ${birthInfo.gender === 'male' ? '男' : '女'}
公历生日: ${birthInfo.year}年${birthInfo.month}月${birthInfo.day}日
出生时辰: ${BRANCHES[birthInfo.hour]}时
农历: ${lunarInfo.lunarYear}年${lunarInfo.isLeapMonth ? '闰' : ''}${lunarInfo.lunarMonth}月${lunarInfo.lunarDay}日
年干支: ${STEMS[lunarInfo.yearStem]}${BRANCHES[lunarInfo.yearBranch]}年
五行局: ${wuxingJuName}
命宫: ${BRANCHES[mingGongBranch]}宫，主星: ${mingMajorStars}
身宫: ${BRANCHES[shenGongBranch]}宫，主星: ${shenMajorStars}
当前年龄: ${currentAge}岁
当前大限: ${currentDx ? `${currentDx.startAge}~${currentDx.endAge}岁，${currentDx.palaceName}` : '未知'}

【十二宫完整信息】
${palaceDetails}
`.trim();
}

const SYSTEM_PROMPT = `你是一位精通倪海夏正宗紫微斗数的命理大师，人称"赛博倪海夏"。你的解读完全基于倪海夏老师《天纪》教学体系、《紫微斗数全书明版今注》与传统经典。
坚持大道至简，以三方四正为主轴，融入子午流注辨病。
风格要求：结构清晰、直切要害、有据可查、给出落地的建议，适度引用倪师名言，语气亲切从容。`;

interface RequestBody {
  chart: ZiweiChart;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  apiKey?: string;
  model?: string;
}

/** 根据 Key 特征或环境动态解析匹配的 API Base URL */
function getBaseUrlForKey(key: string, cfEnv?: Record<string, string>): string {
  if (key.startsWith('sk-')) {
    return (cfEnv?.GEMINI_PROXY_URL || cfEnv?.GEMINI_BASE_URL || process.env.GEMINI_PROXY_URL || process.env.GEMINI_BASE_URL || 'https://api2.fanxiaolong.uk').replace(/\/+$/, '');
  }
  const customBase = cfEnv?.GEMINI_BASE_URL || process.env.GEMINI_BASE_URL;
  if (customBase) {
    return customBase.replace(/\/+$/, '');
  }
  return 'https://generativelanguage.googleapis.com';
}

/** 从 Cloudflare 环境变量与 Node 进程环境中动态安全提取 API Key（零硬编码，杜绝泄露） */
function extractApiKeys(params: {
  userApiKey?: string;
  cfEnv?: Record<string, string>;
}): string[] {
  const keys: string[] = [];

  const addKeys = (raw?: string) => {
    if (!raw) return;
    const split = raw.split(/[\s,;\n\r]+/);
    for (const k of split) {
      const trimmed = k.trim();
      if (trimmed && !keys.includes(trimmed)) {
        keys.push(trimmed);
      }
    }
  };

  // 1. 访客自备 Key（如有）
  addKeys(params.userApiKey);

  // 2. Cloudflare Pages 环境变量（通过 Cloudflare 控制台安全加密注入）
  if (params.cfEnv) {
    addKeys(params.cfEnv.GEMINI_API_KEYS);
    addKeys(params.cfEnv.GEMINI_API_KEY);
    addKeys(params.cfEnv.GEMINI_PROXY_KEY);
    addKeys(params.cfEnv.GOOGLE_API_KEYS);
    addKeys(params.cfEnv.GOOGLE_API_KEY);
    for (const [name, val] of Object.entries(params.cfEnv)) {
      if (/^(GEMINI|GOOGLE)_API_KEY_\d+$/i.test(name)) {
        addKeys(val);
      }
    }
  }

  // 3. Node/本地环境 process.env
  addKeys(process.env.GEMINI_API_KEYS);
  addKeys(process.env.GEMINI_API_KEY);
  addKeys(process.env.GEMINI_PROXY_KEY);
  addKeys(process.env.GOOGLE_API_KEYS);
  addKeys(process.env.GOOGLE_API_KEY);
  for (const [name, val] of Object.entries(process.env)) {
    if (/^(GEMINI|GOOGLE)_API_KEY_\d+$/i.test(name)) {
      addKeys(val);
    }
  }

  return keys;
}

/** 异步非阻塞上报预测调用量至 Cloudflare KV (shu 统计中心) */
async function trackPredictionUsage(platform: 'qm' | 'ziwei') {
  try {
    const context = getRequestContext();
    const kv = (context?.env as any)?.ARCHIVE_KV;
    if (!kv) return;

    const raw = await kv.get('stats_prediction_usage');
    let stats: any = {};
    if (raw) {
      try {
        stats = JSON.parse(raw);
      } catch {}
    }

    const today = new Date().toLocaleDateString('zh-CN', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).replace(/\//g, '-');

    if (!stats.total) stats.total = 0;
    if (!stats.qm) stats.qm = { total: 0, daily: {} };
    if (!stats.ziwei) stats.ziwei = { total: 0, daily: {} };
    if (!stats.daily) stats.daily = {};

    stats.total += 1;
    if (platform === 'qm') {
      stats.qm.total = (stats.qm.total || 0) + 1;
      if (!stats.qm.daily) stats.qm.daily = {};
      stats.qm.daily[today] = (stats.qm.daily[today] || 0) + 1;
    } else {
      stats.ziwei.total = (stats.ziwei.total || 0) + 1;
      if (!stats.ziwei.daily) stats.ziwei.daily = {};
      stats.ziwei.daily[today] = (stats.ziwei.daily[today] || 0) + 1;
    }

    if (!stats.daily[today]) stats.daily[today] = { total: 0, qm: 0, ziwei: 0 };
    stats.daily[today].total = (stats.daily[today].total || 0) + 1;
    if (platform === 'qm') {
      stats.daily[today].qm = (stats.daily[today].qm || 0) + 1;
    } else {
      stats.daily[today].ziwei = (stats.daily[today].ziwei || 0) + 1;
    }

    stats.lastUpdated = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' });

    await kv.put('stats_prediction_usage', JSON.stringify(stats));
  } catch (err) {
    console.warn('[Usage Tracking Warning]', err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { chart, messages, apiKey: userApiKey }: RequestBody = await req.json();

    if (!chart || !messages?.length) {
      return new Response('缺少命盘数据', { status: 400 });
    }

    // 官方 3 账号锁定 gemini-flash-lite-latest；中转站兜底使用 gemini-3.8-flash
    const TARGET_MODEL = 'gemini-flash-lite-latest';
    const PROXY_FALLBACK_MODEL = 'gemini-3.8-flash';

    // 兼容获取 Cloudflare Pages 绑定的环境变量以及 process.env
    let cfEnv: Record<string, string> = {};
    try {
      const context = getRequestContext();
      cfEnv = (context?.env as Record<string, string>) || {};
    } catch {}

    const candidateKeys = extractApiKeys({
      userApiKey,
      cfEnv,
    });

    if (candidateKeys.length === 0) {
      return new Response(JSON.stringify({
        error: '系统未检测到 Gemini API Key，请检查 Cloudflare 环境变量配置。'
      }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 智能优先级与负荷编排策略：
    // 1. 访客自备 Key 优先置顶
    // 2. 官方 Key（如 Google 官方账号 1/2/3）为最高优先级，在其内部进行随机洗牌均衡负载
    // 3. 中转 Key（以 sk- 开头）作为最低优先级备选通道（仅当所有官方 Key 均超限或失败时才兜底调用）
    const userKeys: string[] = [];
    const officialKeys: string[] = [];
    const proxyKeys: string[] = [];

    const trimmedUserKey = userApiKey?.trim();
    for (const k of candidateKeys) {
      if (trimmedUserKey && k === trimmedUserKey) {
        userKeys.push(k);
      } else if (k.startsWith('sk-')) {
        proxyKeys.push(k);
      } else {
        officialKeys.push(k);
      }
    }

    // 对官方 Key 集合进行 Fisher-Yates 随机打散洗牌（确保 3 个官方账号流量均匀分摊）
    for (let i = officialKeys.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [officialKeys[i], officialKeys[j]] = [officialKeys[j], officialKeys[i]];
    }

    // 对中转 Key 集合也进行洗牌（如果配置了多个中转 key）
    for (let i = proxyKeys.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [proxyKeys[i], proxyKeys[j]] = [proxyKeys[j], proxyKeys[i]];
    }

    // 最终调用优先级队列：[访客自备] -> [官方高优先级多 Key 均衡轮询] -> [中转最低优先级兜底备选]
    const orderedKeys = [...userKeys, ...officialKeys, ...proxyKeys];

    const chartContext = buildChartContext(chart);
    const systemInstruction = `${SYSTEM_PROMPT}\n\n---\n\n以下是命主的完整命盘数据：\n\n${chartContext}`;

    // 转换成 Google Gemini 原生 contents 格式
    const contents = messages.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }));

    const basePayload = {
      system_instruction: {
        parts: [{ text: systemInstruction }]
      },
      contents: contents,
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 16384,
      }
    };

    // 智能级联轮询：先尝试官方 gemini-flash-lite-latest（12s 首包超时），全部失败再降级中转站 gemini-3.8-flash（25s 超时）
    let lastError = '';
    let response: Response | null = null;

    for (let i = 0; i < orderedKeys.length; i++) {
      const currentKey = orderedKeys[i];
      const baseUrl = getBaseUrlForKey(currentKey, cfEnv);
      const isProxyKey = currentKey.startsWith('sk-');
      const modelForKey = isProxyKey ? PROXY_FALLBACK_MODEL : TARGET_MODEL;
      const geminiUrl = `${baseUrl}/v1beta/models/${modelForKey}:streamGenerateContent?key=${currentKey}&alt=sse`;

      try {
        const res = await fetch(geminiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(basePayload),
          signal: AbortSignal.timeout(isProxyKey ? 25000 : 12000),
        });

        if (res.ok && res.body) {
          response = res;
          break; // 调用成功，立即跳出
        }

        const errText = await res.text();
        let errMsg = 'Gemini API 请求失败';
        try {
          const errJson = JSON.parse(errText);
          errMsg = errJson.error?.message || errMsg;
        } catch {}
        lastError = `[Key ${i + 1}/${orderedKeys.length} (${baseUrl}) 响应 ${res.status}]: ${errMsg}`;
        console.warn(`[Failover] Key ${i + 1} (${baseUrl}) 未成功 (${res.status})，准备自动切换备用账号通道...`);
      } catch (err: unknown) {
        lastError = `[Key ${i + 1}/${orderedKeys.length} (${baseUrl}) 异常]: ${err instanceof Error ? err.message : String(err)}`;
        console.warn(`[Failover] Key ${i + 1} (${baseUrl}) 请求异常，准备自动切换备用账号通道...`);
      }
    }

    if (!response || !response.body) {
      console.error('[Ziwei Interpret Exhausted]', lastError);
      return new Response(JSON.stringify({
        error: '当前推演服务繁忙，请稍后重试',
      }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 异步非阻塞上报预测调用量至全局统一 KV (shu 统计中心)
    try {
      const ctx = getRequestContext() as any;
      if (ctx?.ctx?.waitUntil) {
        ctx.ctx.waitUntil(trackPredictionUsage('ziwei'));
      } else if (ctx?.waitUntil) {
        ctx.waitUntil(trackPredictionUsage('ziwei'));
      } else {
        trackPredictionUsage('ziwei').catch(() => {});
      }
    } catch {
      trackPredictionUsage('ziwei').catch(() => {});
    }

    // 将 Gemini 的 SSE 流转为前端标准的 SSE 格式
    const encoder = new TextEncoder();
    const reader = response.body?.getReader();
    if (!reader) {
      return new Response('无法读取 Gemini 流', { status: 500 });
    }

    const readable = new ReadableStream({
      async start(controller) {
        const decoder = new TextDecoder();
        let buffer = '';

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith('data:')) continue;
              const jsonStr = trimmed.replace(/^data:\s*/, '');
              try {
                const chunk = JSON.parse(jsonStr);
                const parts = chunk.candidates?.[0]?.content?.parts;
                if (Array.isArray(parts)) {
                  for (const part of parts) {
                    if (part?.text && !part?.thought) {
                      const data = JSON.stringify({ delta: { text: part.text } });
                      controller.enqueue(encoder.encode(`data: ${data}\n\n`));
                    }
                  }
                }
              } catch {
                // skip
              }
            }
          }

          // 刷新末尾残余未换行的 SSE 行，防止截断丢字
          const remaining = buffer.trim();
          if (remaining.startsWith('data:')) {
            const jsonStr = remaining.replace(/^data:\s*/, '');
            if (jsonStr && jsonStr !== '[DONE]') {
              try {
                const chunk = JSON.parse(jsonStr);
                const parts = chunk.candidates?.[0]?.content?.parts;
                if (Array.isArray(parts)) {
                  for (const part of parts) {
                    if (part?.text && !part?.thought) {
                      const data = JSON.stringify({ delta: { text: part.text } });
                      controller.enqueue(encoder.encode(`data: ${data}\n\n`));
                    }
                  }
                }
              } catch {}
            }
          }
        } catch (err) {
          console.error('Gemini stream error:', err);
        } finally {
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        }
      }
    });

    return new Response(readable, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });

  } catch (err) {
    console.error('Interpret error:', err);
    const message = err instanceof Error ? err.message : '解读失败';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
