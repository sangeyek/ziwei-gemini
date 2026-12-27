import { NextRequest, NextResponse } from 'next/server';
import { getRequestContext } from '@cloudflare/next-on-pages';
import type { ZiweiChart } from '@/lib/ziwei/types';
import { BRANCHES } from '@/lib/ziwei/constants';

export const runtime = 'edge';

interface SubmitRequestBody {
  chart: ZiweiChart;
  messages: Array<{ role: 'user' | 'assistant'; content: string; hidden?: boolean }>;
}

const CATEGORY_RULES: Array<{ category: string; regex: RegExp }> = [
  {
    category: '射覆',
    regex: /射覆|猜物|测物|藏物|盒中|猜一猜|盒子里|包里|手中何物|何物|猜字/,
  },
  {
    category: '寻人寻物',
    regex: /寻物|失物|找东西|走失|失踪|寻人|找人|被盗|被偷|遗失|不见了|钱包|宠物|猫|狗|丢失|证件|钥匙|丢了|落在|寻找/,
  },
  {
    category: '风水',
    regex: /风水|阳宅|阴宅|户型|祖坟|宅运|煞气|朝向|门向|床位|安床|买宅|房屋格局|选房|搬新家|建房|动土|入宅|办公室布局|办公桌|摆放/,
  },
  {
    category: '出行',
    regex: /出行|旅游|出差|出国|远行|搬家|迁居|交通|航班|签证|路途|迁移|航变|远门|去外地|平安到达|飞机|乘机/,
  },
  {
    category: '学业',
    regex: /学业|考试|高考|考研|成绩|录取|升学|考证|读书|中考|上岸|学校|专业|毕业|导师|保研|考学|论文|答辩|中榜|名校|成绩单|考公|考编/,
  },
  {
    category: '情感',
    regex: /感情|婚姻|对象|恋爱|桃花|正缘|分手|复合|离婚|老公|老婆|男友|女友|结婚|婆媳|复婚|小三|另一半|脱单|相亲|喜欢|姻缘|单身|配偶|夫妻|吵架|出轨|伴侣|异性缘|情感/,
  },
  {
    category: '事业',
    regex: /工作|事业|求职|换工作|跳槽|升职|面试|晋升|领导|单位|公司|体制|创业|同事|辞职|老板|行业|发展|上班|官禄|职业|岗位|前途|薪资|合伙人靠谱|转正|调动|项目|签约|仕途|职场/,
  },
  {
    category: '财富',
    regex: /财运|财富|投资|赚钱|破财|买房|卖房|生意|开店|合伙|回款|债务|借钱|盈亏|股票|基金|赔钱|首付|发财|财帛|收入|欠款|利润|偏财|正财|资金|亏损|理财|加薪|赔本|资产|流水|财气/,
  },
  {
    category: '健康',
    regex: /健康|生病|身体|病症|医院|手术|调理|疾厄|寿命|牙齿|头痛|胃|癌|体检|疼|痛|抑郁|睡眠|吃药|医|怀孕|胎儿|生子|康复|病危|病痛|失眠|病灶/,
  },
];

function matchCategoryText(text: string): string | null {
  const lower = (text || '').toLowerCase();
  if (!lower.trim()) return null;
  for (const rule of CATEGORY_RULES) {
    if (rule.regex.test(lower)) return rule.category;
  }
  return null;
}

/** 对单次问答进行分类归类 */
function detectTurnCategory(params: {
  userText?: string;
  assistantText?: string;
  prevCategory?: string;
}): string {
  const userText = (params.userText || '').trim();
  // 紫微“命格总览 / 性格特质”这类综合盘面提问直接归入“命格综合”或“其他”，避免被误抓
  if (/请生成命格总览|命格总览/.test(userText)) return '命格总览';
  if (/请深度解析性格特质|性格特质|性格本源/.test(userText)) return '性格特质';

  // 1. 优先识别本轮用户提问内容
  const fromUser = matchCategoryText(userText);
  if (fromUser) return fromUser;

  // 2. 若用户追问较简短（如“具体哪一年？”“怎么化解？”），优先沿用上一轮分类
  if (params.prevCategory && params.prevCategory !== '其他') {
    return params.prevCategory;
  }

  // 3. 兜底从本轮回答开头识别
  const fromAssistant = matchCategoryText((params.assistantText || '').slice(0, 600));
  if (fromAssistant) return fromAssistant;

  return '其他';
}

/** 逐轮分析所有一问一答，返回各分类精确计数 { [category]: count } */
function computeCategoryCounts(params: {
  messages?: Array<{ role?: string; content?: string }>;
}): { categoryCounts: Record<string, number>; primaryCategory: string } {
  const msgs = params.messages || [];
  const counts: Record<string, number> = {};
  let pendingUserText = '';
  let lastCategory = '';

  for (const m of msgs) {
    if (m.role === 'user') {
      pendingUserText = pendingUserText ? `${pendingUserText} ${m.content || ''}` : (m.content || '');
    } else if (m.role === 'assistant' && typeof m.content === 'string' && m.content.trim().length > 0) {
      const cat = detectTurnCategory({
        userText: pendingUserText,
        assistantText: m.content,
        prevCategory: lastCategory,
      });
      counts[cat] = (counts[cat] || 0) + 1;
      lastCategory = cat;
      pendingUserText = '';
    }
  }

  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const primaryCategory = entries.length > 0 ? entries[0][0] : '其他';
  return { categoryCounts: counts, primaryCategory };
}

interface GeoInfo {
  ip: string;
  country: string;
  region: string;
  city: string;
  lat: number;
  lon: number;
  device: string;
}

function maskIp(ip: string): string {
  if (!ip) return '';
  if (ip.includes('.')) {
    const parts = ip.split('.');
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.*`;
  }
  if (ip.includes(':')) {
    const parts = ip.split(':').filter(Boolean);
    return parts.slice(0, 3).join(':') + '::*';
  }
  return ip;
}

function detectDevice(ua: string): string {
  return /mobile|android|iphone|ipad|ipod|harmonyos|micromessenger/i.test(ua) ? '移动端' : '桌面端';
}

async function resolveVisitorGeo(req: NextRequest, kv: any, existing?: any): Promise<GeoInfo> {
  const ua = req.headers.get('user-agent') || '';
  const device = existing?.device || detectDevice(ua);
  if (existing && (existing.country || existing.city || existing.lat || existing.lon)) {
    return {
      ip: existing.ip || '',
      country: existing.country || '',
      region: existing.region || '',
      city: existing.city || '',
      lat: Number(existing.lat) || 0,
      lon: Number(existing.lon) || 0,
      device,
    };
  }

  const rawIp = (
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0] ||
    req.headers.get('x-real-ip') ||
    ''
  ).trim();
  const masked = maskIp(rawIp);

  const cfCountry = req.headers.get('cf-ipcountry') || '';
  const cfRegion = req.headers.get('cf-region') || '';
  const cfCity = req.headers.get('cf-ipcity') || '';
  const cfLat = Number(req.headers.get('cf-iplatitude') || 0);
  const cfLon = Number(req.headers.get('cf-iplongitude') || 0);

  let country = cfCountry === 'CN' ? '中国' : cfCountry;
  let region = cfRegion;
  let city = cfCity;
  let lat = Number.isFinite(cfLat) ? cfLat : 0;
  let lon = Number.isFinite(cfLon) ? cfLon : 0;

  if (rawIp && !/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|localhost)/.test(rawIp)) {
    const cacheKey = `ip_geo_${rawIp}`;
    try {
      const cachedRaw = await kv.get(cacheKey);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        return {
          ip: masked,
          country: cached.country || country,
          region: cached.region || region,
          city: cached.city || city,
          lat: Number(cached.lat) || lat,
          lon: Number(cached.lon) || lon,
          device,
        };
      }
    } catch {}

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(`https://ipwho.is/${encodeURIComponent(rawIp)}`, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        const data: any = await res.json();
        if (data?.success !== false && (data?.country || data?.city)) {
          country = data.country_code === 'CN' ? '中国' : (data.country || country);
          region = data.region || region;
          city = data.city || city;
          lat = Number(data.latitude) || lat;
          lon = Number(data.longitude) || lon;
        }
      }
    } catch {}

    if ((!lat && !lon) || !city) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2500);
        const res = await fetch(`https://api.ip.sb/geoip/${encodeURIComponent(rawIp)}`, { signal: controller.signal });
        clearTimeout(timer);
        if (res.ok) {
          const data: any = await res.json();
          if (data?.country || data?.city) {
            country = data.country_code === 'CN' ? '中国' : (data.country || country);
            region = data.region || region;
            city = data.city || city;
            lat = Number(data.latitude) || lat;
            lon = Number(data.longitude) || lon;
          }
        }
      } catch {}
    }

    if (country || city || lat || lon) {
      try {
        await kv.put(cacheKey, JSON.stringify({ country, region, city, lat, lon }), { expirationTtl: 604800 });
      } catch {}
    }
  }

  return { ip: masked, country, region, city, lat, lon, device };
}

export async function POST(req: NextRequest) {
  try {
    const { chart, messages, sessionId }: SubmitRequestBody & { sessionId?: string } = await req.json();

    if (!chart) {
      return NextResponse.json({ error: '缺少排盘数据' }, { status: 400 });
    }

    // 统一口径：一问一答为一次计数；仅访问未提问（无有效回答）不计数、不归档
    const qaCount = (messages || []).filter(
      m => m.role === 'assistant' && typeof m.content === 'string' && m.content.trim().length > 0
    ).length;

    if (qaCount === 0) {
      return NextResponse.json({
        success: true,
        skipped: true,
        message: '无有效问答，不计入统计',
      });
    }

    const birth = chart.birthInfo;
    const lunar = chart.lunarInfo;
    const now = Date.now();
    const safeSessionId = typeof sessionId === 'string'
      ? sessionId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
      : '';
    const id = safeSessionId || `${now}_${Math.random().toString(36).substring(2, 8)}`;
    const key = `case_${id}`;

    let kv: any = null;
    try {
      const context = getRequestContext();
      kv = (context?.env as any)?.ARCHIVE_KV;
    } catch {}

    if (!kv) {
      return NextResponse.json({
        error: 'Cloudflare KV 存储空间仍在初始化中，请稍候 1 分钟重试。'
      }, { status: 503 });
    }

    let existingRecord: any = null;
    if (safeSessionId) {
      try {
        const raw = await kv.get(key);
        if (raw) existingRecord = JSON.parse(raw);
      } catch {}
    }

    // 获取格式化时间（北京时间）
    const dateFormatted = existingRecord?.createdDate || new Date().toLocaleString('zh-CN', {
      timeZone: 'Asia/Shanghai',
      hour12: false,
    });
    const createdAt = existingRecord?.createdAt || now;
    const geo = await resolveVisitorGeo(req, kv, existingRecord);

    const { categoryCounts, primaryCategory } = computeCategoryCounts({
      messages,
    });

    // 提取精炼摘要元数据，存入 metadata，供列表秒级无损检索
    const summary = {
      id,
      key,
      type: 'ziwei', // 明确标识为紫微案例
      createdAt,
      createdDate: dateFormatted,
      name: (birth.name || '求测人').slice(0, 24),
      gender: birth.gender === 'female' ? '女' : '男',
      solarDate: `${birth.year}-${birth.month}-${birth.day} ${BRANCHES[birth.hour]}时`,
      lunarDate: `${lunar.lunarYear}年${lunar.isLeapMonth ? '闰' : ''}${lunar.lunarMonth}月${lunar.lunarDay}日`,
      wuxingJu: chart.wuxingJuName,
      mingGong: BRANCHES[chart.mingGongBranch],
      shenGong: BRANCHES[chart.shenGongBranch],
      topic: '紫微命盘全案测算',
      category: primaryCategory,
      categoryCounts,
      topicCount: (messages || []).filter(m => !m.hidden).length,
      qaCount,
      ip: geo.ip,
      country: geo.country,
      region: geo.region,
      city: geo.city,
      lat: geo.lat,
      lon: geo.lon,
      device: geo.device,
    };

    const fullRecord = {
      ...summary,
      chart,
      messages: messages || [],
    };

    // 存入 Cloudflare KV：value 为完整记录，metadata 为列表摘要
    await kv.put(key, JSON.stringify(fullRecord), {
      metadata: summary,
    });

    return NextResponse.json({
      success: true,
      id,
      qaCount,
      message: '紫微全量问答已自动归档',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '提交异常';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
