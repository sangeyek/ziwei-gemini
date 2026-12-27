'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import type { ZiweiChart, Palace, Star } from '@/lib/ziwei/types';
import { STEMS, SI_HUA_TABLE } from '@/lib/ziwei/constants';
import type { TimeView } from '@/components/chart/ChartBoard';
import { GEMINI_MODELS, DEFAULT_GEMINI_MODEL } from '@/lib/models';
import GeminiKeyModal from '@/components/GeminiKeyModal';

// ─── 类型 ────────────────────────────────────────────────
interface Message {
  role: 'user' | 'assistant';
  content: string;
  hidden?: boolean;
  feedback?: 'accurate' | 'inaccurate';
  feedbackAt?: string;
}

export interface FocusState {
  type: 'palace' | 'star' | 'sihua';
  label: string;
  palace?: Palace;
  star?: Star;
  siHua?: string;
}

// ─── 宫位职责说明 ─────────────────────────────────────────
const PALACE_ROLES: Record<string, string> = {
  '命宫': '自我、性格、先天格局',
  '兄弟宫': '兄弟关系、合伙人',
  '夫妻宫': '感情关系、婚姻状态',
  '子女宫': '子女缘分、下属关系',
  '财帛宫': '财运来源、收入方式',
  '疾厄宫': '身体健康、意外',
  '迁移宫': '外出机遇、人际格局',
  '交友宫': '朋友圈、贵人与小人',
  '官禄宫': '事业成就、社会地位',
  '田宅宫': '不动产、家庭环境',
  '福德宫': '精神享受、内心福分',
  '父母宫': '父母关系、文书契约',
};

// ─── Prompt 构造 ──────────────────────────────────────────
const TOPIC_PROMPTS: Record<string, string> = {
  overview: `请生成命格总览，按以下结构输出（每段标题用 **【标题】** 格式）：

**【一句话结论】**
用一句话概括命格核心定性。

**【核心判断】**
列出 3-5 条最重要的命盘特征，每条以"◎"开头。

**【命盘依据】**
说明上述判断的主要宫位依据，引用倪海夏体系解读。

**【风险提醒】**
列出 1-3 条需要注意的风险或功课，以"⚠"开头。

**【行动建议】**
给出 2-3 条具体可操作的建议，以"→"开头。

**【继续追问】**
给出 2-3 个推荐的追问问题。`,

  love: `请深度分析感情婚姻运，按以下结构输出：
**【一句话结论】** **【核心判断】** **【命盘依据】** **【风险提醒】** **【行动建议】** **【继续追问】**`,

  career: `请深度分析事业运，按以下结构输出：
**【一句话结论】** **【核心判断】** **【命盘依据】** **【风险提醒】** **【行动建议】** **【继续追问】**`,

  wealth: `请深度分析财运，按以下结构输出：
**【一句话结论】** **【核心判断】** **【命盘依据】** **【风险提醒】** **【行动建议】** **【继续追问】**`,

  health: `请分析健康运势，按以下结构输出：
**【一句话结论】** **【核心判断】** **【命盘依据】** **【风险提醒】** **【行动建议】** **【继续追问】**`,

  personality: `请深度解析性格特质，按以下结构输出：
**【一句话结论】** **【核心判断】** **【命盘依据】** **【风险提醒】** **【行动建议】** **【继续追问】**`,
};

const TOPICS = [
  { key: 'overview',     label: '命格总览' },
  { key: 'love',        label: '感情' },
  { key: 'career',      label: '事业' },
  { key: 'wealth',      label: '财运' },
  { key: 'health',      label: '健康' },
  { key: 'personality', label: '性格' },
] as const;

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

// ─── AI 内容渲染 ──────────────────────────────────────────
function AiContent({ text, streaming }: { text: string; streaming?: boolean }) {
  const lines = text.split('\n');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
      {lines.map((line, i) => {
        const sectionMatch = line.match(/^\*\*【(.+?)】\*\*$/);
        if (sectionMatch) {
          return (
            <div key={i} style={{ paddingTop: i === 0 ? 0 : '14px', paddingBottom: '4px' }}>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  color: 'var(--ac)',
                  letterSpacing: '0.04em',
                }}
              >
                【{sectionMatch[1]}】
              </span>
            </div>
          );
        }
        if (line.trim() === '') return <div key={i} style={{ height: '4px' }} />;
        const parts = line.split(/\*\*(.+?)\*\*/);
        return (
          <div key={i} style={{ fontSize: '13px', lineHeight: 1.7, color: 'var(--tx-2)' }}>
            {parts.map((part, j) =>
              j % 2 === 0
                ? part
                : <strong key={j} style={{ fontWeight: 500, color: 'var(--tx-0)' }}>{part}</strong>
            )}
          </div>
        );
      })}
      {streaming && (
        <span
          style={{
            display: 'inline-block',
            width: '7px',
            height: '13px',
            background: 'var(--ac)',
            opacity: 0.5,
            borderRadius: '2px',
            animation: 'pulse 1s ease-in-out infinite',
            verticalAlign: 'middle',
            marginLeft: '2px',
          }}
        />
      )}
    </div>
  );
}

// ─── 主组件 ──────────────────────────────────────────────
interface InsightPanelProps {
  chart: ZiweiChart;
  view: TimeView;
  liunianYear: number;
  focus?: FocusState | null;
  onClearFocus?: () => void;
  onMessagesChange?: (messages: Message[]) => void;
}

export default function InsightPanel({ chart, view, liunianYear, focus, onClearFocus, onMessagesChange }: InsightPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTopic, setActiveTopic] = useState<string>('overview');
  const [error, setError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [selectedModel, setSelectedModel] = useState<string>(DEFAULT_GEMINI_MODEL);
  const [isKeyModalOpen, setIsKeyModalOpen] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(false);

  useEffect(() => {
    const key = localStorage.getItem('user_gemini_api_key');
    setHasApiKey(!!key);
  }, []);

  const abortControllerRef = useRef<AbortController | null>(null);
  const lastRequestMessagesRef = useRef<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const sessionIdRef = useRef<string>(`${Date.now()}_${Math.random().toString(36).substring(2, 8)}`);

  useEffect(() => {
    sessionIdRef.current = `${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  }, [chart]);

  const autoArchiveConversation = useCallback((msgs: Message[]) => {
    if (!chart || !msgs.some(m => m.role === 'assistant' && m.content.trim())) return;
    fetch('/api/submit-case', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chart,
        messages: msgs,
        sessionId: sessionIdRef.current,
      }),
    }).catch(() => {});
  }, [chart]);
  const messagesRef = useRef<Message[]>([]);
  const loadingRef = useRef(false);
  const lastFocusKey = useRef<string>('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesRef.current = messages;
    onMessagesChange?.(messages);
  }, [messages, onMessagesChange]);
  useEffect(() => { loadingRef.current = loading; }, [loading]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, error, errorMessage]);

  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setLoading(false);
    loadingRef.current = false;
  }, []);

  const streamResponse = useCallback(async (apiMessages: { role: 'user' | 'assistant'; content: string }[]) => {
    setError(false);
    setErrorMessage('');
    lastRequestMessagesRef.current = apiMessages;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    let timedOut = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = setTimeout(() => {
      timedOut = true;
      abortController.abort();
    }, 45000);

    try {
      const res = await fetch('/api/interpret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chart, messages: apiMessages, model: selectedModel }),
        signal: abortController.signal,
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || '请求失败，请稍后重试');
      }
      if (!res.body) throw new Error('无响应流');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let assistantText = '';

      setMessages(prev => [...prev, { role: 'assistant', content: '' }]);

      while (true) {
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = setTimeout(() => {
            timedOut = true;
            abortController.abort();
          }, 45000);
        }
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        for (const line of chunk.split('\n')) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6);
          if (data === '[DONE]') break;
          try {
            const delta = JSON.parse(data).delta?.text ?? '';
            assistantText += delta;
            setMessages(prev => {
              const updated = [...prev];
              updated[updated.length - 1] = { role: 'assistant', content: assistantText };
              return updated;
            });
          } catch { /* skip */ }
        }
      }

      if (!assistantText.trim()) {
        setMessages(prev => (prev.length && prev[prev.length - 1].role === 'assistant' && !prev[prev.length - 1].content.trim()) ? prev.slice(0, -1) : prev);
        setError(true);
        setErrorMessage('模型未返回有效内容，调用失败，请尝试重新提问');
      } else {
        setMessages(prev => {
          autoArchiveConversation(prev);
          return prev;
        });
      }
    } catch (err: unknown) {
      setMessages(prev => (prev.length && prev[prev.length - 1].role === 'assistant' && !prev[prev.length - 1].content.trim()) ? prev.slice(0, -1) : prev);
      if (err instanceof Error && err.name === 'AbortError' && !timedOut) {
        return;
      }
      setError(true);
      if (timedOut) {
        setErrorMessage('模型思考超时（超过 45 秒未响应），调用失败，请尝试重新提问');
      } else {
        setErrorMessage(err instanceof Error ? `调用失败：${err.message}` : '调用失败，请尝试重新提问');
      }
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      setLoading(false);
      loadingRef.current = false;
      abortControllerRef.current = null;
    }
  }, [chart, selectedModel, autoArchiveConversation]);

  // 终止流式回答
  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setLoading(false);
    loadingRef.current = false;
  };

  const sendMessage = useCallback((text: string, hidden = false) => {
    if (!text.trim() || loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    const userMsg: Message = { role: 'user', content: text, hidden };
    const apiMessages = [...messagesRef.current, userMsg].map(m => ({ role: m.role, content: m.content }));
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    streamResponse(apiMessages);
  }, [streamResponse]);

  // 移除进入页面自动生成，改为由用户主动点击触发

  // 聚焦变化时仅记录当前聚焦状态，不自动抢跑消耗 token
  useEffect(() => {
    if (!focus) return;
    const key = JSON.stringify(focus);
    if (key === lastFocusKey.current) return;
    lastFocusKey.current = key;
  }, [focus]);

  const handleStartAnalysis = () => {
    if (loadingRef.current) return;
    if (focus) {
      let prompt = '';
      if (focus.type === 'palace' && focus.palace) {
        const p = focus.palace;
        const majorStars = p.stars.filter(s => s.type === 'major');
        const starDesc = majorStars.length > 0
          ? majorStars.map(s => `${s.name}${s.siHua ? '化' + s.siHua : ''}`).join('、')
          : '空宫（借对宫）';
        const role = PALACE_ROLES[p.name] ?? '';
        prompt = `请重点分析【${p.name}】（主管：${role}），主星：${starDesc}，按结构输出：
**【一句话结论】** **【核心判断】** **【命盘依据】** **【风险提醒】** **【行动建议】** **【继续追问】**`;
      } else if (focus.type === 'star' && focus.star && focus.palace) {
        prompt = `请分析【${focus.star.name}】星落于【${focus.palace.name}】${focus.star.siHua ? '化' + focus.star.siHua : ''}的影响，按结构输出：
**【一句话结论】** **【核心判断】** **【命盘依据】** **【风险提醒】** **【行动建议】** **【继续追问】**`;
      } else if (focus.type === 'sihua' && focus.star && focus.siHua) {
        const palaceOfStar = chart.palaces.find(p => p.stars.some(s => s.name === focus.star!.name));
        const viewLabel = view === 'daxian' ? '大限' : '流年';
        prompt = `请分析【${viewLabel}${focus.star.name}化${focus.siHua}】落于【${palaceOfStar?.name ?? ''}】的飞化影响，按结构输出：
**【一句话结论】** **【核心判断】** **【命盘依据】** **【风险提醒】** **【行动建议】** **【继续追问】**`;
      }
      if (prompt) {
        sendMessage(prompt, false);
        return;
      }
    }
    sendMessage(TOPIC_PROMPTS[activeTopic] || TOPIC_PROMPTS.overview, false);
  };

  const handleTopicClick = (key: string) => {
    if (loadingRef.current) return;
    setActiveTopic(key);
    sendMessage(TOPIC_PROMPTS[key], false);
  };

  const handleRetry = () => {
    setError(false);
    sendMessage(TOPIC_PROMPTS[activeTopic], false);
  };

  // 当前聚焦面包屑
  const getFocusLabel = () => {
    if (!focus) return null;
    if (focus.type === 'palace') return focus.palace?.name;
    if (focus.type === 'star') return `${focus.star?.name} · ${focus.palace?.name}`;
    if (focus.type === 'sihua') return `${focus.star?.name} 化${focus.siHua}`;
    return null;
  };

  const focusLabel = getFocusLabel();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>

      {/* 聚焦面包屑 */}
      {focusLabel && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 16px',
            background: 'var(--ac-bg)',
            border: '1px solid var(--ac-bdr)',
            borderRadius: 'var(--r-sm)',
            marginBottom: '10px',
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: '12px', color: 'var(--ac)', fontWeight: 500 }}>
            当前聚焦：{focusLabel}
          </span>
          <button
            onClick={onClearFocus}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--ac)',
              fontSize: '16px',
              padding: '0 4px',
              opacity: 0.6,
              lineHeight: 1,
            }}
          >
            ×
          </button>
        </div>
      )}

      {/* 模型选择与操作区 */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '10px',
          padding: '6px 10px',
          background: 'var(--bg-sub, #f8fafc)',
          borderRadius: '8px',
          border: '1px solid var(--bdr-light, #e2e8f0)',
          flexShrink: 0,
          gap: '8px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            fontSize: '11px',
            color: 'var(--tx-3, #64748b)',
            background: 'rgba(0,0,0,0.03)',
            padding: '3px 8px',
            borderRadius: '12px',
            userSelect: 'none',
          }}
          title="多账号与多模型级联自动容灾保障中"
        >
          <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} />
          <span>全速推演中</span>
        </div>

        <div style={{ display: 'flex', gap: '6px' }}>
          {loading ? (
            <button
              onClick={stopGeneration}
              style={{
                fontSize: '12px',
                padding: '5px 12px',
                borderRadius: '6px',
                border: '1px solid #f87171',
                background: '#fef2f2',
                color: '#dc2626',
                cursor: 'pointer',
                fontWeight: 500,
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <span>⏹</span> 停止生成
            </button>
          ) : (
            <button
              onClick={handleStartAnalysis}
              style={{
                fontSize: '12px',
                padding: '5px 14px',
                borderRadius: '6px',
                border: 'none',
                background: 'var(--tx-0, #0f172a)',
                color: 'white',
                cursor: 'pointer',
                fontWeight: 500,
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
              }}
            >
              <span>✦</span> 开始解读
            </button>
          )}
        </div>
      </div>

      {/* 主题按钮区 */}
      <div
        style={{
          display: 'flex',
          gap: '6px',
          flexWrap: 'wrap',
          marginBottom: '12px',
          flexShrink: 0,
        }}
      >
        {TOPICS.map(t => {
          const isActive = activeTopic === t.key && !focus;
          return (
            <button
              key={t.key}
              onClick={() => handleTopicClick(t.key)}
              disabled={loading}
              style={{
                padding: '6px 13px',
                borderRadius: 'var(--r-pill)',
                fontSize: '12px',
                fontWeight: isActive ? 500 : 400,
                color: isActive ? 'var(--ac)' : 'var(--tx-3)',
                background: isActive ? 'var(--ac-bg)' : 'white',
                border: `1px solid ${isActive ? 'var(--ac-bdr)' : 'var(--bdr-med)'}`,
                cursor: loading ? 'not-allowed' : 'pointer',
                opacity: loading ? 0.5 : 1,
                transition: 'all 0.15s',
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 消息区 */}
      <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px', minHeight: 0 }}>

        {/* 空态 */}
        {messages.length === 0 && !loading && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              textAlign: 'center',
              gap: '12px',
              color: 'var(--tx-3)',
              padding: '20px',
            }}
          >
            <div style={{ fontSize: '32px', opacity: 0.25 }}>☯</div>
            <p style={{ fontSize: '13px', lineHeight: 1.6, color: 'var(--tx-2)' }}>
              命盘排定完成！<br />
              请在上方选定 <strong>AI 模型</strong>，点击 <strong>【✦ 开始解读】</strong> 或直接选择下方主题进行分析。
            </p>
          </div>
        )}

        {/* 加载中（空消息状态） */}
        {loading && messages.every(m => m.hidden || m.role === 'user') && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--tx-3)', fontSize: '13px' }}>
            <div
              style={{
                width: '14px', height: '14px',
                border: '2px solid var(--bdr-med)',
                borderTopColor: 'var(--ac)',
                borderRadius: '50%',
                animation: 'spin 0.8s linear infinite',
                flexShrink: 0,
              }}
            />
            正在分析命盘数据…
          </div>
        )}

        {/* 错误态 */}
        {error && (
          <div
            style={{
              padding: '16px',
              borderRadius: 'var(--r-md)',
              border: '1px solid #fecaca',
              background: '#fef2f2',
            }}
          >
            <p style={{ fontSize: '13px', color: '#991b1b', marginBottom: '8px', fontWeight: 500 }}>
              {errorMessage || '分析暂时不可用，网络异常或服务繁忙。'}
            </p>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={handleRetry}
                style={{
                  fontSize: '12px',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: 'none',
                  background: '#b91c1c',
                  color: 'white',
                  cursor: 'pointer',
                }}
              >
                重试
              </button>
            </div>
          </div>
        )}

        {/* 消息列表：现代对话流（左大师、右求测人） */}
        {messages.map((msg, i) => {
          if (msg.role === 'user') {
            return (
              <div
                key={i}
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  alignItems: 'flex-start',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', maxWidth: '82%' }}>
                  <div style={{ fontSize: '11px', color: '#8c8275', marginBottom: '4px', letterSpacing: '0.04em' }}>
                    {chart.birthInfo.name || '求测人'}
                  </div>
                  <div
                    style={{
                      background: '#fbf0ee',
                      border: '1px solid rgba(139, 58, 43, 0.25)',
                      color: '#1a1918',
                      padding: '10px 14px',
                      borderRadius: '16px 4px 16px 16px',
                      fontSize: '13px',
                      lineHeight: 1.6,
                      boxShadow: '0 1px 4px rgba(0,0,0,0.03)',
                      wordBreak: 'break-word',
                    }}
                  >
                    {cleanZiweiUserContent(msg.content)}
                  </div>
                </div>
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    background: '#f0eae1',
                    color: '#6d665e',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '14px',
                    flexShrink: 0,
                    border: '1px solid #d4cbbe',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                  }}
                >
                  👤
                </div>
              </div>
            );
          }

          const isLast = i === messages.length - 1;
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                justifyContent: 'flex-start',
                alignItems: 'flex-start',
                gap: '10px',
              }}
            >
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: '#8b3a2b',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '14px',
                  flexShrink: 0,
                  boxShadow: '0 2px 6px rgba(139, 58, 43, 0.25)',
                }}
              >
                ☯
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', maxWidth: '85%' }}>
                <div style={{ fontSize: '11px', color: '#8c8275', marginBottom: '4px', letterSpacing: '0.04em' }}>
                  紫微大师 · 倪海夏体系
                </div>
                <div
                  style={{
                    background: '#ffffff',
                    border: '1px solid #e6dfd3',
                    color: '#242220',
                    padding: '14px 18px',
                    borderRadius: '4px 16px 16px 16px',
                    fontSize: '13px',
                    lineHeight: 1.75,
                    boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
                    wordBreak: 'break-word',
                  }}
                >
                  <AiContent text={msg.content} streaming={loading && isLast} />
                </div>
              </div>
            </div>
          );
        })}

        {/* 多轮追问等待首包时的思考中占位气泡 */}
        {loading && messages.length > 0 && messages[messages.length - 1]?.role === 'user' && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-start',
              alignItems: 'flex-start',
              gap: '10px',
            }}
          >
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                background: '#8b3a2b',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '14px',
                flexShrink: 0,
                boxShadow: '0 2px 6px rgba(139, 58, 43, 0.25)',
              }}
            >
              ☯
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', maxWidth: '85%' }}>
              <div style={{ fontSize: '11px', color: '#8c8275', marginBottom: '4px', letterSpacing: '0.04em' }}>
                紫微大师 · 倪海夏体系
              </div>
              <div
                style={{
                  background: '#ffffff',
                  border: '1px solid #e6dfd3',
                  color: '#6d665e',
                  padding: '12px 16px',
                  borderRadius: '4px 16px 16px 16px',
                  fontSize: '13px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
                }}
              >
                <span style={{ display: 'inline-block', width: '12px', height: '12px', border: '2px solid #8b3a2b', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite', flexShrink: 0 }} />
                <span>已收到您的提问，模型正在思考推演中，请稍候…</span>
              </div>
            </div>
          </div>
        )}

        {error && errorMessage && (
          <div style={{ background: '#fff1f0', border: '1px solid #ffa39e', color: '#cf1322', padding: '12px 14px', borderRadius: '8px', fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
            <span>⚠️ {errorMessage}</span>
            {lastRequestMessagesRef.current.length > 0 && !loading && (
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  loadingRef.current = true;
                  streamResponse(lastRequestMessagesRef.current);
                }}
                style={{
                  padding: '4px 12px',
                  borderRadius: '6px',
                  border: '1px solid #ff7875',
                  background: '#ffffff',
                  color: '#cf1322',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                🔄 重新提问
              </button>
            )}
          </div>
        )}
      </div>

      {/* 追问输入区 */}
      <div
        style={{
          flexShrink: 0,
          paddingTop: '12px',
          borderTop: '1px solid var(--bdr)',
          marginTop: '12px',
        }}
      >
        {/* 推荐问题 */}
        {!loading && messages.length > 0 && (
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
            {['今年财运如何？', '感情何时到来？', '当前大限重点？'].map(q => (
              <button
                key={q}
                onClick={() => { setInput(q); }}
                style={{
                  fontSize: '11px',
                  padding: '4px 10px',
                  borderRadius: 'var(--r-pill)',
                  border: '1px solid var(--bdr-med)',
                  background: 'white',
                  color: 'var(--tx-3)',
                  cursor: 'pointer',
                  transition: 'border-color 0.12s',
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--ac-bdr)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--bdr-med)'; }}
              >
                {q}
              </button>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', gap: '8px' }}>
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage(input)}
            placeholder="继续追问，如：今年适合换工作吗？"
            disabled={loading}
            className="input-base"
            style={{ fontSize: '13px' }}
          />
          {loading ? (
            <button
              type="button"
              onClick={handleStop}
              style={{
                flexShrink: 0,
                padding: '0 16px',
                borderRadius: 'var(--r-sm)',
                border: 'none',
                background: '#d46b08',
                color: '#fff',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                boxShadow: '0 2px 6px rgba(212, 107, 8, 0.25)',
              }}
              title="终止当前回答，可以立即输入新的问题"
            >
              <span style={{ fontSize: '11px' }}>⏹</span>
              <span>终止回答</span>
            </button>
          ) : (
            <button
              onClick={() => sendMessage(input)}
              disabled={!input.trim()}
              style={{
                flexShrink: 0,
                padding: '10px 16px',
                borderRadius: 'var(--r-sm)',
                border: 'none',
                background: !input.trim() ? 'var(--bg-2)' : '#8b3a2b',
                color: !input.trim() ? 'var(--tx-3)' : 'white',
                fontSize: '13px',
                fontWeight: 600,
                cursor: !input.trim() ? 'not-allowed' : 'pointer',
                transition: 'all 0.15s',
              }}
            >
              发送
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

