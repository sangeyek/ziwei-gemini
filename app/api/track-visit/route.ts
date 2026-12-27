import { NextRequest, NextResponse } from 'next/server';
import { getRequestContext } from '@cloudflare/next-on-pages';

export const runtime = 'edge';

const PROVINCE_MAP: Record<string, string> = {
  guangdong: '广东', beijing: '北京', shanghai: '上海', zhejiang: '浙江',
  jiangsu: '江苏', shandong: '山东', sichuan: '四川', hubei: '湖北',
  henan: '河南', hunan: '湖南', hebei: '河北', shaanxi: '陕西',
  fujian: '福建', anhui: '安徽', chongqing: '重庆', liaoning: '辽宁',
  yunnan: '云南', jiangxi: '江西', guangxi: '广西', shanxi: '山西',
  'inner mongolia': '内蒙古', neimenggu: '内蒙古', guizhou: '贵州',
  xinjiang: '新疆', tianjin: '天津', heilongjiang: '黑龙江', jilin: '吉林',
  gansu: '甘肃', hainan: '海南', ningxia: '宁夏', qinghai: '青海',
  tibet: '西藏', xizang: '西藏', 'hong kong': '香港', macau: '澳门', taiwan: '台湾',
};

const CITY_EN_MAP: Record<string, string> = {
  beijing: '北京', shanghai: '上海', shenzhen: '深圳', guangzhou: '广州',
  hangzhou: '杭州', nanjing: '南京', suzhou: '苏州', chengdu: '成都',
  wuhan: '武汉', chongqing: '重庆', tianjin: '天津', xian: '西安',
  "xi'an": '西安', changsha: '长沙', zhengzhou: '郑州', jinan: '济南',
  qingdao: '青岛', xiamen: '厦门', fuzhou: '福州', hefei: '合肥',
  shenyang: '沈阳', dalian: '大连', kunming: '昆明', nanchang: '南昌',
  nanning: '南宁', taiyuan: '太原', harbin: '哈尔滨', changchun: '长春',
  dongguan: '东莞', foshan: '佛山', ningbo: '宁波', wuxi: '无锡',
  'hong kong': '香港', macau: '澳门', taipei: '台北',
};

const PROVINCE_COORDS: Record<string, [number, number]> = {
  '北京': [39.9042, 116.4074], '上海': [31.2304, 121.4737], '天津': [39.0842, 117.2009],
  '重庆': [29.5630, 106.5516], '广东': [23.1291, 113.2644], '深圳': [22.5431, 114.0579],
  '广州': [23.1291, 113.2644], '浙江': [30.2741, 120.1551], '杭州': [30.2741, 120.1551],
  '江苏': [32.0603, 118.7969], '南京': [32.0603, 118.7969], '四川': [30.5728, 104.0668],
  '成都': [30.5728, 104.0668], '湖北': [30.5928, 114.3055], '武汉': [30.5928, 114.3055],
  '山东': [36.6512, 117.1201], '福建': [26.0745, 119.2965], '陕西': [34.3416, 108.9398],
  '河南': [34.7466, 113.6253], '湖南': [28.2282, 112.9388], '安徽': [31.8612, 117.2830],
  '河北': [38.0428, 114.5149], '辽宁': [41.8057, 123.4315], '云南': [25.0406, 102.7123],
  '江西': [28.6820, 115.8579], '广西': [22.8170, 108.3665], '山西': [37.8706, 112.5489],
  '内蒙古': [40.8427, 111.7500], '贵州': [26.6470, 106.6302], '新疆': [43.8256, 87.6168],
  '黑龙江': [45.8038, 126.5350], '吉林': [43.8868, 125.3245], '甘肃': [36.0611, 103.8343],
  '海南': [20.0440, 110.1999], '宁夏': [38.4872, 106.2309], '青海': [36.6171, 101.7782],
  '西藏': [29.6441, 91.1145], '香港': [22.3193, 114.1694], '澳门': [22.1987, 113.5439],
  '台湾': [25.0330, 121.5654],
};

function normalizeRegion(raw: string): string {
  if (!raw) return '未知地区';
  const clean = raw.trim().toLowerCase();
  for (const [k, v] of Object.entries(PROVINCE_MAP)) {
    if (clean === k || clean.includes(k)) return v;
  }
  for (const prov of Object.keys(PROVINCE_COORDS)) {
    if (raw.includes(prov)) return prov;
  }
  return raw.replace(/省|市|壮族自治区|回族自治区|维吾尔自治区|特别行政区|自治区/g, '').trim() || raw;
}

function normalizeCity(raw: string): string {
  if (!raw) return '未知城市';
  const clean = raw.trim().toLowerCase();
  if (CITY_EN_MAP[clean]) return CITY_EN_MAP[clean];
  return raw.replace(/市$/g, '').trim() || raw;
}

function normalizeIsp(raw: string): string {
  if (!raw) return '未知网络';
  const low = raw.toLowerCase();
  if (low.includes('telecom') || low.includes('chinanet') || low.includes('电信')) return '中国电信';
  if (low.includes('unicom') || low.includes('cnc') || low.includes('联通')) return '中国联通';
  if (low.includes('mobile') || low.includes('cmcc') || low.includes('cmnet') || low.includes('移动')) return '中国移动';
  if (low.includes('aliyun') || low.includes('alibaba')) return '阿里云';
  if (low.includes('tencent')) return '腾讯云';
  if (low.includes('cernet') || low.includes('edu')) return '中国教育网';
  if (low.includes('tietong')) return '中国铁通';
  if (low.includes('broadnet') || low.includes('广电')) return '中国广电';
  return raw.length > 26 ? `${raw.slice(0, 24)}...` : raw;
}

function maskIp(ip: string): string {
  if (!ip) return '未知 IP';
  if (ip.includes('.')) {
    const parts = ip.split('.');
    return parts.length === 4 ? `${parts[0]}.${parts[1]}.*.*` : ip;
  }
  if (ip.includes(':')) {
    const parts = ip.split(':').filter(Boolean);
    return parts.length >= 2 ? `${parts[0]}:${parts[1]}:****` : ip;
  }
  return ip;
}

interface GeoInfo {
  country: string;
  countryCode: string;
  region: string;
  city: string;
  lat: number;
  lon: number;
  isp: string;
  geoSource: string;
}

/** 严格基于真实访客 IP 地址查询地理位置（不使用 Cloudflare 机房节点位置） */
async function resolveGeoByIp(ip: string, kv: any): Promise<GeoInfo> {
  const isLocal = !ip || ip === '127.0.0.1' || ip === '::1' || ip.startsWith('192.168.') || ip.startsWith('10.');
  if (isLocal) {
    return {
      country: '本地开发',
      countryCode: 'LOCAL',
      region: '本地调试',
      city: 'Localhost',
      lat: 0,
      lon: 0,
      isp: '本地回环',
      geoSource: 'local',
    };
  }

  // 1. 检查 KV 缓存
  const cacheKey = `ip_geo_${ip}`;
  if (kv) {
    try {
      const cached = await kv.get(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && parsed.region && parsed.city) return parsed;
      }
    } catch {}
  }

  let resolved: GeoInfo | null = null;

  // 2. 主库：ipwho.is（支持 IPv4/IPv6、返回精准中文省份/城市/经纬度/ISP）
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?lang=zh-CN`, {
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const d = await res.json() as any;
      if (d && d.success !== false && (d.city || d.region || d.country)) {
        const cc = d.country_code || '';
        const region = normalizeRegion(d.region || d.country || '');
        const city = normalizeCity(d.city || region);
        const rawIsp = d.connection?.isp || d.connection?.org || '';
        resolved = {
          country: d.country || (cc === 'CN' ? '中国' : cc),
          countryCode: cc,
          region,
          city,
          lat: Number(d.latitude) || 0,
          lon: Number(d.longitude) || 0,
          isp: normalizeIsp(rawIsp),
          geoSource: 'ipwho.is',
        };
      }
    }
  } catch {}

  // 3. 备库：api.ip.sb
  if (!resolved) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2000);
      const res = await fetch(`https://api.ip.sb/geoip/${encodeURIComponent(ip)}`, {
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.ok) {
        const d = await res.json() as any;
        if (d && (d.city || d.region || d.country)) {
          const cc = d.country_code || '';
          const region = normalizeRegion(d.region || d.country || '');
          const city = normalizeCity(d.city || region);
          const rawIsp = d.isp || d.organization || d.asn_organization || '';
          resolved = {
            country: cc === 'CN' ? '中国' : (d.country || cc),
            countryCode: cc,
            region,
            city,
            lat: Number(d.latitude) || 0,
            lon: Number(d.longitude) || 0,
            isp: normalizeIsp(rawIsp),
            geoSource: 'ip.sb',
          };
        }
      }
    } catch {}
  }

  // 4. 坐标补全
  if (resolved && (!resolved.lat || !resolved.lon)) {
    if (PROVINCE_COORDS[resolved.city]) {
      [resolved.lat, resolved.lon] = PROVINCE_COORDS[resolved.city];
    } else if (PROVINCE_COORDS[resolved.region]) {
      [resolved.lat, resolved.lon] = PROVINCE_COORDS[resolved.region];
    }
  }

  if (resolved) {
    if (kv) {
      try {
        await kv.put(cacheKey, JSON.stringify(resolved), { expirationTtl: 604800 });
      } catch {}
    }
    return resolved;
  }

  return {
    country: '未知国家',
    countryCode: 'UNKNOWN',
    region: '未知地区',
    city: '未知城市',
    lat: 0,
    lon: 0,
    isp: '未知网络',
    geoSource: 'fallback',
  };
}

export async function POST(req: NextRequest) {
  try {
    let kv: any = null;
    try {
      const context = getRequestContext() as any;
      kv = context?.env?.ARCHIVE_KV;
    } catch {}

    if (!kv) {
      return NextResponse.json({ success: true, localOnly: true });
    }

    // 提取真实访客公网 IP
    const ip = (
      req.headers.get('cf-connecting-ip') ||
      req.headers.get('x-real-ip') ||
      req.headers.get('x-forwarded-for')?.split(',')[0] ||
      ''
    ).trim();

    // 按真实 IP 查询访客归属地
    const geo = await resolveGeoByIp(ip, kv);

    const userAgent = req.headers.get('user-agent') || '';
    let device = 'Desktop';
    if (/iPad/i.test(userAgent)) device = 'Tablet (iPad)';
    else if (/iPhone/i.test(userAgent)) device = 'Mobile (iOS)';
    else if (/Android/i.test(userAgent)) device = 'Mobile (Android)';
    else if (/Macintosh|Mac OS/i.test(userAgent)) device = 'Desktop (Mac)';
    else if (/Windows/i.test(userAgent)) device = 'Desktop (Windows)';
    else if (/Linux/i.test(userAgent)) device = 'Desktop (Linux)';

    let browser = 'Chrome';
    if (/MicroMessenger/i.test(userAgent)) browser = '微信内嵌 (WeChat)';
    else if (/Edg/i.test(userAgent)) browser = 'Edge';
    else if (/Chrome/i.test(userAgent)) browser = 'Chrome';
    else if (/Safari/i.test(userAgent)) browser = 'Safari';
    else if (/Firefox/i.test(userAgent)) browser = 'Firefox';

    const now = new Date();
    const timeFormatted = now.toLocaleString('zh-CN', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const todayStr = timeFormatted.split(' ')[0].replace(/\//g, '-');

    const logEntry = {
      id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      timestamp: Date.now(),
      time: timeFormatted,
      platform: 'ziwei',
      platformName: '紫微斗数',
      ip: maskIp(ip),
      fullIp: ip,
      country: geo.country,
      countryCode: geo.countryCode,
      region: geo.region,
      city: geo.city,
      lat: geo.lat,
      lon: geo.lon,
      isp: geo.isp,
      geoSource: geo.geoSource,
      device,
      browser,
      path: '/',
    };

    // 使用纯净的 traffic_data_v2 键，100% 只记录真实 IP 访客
    const rawData = await kv.get('traffic_data_v2');
    let data: any = {};
    if (rawData) {
      try { data = JSON.parse(rawData); } catch {}
    }

    if (!data.totalPv) data.totalPv = 0;
    if (!data.totalUv) data.totalUv = 0;
    if (!data.qmPv) data.qmPv = 0;
    if (!data.ziweiPv) data.ziweiPv = 0;
    if (!data.daily) data.daily = {};
    if (!data.provinceStats) data.provinceStats = {};
    if (!data.cityStats) data.cityStats = {};
    if (!data.deviceStats) data.deviceStats = {};
    if (!data.recentLogs) data.recentLogs = [];
    if (!data.uvIpSet) data.uvIpSet = {};

    data.totalPv += 1;
    data.ziweiPv += 1;

    if (ip && !data.uvIpSet[ip]) {
      data.uvIpSet[ip] = todayStr;
      data.totalUv += 1;
    }

    if (!data.daily[todayStr]) {
      data.daily[todayStr] = { total: 0, qm: 0, ziwei: 0 };
    }
    data.daily[todayStr].total += 1;
    data.daily[todayStr].ziwei += 1;

    const regionLabel = geo.countryCode && !['CN', 'HK', 'MO', 'TW', 'LOCAL', 'UNKNOWN'].includes(geo.countryCode)
      ? `${geo.country}·${geo.region}`
      : geo.region;
    data.provinceStats[regionLabel] = (data.provinceStats[regionLabel] || 0) + 1;
    data.cityStats[geo.city] = (data.cityStats[geo.city] || 0) + 1;

    const deviceType = device.startsWith('Mobile') || device.startsWith('Tablet') ? 'Mobile' : 'Desktop';
    data.deviceStats[deviceType] = (data.deviceStats[deviceType] || 0) + 1;

    data.recentLogs.unshift(logEntry);
    if (data.recentLogs.length > 200) {
      data.recentLogs = data.recentLogs.slice(0, 200);
    }

    data.lastUpdated = timeFormatted;

    await kv.put('traffic_data_v2', JSON.stringify(data));

    return NextResponse.json({ success: true, id: logEntry.id, geo });
  } catch (err: unknown) {
    console.warn('[Track Visit Error]', err);
    return NextResponse.json({ success: false }, { status: 200 });
  }
}
