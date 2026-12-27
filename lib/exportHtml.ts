import type { ZiweiChart, Palace } from './ziwei/types';
import { STEMS, BRANCHES, SI_HUA_TABLE } from './ziwei/constants';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  hidden?: boolean;
}

// 4×4 网格位置映射（地支 → [row, col]，1-indexed）
const BRANCH_GRID_POS: Record<number, [number, number]> = {
  5: [1, 1], 6: [1, 2], 7: [1, 3], 8: [1, 4],
  4: [2, 1],                                    9: [2, 4],
  3: [3, 1],                                   10: [3, 4],
  2: [4, 1], 1: [4, 2], 0: [4, 3],            11: [4, 4],
};

const RENDER_ORDER = [5, 6, 7, 8, 9, 10, 11, 0, 1, 2, 3, 4];

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatMarkdownText(rawText: string): string {
  const lines = rawText.split('\n');
  const result: string[] = [];
  let inConclusion = false;
  let conclusionBuf: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = escapeHtml(rawLine.trim());

    if (!line) {
      if (inConclusion) {
        result.push(`<div class="highlight-conclusion">${conclusionBuf.join('<br>')}</div>`);
        conclusionBuf = [];
        inConclusion = false;
      }
      continue;
    }

    // 检测段落标题：**【某某标题】** 或 【某某标题】
    const headerMatch = line.match(/^(\*\*)?【(.+?)】(\*\*)?$/);
    if (headerMatch) {
      if (inConclusion) {
        result.push(`<div class="highlight-conclusion">${conclusionBuf.join('<br>')}</div>`);
        conclusionBuf = [];
        inConclusion = false;
      }
      const title = headerMatch[2];
      if (title.includes('一句话结论')) {
        inConclusion = true;
        conclusionBuf.push(`<strong>【${title}】</strong>`);
      } else {
        result.push(`<h3>【${title}】</h3>`);
      }
      continue;
    }

    // 格式化加粗 **text**
    let formatted = line.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

    if (inConclusion) {
      conclusionBuf.push(formatted);
      continue;
    }

    // 特殊列表符号美化
    if (formatted.startsWith('◎')) {
      result.push(`<p class="point-item point-focus">${formatted}</p>`);
    } else if (formatted.startsWith('⚠')) {
      result.push(`<p class="point-item point-warn">${formatted}</p>`);
    } else if (formatted.startsWith('→')) {
      result.push(`<p class="point-item point-action">${formatted}</p>`);
    } else {
      result.push(`<p>${formatted}</p>`);
    }
  }

  if (inConclusion && conclusionBuf.length > 0) {
    result.push(`<div class="highlight-conclusion">${conclusionBuf.join('<br>')}</div>`);
  }

  return result.join('\n');
}

function cleanZiweiUserContent(raw: string): string {
  if (raw.includes('请生成命格总览')) return '【命格总览】请大师为我深度解读命盘先天格局与命运总览。';
  if (raw.includes('请深度分析感情婚姻运')) return '【感情婚姻】请大师深入剖析我的正缘桃花与感情走势。';
  if (raw.includes('请深度分析事业运')) return '【事业格局】请大师为我指点职场发展、平台与事业晋升。';
  if (raw.includes('请深度分析财运')) return '【财运推演】请大师为我分析正偏财源、理财与进财时机。';
  if (raw.includes('请分析健康运势')) return '【健康提示】请大师结合疾厄宫与星曜为我分析健康隐患与调理。';
  if (raw.includes('请深度解析性格特质')) return '【性格本源】请大师解析我的心性本质与潜能特质。';
  if (raw.startsWith('请重点分析【')) {
    const m = raw.match(/请重点分析【(.*?)】/);
    if (m) return `请大师重点分析【${m[1]}】的宫位格局与星曜影响。`;
  }
  if (raw.startsWith('请分析【')) {
    const m = raw.match(/请分析【(.*?)】/);
    if (m) return `请大师深入分析【${m[1]}】的作用与影响。`;
  }
  return raw;
}

export function generateZiweiHtmlReport(chart: ZiweiChart, messages: Message[]): string {
  const palaceMap: Record<number, Palace> = {};
  chart.palaces.forEach(p => { palaceMap[p.branch] = p; });

  const birth = chart.birthInfo;
  const lunar = chart.lunarInfo;
  const currentDx = chart.daXians[chart.currentDaXianIndex];
  const yearSiHua = SI_HUA_TABLE[lunar.yearStem] || [];

  const userName = birth.name || '求测人';
  const genderText = birth.gender === 'female' ? '坤造 (女命)' : '乾造 (男命)';
  const solarDate = `${birth.year}年 ${birth.month}月 ${birth.day}日 ${BRANCHES[birth.hour]}时`;
  const lunarDate = `${lunar.lunarYear}年 ${lunar.isLeapMonth ? '闰' : ''}${lunar.lunarMonth}月 ${lunar.lunarDay}日 ${BRANCHES[birth.hour]}时`;
  const yearGanZhi = `${STEMS[lunar.yearStem]}${BRANCHES[lunar.yearBranch]}年`;
  const exportDate = new Date().toLocaleString('zh-CN', { hour12: false });

  // 12 宫网格 HTML
  const palacesHtml = RENDER_ORDER.map(branch => {
    const p = palaceMap[branch];
    if (!p) return '';
    const [row, col] = BRANCH_GRID_POS[branch];
    const ganzhi = `${STEMS[p.stem]}${BRANCHES[p.branch]}`;
    const majorStars = p.stars.filter(s => s.type === 'major');
    const luckyStars = p.stars.filter(s => s.type === 'lucky');
    const shaStars = p.stars.filter(s => s.type === 'sha');

    let boxClass = 'palace-box';
    if (p.isMingGong) boxClass += ' is-ming';
    if (p.isShenGong) boxClass += ' is-shen';

    const starsHtml: string[] = [];

    if (majorStars.length === 0) {
      starsHtml.push('<span class="star-empty">空宫</span>');
    } else {
      majorStars.forEach(s => {
        let sihuaBadge = '';
        if (s.siHua) {
          const cls = s.siHua === '禄' ? 'sihua-lu' : s.siHua === '权' ? 'sihua-quan' : s.siHua === '科' ? 'sihua-ke' : 'sihua-ji';
          sihuaBadge = `<span class="sihua ${cls}">${s.siHua}</span>`;
        }
        starsHtml.push(`
          <div class="star-item star-major">
            ${escapeHtml(s.name)}
            ${sihuaBadge}
          </div>
        `);
      });
    }

    const luckyHtml = luckyStars.map(s => {
      let sihuaBadge = '';
      if (s.siHua) {
        const cls = s.siHua === '禄' ? 'sihua-lu' : s.siHua === '权' ? 'sihua-quan' : s.siHua === '科' ? 'sihua-ke' : 'sihua-ji';
        sihuaBadge = `<span class="sihua ${cls}">${s.siHua}</span>`;
      }
      return `<span class="star-item star-lucky">${escapeHtml(s.name)}${sihuaBadge}</span>`;
    }).join(' ');

    const shaHtml = shaStars.map(s => `
      <span class="star-item star-sha">${escapeHtml(s.name)}</span>
    `).join(' ');

    return `
      <div class="${boxClass}" style="grid-row: ${row}; grid-column: ${col};">
        <div class="palace-header">
          <span class="palace-name">
            ${escapeHtml(p.name)}
            ${p.isMingGong ? '<span class="palace-badge badge-ming">命</span>' : ''}
            ${p.isShenGong ? '<span class="palace-badge badge-shen">身</span>' : ''}
          </span>
          <span class="palace-branch">${BRANCHES[p.branch]}</span>
        </div>
        <div class="palace-stars">
          ${starsHtml.join('\n')}
          ${luckyHtml ? `<div class="stars-lucky-wrap">${luckyHtml}</div>` : ''}
          ${shaHtml ? `<div class="stars-sha-wrap">${shaHtml}</div>` : ''}
        </div>
        <div class="palace-footer">
          <span class="palace-ganzhi">${ganzhi}</span>
          ${p.daXianAge ? `<span class="palace-daxian">${p.daXianAge[0]}–${p.daXianAge[1]}</span>` : ''}
        </div>
      </div>
    `;
  }).join('\n');

  // 中宫区域
  const centerHtml = `
    <div class="center-box">
      <div class="center-taiji">☯</div>
      <div class="center-title">紫 微 斗 数 · 本 命 盘</div>
      <div class="center-desc">
        <div><strong>命宫：</strong>${BRANCHES[chart.mingGongBranch]}宫 &nbsp;|&nbsp; <strong>身宫：</strong>${BRANCHES[chart.shenGongBranch]}宫</div>
        <div><strong>五行局：</strong>${escapeHtml(chart.wuxingJuName)} &nbsp;|&nbsp; <strong>虚岁：</strong>${chart.currentAge} 岁</div>
        <div>${yearGanZhi} &nbsp;·&nbsp; ${escapeHtml(chart.birthInfo.name ? chart.birthInfo.name : '求测人')}</div>
      </div>
      ${currentDx ? `
        <div class="center-daxian-badge">
          当前大限：<strong>${currentDx.startAge}–${currentDx.endAge}岁</strong> (${escapeHtml(currentDx.palaceName)})
        </div>
      ` : ''}
      <div class="center-sihua-table">
        <span><strong>${STEMS[lunar.yearStem]}干四化：</strong></span>
        <span>${escapeHtml(yearSiHua[0] || '')} <span class="sihua sihua-lu">禄</span></span>
        <span>${escapeHtml(yearSiHua[1] || '')} <span class="sihua sihua-quan">权</span></span>
        <span>${escapeHtml(yearSiHua[2] || '')} <span class="sihua sihua-ke">科</span></span>
        <span>${escapeHtml(yearSiHua[3] || '')} <span class="sihua sihua-ji">忌</span></span>
      </div>
    </div>
  `;

  // 问答对话列表（完整保留所有提问与解读）
  const visibleMessages = messages.filter(m => m.content && m.content.trim() !== '');
  let messagesHtml = '';
  if (visibleMessages.length === 0) {
    messagesHtml = `
      <div style="text-align: center; color: var(--text-light); padding: 30px; font-size: 13px;">
        暂未生成解读问答记录。请在网页端点击【开始解读】或向 AI 提问后再次导出。
      </div>
    `;
  } else {
    messagesHtml = visibleMessages.map((msg) => {
      const isUser = msg.role === 'user';
      if (isUser) {
        return `
          <div class="chat-row chat-right">
            <div class="bubble-wrap bubble-user-wrap">
              <span class="chat-name">${escapeHtml(userName)}</span>
              <div class="chat-bubble chat-bubble-user">
                ${escapeHtml(cleanZiweiUserContent(msg.content))}
              </div>
            </div>
            <div class="chat-avatar chat-avatar-user">👤</div>
          </div>
        `;
      }
      let feedbackHtml = '';
      if ((msg as any).feedback === 'accurate') {
        feedbackHtml = `
          <div class="chat-feedback feedback-accurate">
            <span>👍 求测人反馈：断语准确</span>
          </div>
        `;
      } else if ((msg as any).feedback === 'inaccurate') {
        feedbackHtml = `
          <div class="chat-feedback feedback-inaccurate">
            <span>👎 求测人反馈：断语不准 / 有偏差</span>
          </div>
        `;
      }

      return `
        <div class="chat-row chat-left">
          <div class="chat-avatar chat-avatar-master">☯</div>
          <div class="bubble-wrap bubble-master-wrap">
            <span class="chat-name">紫微大师 · 倪海夏体系</span>
            <div class="chat-bubble chat-bubble-master">
              ${formatMarkdownText(msg.content)}
              ${feedbackHtml}
            </div>
          </div>
        </div>
      `;
    }).join('\n');
  }

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>紫微斗数命盘与全案解读 - ${escapeHtml(userName)}</title>
  <style>
    :root {
      --bg: #fcfbf8;
      --bg-card: #ffffff;
      --bg-subtle: #f5f2ea;
      --border: #e6dfd3;
      --border-dark: #cfc5b4;
      --text-main: #242220;
      --text-muted: #6d665e;
      --text-light: #9c9387;
      
      --major-star: #1a1918;
      --minor-star: #4a5568;
      --sha-star: #9b2c2c;
      
      --lu: #237804;
      --lu-bg: #f6ffed;
      --lu-bdr: #b7eb8f;
      
      --quan: #0958d9;
      --quan-bg: #e6f4ff;
      --quan-bdr: #91caff;
      
      --ke: #ad6800;
      --ke-bg: #fffbe6;
      --ke-bdr: #ffe58f;
      
      --ji: #cf1322;
      --ji-bg: #fff1f0;
      --ji-bdr: #ffa39e;
      
      --accent: #8b3a2b;
      --accent-bg: #fbf0ee;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      background-color: var(--bg);
      color: var(--text-main);
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Serif SC", serif, sans-serif;
      line-height: 1.6;
      padding: 24px 16px 60px;
    }

    .report-container {
      max-width: 1040px;
      margin: 0 auto;
    }

    .report-header {
      text-align: center;
      margin-bottom: 24px;
      padding-bottom: 16px;
      border-bottom: 2px solid var(--border);
      position: relative;
    }
    .report-badge {
      display: inline-block;
      font-size: 11px;
      letter-spacing: 0.3em;
      text-transform: uppercase;
      color: var(--accent);
      background: var(--accent-bg);
      padding: 3px 12px;
      border-radius: 20px;
      margin-bottom: 8px;
      font-weight: 600;
    }
    .report-title {
      font-size: 24px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #1a1918;
    }
    .report-meta {
      font-size: 12px;
      color: var(--text-light);
      margin-top: 6px;
    }

    .no-print-bar {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      margin-bottom: 16px;
    }
    .btn {
      font-size: 13px;
      padding: 6px 14px;
      border-radius: 6px;
      cursor: pointer;
      border: 1px solid var(--border-dark);
      background: #fff;
      color: var(--text-main);
      transition: all 0.2s;
    }
    .btn:hover {
      background: var(--bg-subtle);
      border-color: var(--accent);
    }

    .section-card {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 20px;
      margin-bottom: 24px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.02);
    }
    .section-title {
      font-size: 16px;
      font-weight: 700;
      color: var(--accent);
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 16px;
      padding-bottom: 8px;
      border-bottom: 1px dashed var(--border);
    }
    .section-title::before {
      content: "";
      width: 4px;
      height: 16px;
      background: var(--accent);
      border-radius: 2px;
    }

    .info-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 14px 24px;
    }
    .info-item {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .info-label {
      font-size: 11px;
      color: var(--text-light);
    }
    .info-val {
      font-size: 14px;
      font-weight: 600;
      color: var(--text-main);
    }
    .info-val.tag {
      color: var(--accent);
    }

    .chart-wrapper {
      margin-bottom: 28px;
    }
    .ziwei-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      grid-template-rows: repeat(4, minmax(130px, auto));
      border: 2px solid var(--border-dark);
      border-radius: 8px;
      background: #fff;
      overflow: hidden;
      box-shadow: 0 4px 16px rgba(0,0,0,0.04);
    }
    .palace-box {
      border: 1px solid var(--border);
      padding: 10px 8px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      position: relative;
      background: #ffffff;
      min-height: 130px;
    }
    .palace-box.is-ming {
      background: #fffbf9;
      box-shadow: inset 0 0 0 1px var(--accent);
    }
    .palace-box.is-shen {
      background: #fbfcfe;
    }

    .palace-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
    }
    .palace-name {
      font-size: 13px;
      font-weight: 700;
      color: var(--text-main);
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .palace-badge {
      font-size: 9px;
      padding: 0 4px;
      border-radius: 3px;
      line-height: 16px;
      font-weight: normal;
    }
    .badge-ming { background: var(--accent); color: #fff; }
    .badge-shen { background: var(--quan); color: #fff; }
    .palace-branch {
      font-size: 11px;
      font-weight: 600;
      color: var(--text-light);
    }

    .palace-stars {
      display: flex;
      flex-direction: column;
      gap: 3px;
      margin: 4px 0 10px;
    }
    .star-item {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      font-size: 12px;
    }
    .star-major {
      font-weight: 700;
      color: var(--major-star);
      font-size: 13px;
    }
    .star-empty {
      font-size: 11px;
      color: var(--text-light);
      font-style: italic;
    }
    .stars-lucky-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 3px 6px;
      margin-top: 2px;
    }
    .star-lucky {
      color: var(--minor-star);
      font-size: 11px;
    }
    .stars-sha-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 3px 6px;
      margin-top: 2px;
    }
    .star-sha {
      color: var(--sha-star);
      font-size: 11px;
    }

    .sihua {
      font-size: 9px;
      font-weight: 700;
      padding: 0 3px;
      border-radius: 2px;
      display: inline-block;
      line-height: 14px;
    }
    .sihua-lu   { color: var(--lu);   background: var(--lu-bg);   border: 1px solid var(--lu-bdr); }
    .sihua-quan { color: var(--quan); background: var(--quan-bg); border: 1px solid var(--quan-bdr); }
    .sihua-ke   { color: var(--ke);   background: var(--ke-bg);   border: 1px solid var(--ke-bdr); }
    .sihua-ji   { color: var(--ji);   background: var(--ji-bg);   border: 1px solid var(--ji-bdr); }

    .palace-footer {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      font-size: 11px;
      color: var(--text-light);
      border-top: 1px dotted var(--border);
      padding-top: 4px;
      margin-top: auto;
    }
    .palace-ganzhi {
      font-weight: 600;
      color: var(--text-muted);
    }
    .palace-daxian {
      font-family: monospace;
      font-size: 10px;
    }

    .center-box {
      grid-column: 2 / 4;
      grid-row: 2 / 4;
      background: var(--bg-subtle);
      border: 1px solid var(--border-dark);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 16px;
      text-align: center;
      gap: 10px;
      position: relative;
    }
    .center-taiji {
      font-size: 32px;
      line-height: 1;
      opacity: 0.25;
      color: var(--accent);
    }
    .center-title {
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 0.15em;
      color: var(--text-main);
    }
    .center-desc {
      font-size: 11px;
      color: var(--text-muted);
      line-height: 1.8;
    }
    .center-daxian-badge {
      font-size: 11px;
      color: var(--accent);
      background: #fff;
      padding: 3px 10px;
      border-radius: 4px;
      border: 1px solid var(--border);
    }
    .center-sihua-table {
      font-size: 10px;
      color: var(--text-muted);
      background: #fff;
      padding: 6px 12px;
      border-radius: 6px;
      border: 1px solid var(--border);
      display: flex;
      gap: 8px;
    }

    .conversation-stream {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .chat-row {
      display: flex;
      align-items: flex-start;
      gap: 12px;
    }
    .chat-left {
      justify-content: flex-start;
    }
    .chat-right {
      justify-content: flex-end;
    }
    .chat-avatar {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 15px;
      flex-shrink: 0;
    }
    .chat-avatar-master {
      background: var(--accent);
      color: #fff;
      box-shadow: 0 2px 6px rgba(139,58,43,0.25);
    }
    .chat-avatar-user {
      background: #f0eae1;
      color: #6d665e;
      border: 1px solid var(--border-dark);
    }
    .bubble-wrap {
      display: flex;
      flex-direction: column;
      max-width: 82%;
    }
    .bubble-master-wrap {
      align-items: flex-start;
    }
    .bubble-user-wrap {
      align-items: flex-end;
    }
    .chat-name {
      font-size: 11px;
      color: var(--text-light);
      margin-bottom: 4px;
      letter-spacing: 0.04em;
    }
    .chat-bubble {
      font-size: 13.5px;
      line-height: 1.75;
      padding: 12px 16px;
      word-break: break-word;
    }
    .chat-bubble-master {
      background: #ffffff;
      border: 1px solid var(--border);
      border-radius: 4px 16px 16px 16px;
      color: var(--text-main);
      box-shadow: 0 2px 6px rgba(0,0,0,0.02);
    }
    .chat-bubble-user {
      background: #fbf0ee;
      border: 1px solid rgba(139, 58, 43, 0.25);
      border-radius: 16px 4px 16px 16px;
      color: var(--text-main);
      box-shadow: 0 1px 3px rgba(0,0,0,0.02);
    }
    .chat-bubble h3 {
      font-size: 14px;
      font-weight: 700;
      color: var(--accent);
      margin: 12px 0 6px;
      padding-bottom: 4px;
      border-bottom: 1px dashed var(--border);
    }
    .chat-bubble h3:first-child {
      margin-top: 0;
    }
    .chat-bubble p {
      margin-bottom: 8px;
    }
    .msg-body p:last-child {
      margin-bottom: 0;
    }
    .point-item {
      padding-left: 4px;
    }
    .point-focus {
      color: #242220;
    }
    .point-warn {
      color: #b91c1c;
    }
    .point-action {
      color: #1a56a8;
    }
    .highlight-conclusion {
      background: #fffbf0;
      border-left: 3px solid #d48806;
      padding: 8px 12px;
      margin-bottom: 12px;
      border-radius: 0 4px 4px 0;
      font-weight: 600;
    }
    .chat-feedback {
      margin-top: 10px;
      padding-top: 8px;
      border-top: 1px dashed var(--border);
      font-size: 11px;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .feedback-accurate {
      color: #389e0d;
    }
    .feedback-inaccurate {
      color: #cf1322;
    }

    @media print {
      body {
        background: #fff;
        padding: 0;
      }
      .no-print-bar {
        display: none !important;
      }
      .section-card {
        box-shadow: none;
        border: 1px solid #ccc;
        page-break-inside: avoid;
      }
      .chart-wrapper {
        page-break-inside: avoid;
      }
      .message-item {
        page-break-inside: avoid;
        margin-bottom: 16px;
      }
    }
  </style>
</head>
<body>

  <div class="report-container">
    
    <div class="no-print-bar">
      <button class="btn" onclick="window.print()">🖨️ 保存为 PDF / 打印</button>
    </div>

    <header class="report-header">
      <span class="report-badge">ZI WEI DOU SHU REPORT</span>
      <h1 class="report-title">紫微斗数命盘与全案深度解读档案</h1>
      <div class="report-meta">
        求测人: ${escapeHtml(userName)} &nbsp;|&nbsp; 导出时间: ${escapeHtml(exportDate)} &nbsp;|&nbsp; 解读体系: 倪海夏《天纪》· Gemini AI
      </div>
    </header>

    <!-- 第一部分：求测人基本信息 -->
    <section class="section-card">
      <div class="section-title">求测人基本信息</div>
      <div class="info-grid">
        <div class="info-item">
          <span class="info-label">求测姓名</span>
          <span class="info-val">${escapeHtml(userName)}</span>
        </div>
        <div class="info-item">
          <span class="info-label">性别造化</span>
          <span class="info-val tag">${genderText}</span>
        </div>
        <div class="info-item">
          <span class="info-label">公历生辰 (阳历)</span>
          <span class="info-val">${escapeHtml(solarDate)}</span>
        </div>
        <div class="info-item">
          <span class="info-label">农历生辰 (阴历)</span>
          <span class="info-val">${escapeHtml(lunarDate)}</span>
        </div>
        <div class="info-item">
          <span class="info-label">生年干支</span>
          <span class="info-val">${yearGanZhi}</span>
        </div>
        <div class="info-item">
          <span class="info-label">五行局命格</span>
          <span class="info-val tag">${escapeHtml(chart.wuxingJuName)}</span>
        </div>
        <div class="info-item">
          <span class="info-label">命宫 / 身宫</span>
          <span class="info-val">命在${BRANCHES[chart.mingGongBranch]}宫 / 身在${BRANCHES[chart.shenGongBranch]}宫</span>
        </div>
        <div class="info-item">
          <span class="info-label">当前大限</span>
          <span class="info-val">${currentDx ? `${currentDx.startAge}–${currentDx.endAge}岁 (${escapeHtml(currentDx.palaceName)})` : '未入大限'}</span>
        </div>
      </div>
    </section>

    <!-- 第二部分：紫微命盘十二宫排盘 -->
    <section class="section-card chart-wrapper">
      <div class="section-title">紫微斗数本命排盘 (十二宫全图)</div>
      <div class="ziwei-grid">
        ${palacesHtml}
        ${centerHtml}
      </div>
    </section>

    <!-- 第三部分：全案深度解读与问答录 -->
    <section class="section-card">
      <div class="section-title">全案问答与命盘深度解读录</div>
      <div class="conversation-stream">
        ${messagesHtml}
      </div>
    </section>

    <footer style="text-align: center; margin-top: 36px; color: var(--text-light); font-size: 11px;">
      <div>紫微斗数排盘与全案解读 · 由 Gemini AI 结合倪海夏《天纪》数理模型推演</div>
      <div style="margin-top: 4px;">本文件为纯本地离线单文件 HTML，可永久保存于手机或电脑本地随时查阅。</div>
    </footer>

  </div>

</body>
</html>
  `;
}

function formatTimestampForFilename(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day}-${hours}${minutes}${seconds}`;
}

export function downloadZiweiHtmlReport(chart: ZiweiChart, messages: Message[]): void {
  const htmlContent = generateZiweiHtmlReport(chart, messages);
  const userName = chart.birthInfo.name || '求测人';
  const fileName = `紫微命盘全案解读_${userName}_${formatTimestampForFilename()}.html`;

  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
