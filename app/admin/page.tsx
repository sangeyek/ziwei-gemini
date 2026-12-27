'use client';
import { useState, useEffect, useCallback } from 'react';
import { downloadZiweiHtmlReport } from '@/lib/exportHtml';
import type { ZiweiChart } from '@/lib/ziwei/types';

interface RecordSummary {
  id: string;
  key: string;
  createdAt: number;
  createdDate: string;
  name: string;
  gender: string;
  solarDate: string;
  lunarDate: string;
  wuxingJu: string;
  mingGong: string;
  shenGong: string;
  topicCount: number;
}

interface FullRecord extends RecordSummary {
  chart: ZiweiChart;
  messages: Array<{ role: 'user' | 'assistant'; content: string; hidden?: boolean }>;
}

export default function AdminPage() {
  const [token, setToken] = useState<string | null>(null);
  const [usernameInput, setUsernameInput] = useState('sanye');
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [records, setRecords] = useState<RecordSummary[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // 详情抽屉
  const [selectedRecord, setSelectedRecord] = useState<FullRecord | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');

  // 初始化检查登录
  useEffect(() => {
    const savedToken = sessionStorage.getItem('ziwei_admin_token');
    if (savedToken) {
      setToken(savedToken);
    }
  }, []);

  // 获取归档列表
  const fetchRecords = useCallback(async (authToken: string) => {
    setLoadingList(true);
    setListError('');
    try {
      const res = await fetch('/api/admin/records', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        sessionStorage.removeItem('ziwei_admin_token');
        setToken(null);
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '获取记录失败');
      setRecords(data.records || []);
    } catch (err: unknown) {
      setListError(err instanceof Error ? err.message : '加载失败');
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      fetchRecords(token);
    }
  }, [token, fetchRecords]);

  // 处理登录
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError('');
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: usernameInput, password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '登录失败');

      sessionStorage.setItem('ziwei_admin_token', data.token);
      setToken(data.token);
    } catch (err: unknown) {
      setLoginError(err instanceof Error ? err.message : '登录错误');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('ziwei_admin_token');
    setToken(null);
    setRecords([]);
    setSelectedRecord(null);
  };

  // 查看详情
  const handleViewDetail = async (id: string) => {
    if (!token) return;
    setLoadingDetail(true);
    setDetailError('');
    try {
      const res = await fetch(`/api/admin/records/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '获取详情失败');
      setSelectedRecord(data.record);
    } catch (err: unknown) {
      setDetailError(err instanceof Error ? err.message : '读取详情失败');
    } finally {
      setLoadingDetail(false);
    }
  };

  // 删除记录
  const handleDelete = async (id: string, name: string) => {
    if (!token) return;
    if (!window.confirm(`确定要删除【${name}】的排盘归档记录吗？`)) return;

    try {
      const res = await fetch(`/api/admin/records/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('删除失败');
      setRecords(prev => prev.filter(r => r.id !== id));
      if (selectedRecord?.id === id) setSelectedRecord(null);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : '删除出错');
    }
  };

  // 搜索过滤
  const filteredRecords = records.filter(r => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      (r.name || '').toLowerCase().includes(term) ||
      (r.solarDate || '').toLowerCase().includes(term) ||
      (r.lunarDate || '').toLowerCase().includes(term) ||
      (r.wuxingJu || '').toLowerCase().includes(term) ||
      (r.createdDate || '').toLowerCase().includes(term)
    );
  });

  // ════════════ 未登录界面 ════════════
  if (!token) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#fcfbf8',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px',
          fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '380px',
            background: '#ffffff',
            borderRadius: '12px',
            border: '1px solid #e6dfd3',
            boxShadow: '0 10px 25px rgba(0,0,0,0.05)',
            padding: '32px 28px',
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: '24px' }}>
            <div style={{ fontSize: '32px', marginBottom: '8px' }}>☯</div>
            <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#242220', margin: '0 0 6px' }}>
              紫微斗数 · 作者控制台
            </h2>
            <p style={{ fontSize: '12px', color: '#8c8275', margin: 0 }}>
              输入作者管理密码以查看全案归档
            </p>
          </div>

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#554f47', marginBottom: '6px' }}>
                管理用户名
              </label>
              <input
                type="text"
                value={usernameInput}
                onChange={e => setUsernameInput(e.target.value)}
                required
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '6px',
                  border: '1px solid #d4cbbe',
                  fontSize: '14px',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#554f47', marginBottom: '6px' }}>
                访问密码
              </label>
              <input
                type="password"
                value={passwordInput}
                onChange={e => setPasswordInput(e.target.value)}
                placeholder="请输入密码"
                required
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '6px',
                  border: '1px solid #d4cbbe',
                  fontSize: '14px',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {loginError && (
              <div
                style={{
                  background: '#fff1f0',
                  border: '1px solid #ffa39e',
                  color: '#cf1322',
                  padding: '8px 12px',
                  borderRadius: '6px',
                  fontSize: '12px',
                }}
              >
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              style={{
                marginTop: '6px',
                padding: '10px',
                borderRadius: '6px',
                background: '#8b3a2b',
                color: '#fff',
                border: 'none',
                fontSize: '14px',
                fontWeight: 600,
                cursor: loggingIn ? 'not-allowed' : 'pointer',
                opacity: loggingIn ? 0.7 : 1,
              }}
            >
              {loggingIn ? '验证中...' : '进入管理后台'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ════════════ 已登录管理后台 ════════════
  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#f8f7f4',
        color: '#242220',
        fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif',
      }}
    >
      {/* 顶栏 */}
      <header
        style={{
          background: '#ffffff',
          borderBottom: '1px solid #e6dfd3',
          padding: '0 24px',
          height: '60px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          position: 'sticky',
          top: 0,
          zIndex: 40,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '20px' }}>☯</span>
          <h1 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: '#1a1918' }}>
            紫微斗数 · 作者全案归档工作台
          </h1>
          <span
            style={{
              fontSize: '11px',
              background: '#fdf3f2',
              color: '#8b3a2b',
              padding: '2px 8px',
              borderRadius: '12px',
              fontWeight: 600,
            }}
          >
            作者专区
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            onClick={() => token && fetchRecords(token)}
            style={{
              padding: '6px 12px',
              borderRadius: '6px',
              border: '1px solid #d4cbbe',
              background: '#fff',
              fontSize: '12px',
              cursor: 'pointer',
            }}
          >
            🔄 刷新列表
          </button>
          <a
            href="/chart"
            target="_blank"
            style={{
              padding: '6px 12px',
              borderRadius: '6px',
              border: '1px solid #d4cbbe',
              background: '#fff',
              color: '#554f47',
              fontSize: '12px',
              textDecoration: 'none',
            }}
          >
            去排盘首页 ↗
          </a>
          <button
            onClick={handleLogout}
            style={{
              padding: '6px 12px',
              borderRadius: '6px',
              border: '1px solid #ffa39e',
              background: '#fff1f0',
              color: '#cf1322',
              fontSize: '12px',
              cursor: 'pointer',
            }}
          >
            退出登录
          </button>
        </div>
      </header>

      {/* 主体容器 */}
      <main style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px' }}>
        {/* 数据总览卡片 */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '16px',
            marginBottom: '20px',
          }}
        >
          <div
            style={{
              background: '#fff',
              padding: '16px 20px',
              borderRadius: '8px',
              border: '1px solid #e6dfd3',
            }}
          >
            <div style={{ fontSize: '12px', color: '#8c8275' }}>累计归档案例</div>
            <div style={{ fontSize: '24px', fontWeight: 700, color: '#8b3a2b', marginTop: '4px' }}>
              {records.length} <span style={{ fontSize: '13px', fontWeight: 'normal' }}>例</span>
            </div>
          </div>
          <div
            style={{
              background: '#fff',
              padding: '16px 20px',
              borderRadius: '8px',
              border: '1px solid #e6dfd3',
            }}
          >
            <div style={{ fontSize: '12px', color: '#8c8275' }}>存储驱动</div>
            <div style={{ fontSize: '15px', fontWeight: 600, color: '#0958d9', marginTop: '8px' }}>
              Cloudflare KV 全球分布式
            </div>
          </div>
          <div
            style={{
              background: '#fff',
              padding: '16px 20px',
              borderRadius: '8px',
              border: '1px solid #e6dfd3',
            }}
          >
            <div style={{ fontSize: '12px', color: '#8c8275' }}>知识库状态</div>
            <div style={{ fontSize: '15px', fontWeight: 600, color: '#237804', marginTop: '8px' }}>
              实时在线同步
            </div>
          </div>
        </div>

        {/* 列表工具栏 */}
        <div
          style={{
            background: '#fff',
            borderRadius: '8px 8px 0 0',
            border: '1px solid #e6dfd3',
            borderBottom: 'none',
            padding: '14px 18px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ fontSize: '14px', fontWeight: 600, color: '#242220' }}>
            归档案例清单 ({filteredRecords.length})
          </div>
          <input
            type="text"
            placeholder="按姓名 / 生辰 / 局数搜索..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            style={{
              width: '260px',
              padding: '6px 12px',
              fontSize: '12px',
              borderRadius: '6px',
              border: '1px solid #d4cbbe',
              outline: 'none',
            }}
          />
        </div>

        {/* 错误提示 */}
        {listError && (
          <div
            style={{
              background: '#fff1f0',
              border: '1px solid #ffa39e',
              color: '#cf1322',
              padding: '12px 18px',
              fontSize: '13px',
            }}
          >
            {listError}
          </div>
        )}

        {/* 案例列表表格 */}
        <div
          style={{
            background: '#fff',
            borderRadius: '0 0 8px 8px',
            border: '1px solid #e6dfd3',
            overflowX: 'auto',
          }}
        >
          {loadingList ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#8c8275', fontSize: '13px' }}>
              正在加载归档案例数据...
            </div>
          ) : filteredRecords.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '50px 20px', color: '#8c8275', fontSize: '13px' }}>
              暂未发现已推送的排盘案例。您可以在排盘页面测算后，点击右上角【💌 推送给作者】测试提交。
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#faf9f5', borderBottom: '1px solid #e6dfd3', color: '#6d665e' }}>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>提交时间</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>求测姓名</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>性别</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>公历生辰</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>农历生辰</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>命身宫 / 五行局</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>问答数</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600, textAlign: 'right' }}>操作</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map(item => (
                  <tr
                    key={item.id}
                    style={{
                      borderBottom: '1px solid #f0eae1',
                      transition: 'background 0.12s',
                    }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = '#fcfbfa'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = '#ffffff'; }}
                  >
                    <td style={{ padding: '12px 16px', color: '#8c8275', fontSize: '12px' }}>
                      {item.createdDate || '-'}
                    </td>
                    <td style={{ padding: '12px 16px', fontWeight: 600, color: '#1a1918' }}>
                      {item.name || '求测人'}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span
                        style={{
                          fontSize: '11px',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: item.gender === '女' ? '#fff0f6' : '#e6f4ff',
                          color: item.gender === '女' ? '#c41d7f' : '#0958d9',
                        }}
                      >
                        {item.gender === '女' ? '坤造' : '乾造'}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', color: '#554f47' }}>{item.solarDate}</td>
                    <td style={{ padding: '12px 16px', color: '#554f47' }}>{item.lunarDate}</td>
                    <td style={{ padding: '12px 16px', color: '#554f47' }}>
                      {item.mingGong ? `命${item.mingGong} / 身${item.shenGong} · ${item.wuxingJu}` : '-'}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span
                        style={{
                          fontSize: '11px',
                          padding: '2px 8px',
                          borderRadius: '10px',
                          background: '#f5f2ea',
                          color: '#8b3a2b',
                          fontWeight: 600,
                        }}
                      >
                        {item.topicCount || 0} 轮
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '8px' }}>
                        <button
                          onClick={() => handleViewDetail(item.id)}
                          style={{
                            padding: '4px 10px',
                            borderRadius: '4px',
                            border: '1px solid #8b3a2b',
                            background: '#fff',
                            color: '#8b3a2b',
                            fontSize: '12px',
                            cursor: 'pointer',
                          }}
                        >
                          查看全案详情
                        </button>
                        <button
                          onClick={() => handleDelete(item.id, item.name)}
                          style={{
                            padding: '4px 8px',
                            borderRadius: '4px',
                            border: '1px solid #ffa39e',
                            background: '#fff',
                            color: '#cf1322',
                            fontSize: '12px',
                            cursor: 'pointer',
                          }}
                        >
                          删除
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>

      {/* ════════════ 详情模态抽屉 ════════════ */}
      {selectedRecord && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.45)',
            backdropFilter: 'blur(3px)',
            zIndex: 100,
            display: 'flex',
            justifyContent: 'flex-end',
          }}
          onClick={e => {
            if (e.target === e.currentTarget) setSelectedRecord(null);
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '860px',
              background: '#ffffff',
              height: '100%',
              overflowY: 'auto',
              boxShadow: '-10px 0 25px rgba(0,0,0,0.1)',
              display: 'flex',
              flexDirection: 'column',
              animation: 'slideInRight 0.25s ease-out',
            }}
          >
            {/* 抽屉头部 */}
            <div
              style={{
                padding: '16px 24px',
                borderBottom: '1px solid #e6dfd3',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: '#faf9f5',
                position: 'sticky',
                top: 0,
                zIndex: 10,
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#1a1918' }}>
                  【{selectedRecord.name}】排盘与全案问答归档详情
                </h3>
                <div style={{ fontSize: '11px', color: '#8c8275', marginTop: '2px' }}>
                  提交归档时间: {selectedRecord.createdDate} &nbsp;|&nbsp; ID: {selectedRecord.id}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  onClick={() => downloadZiweiHtmlReport(selectedRecord.chart, selectedRecord.messages)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '6px',
                    border: '1px solid #8b3a2b',
                    background: '#8b3a2b',
                    color: '#fff',
                    fontSize: '12px',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  📥 导出为独立 HTML 文件
                </button>
                <button
                  onClick={() => setSelectedRecord(null)}
                  style={{
                    background: 'none',
                    border: 'none',
                    fontSize: '22px',
                    color: '#8c8275',
                    cursor: 'pointer',
                    padding: '0 4px',
                  }}
                >
                  ×
                </button>
              </div>
            </div>

            {/* 抽屉内容区 */}
            <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* 求测人档案卡片 */}
              <div
                style={{
                  background: '#fcfbf8',
                  border: '1px solid #e6dfd3',
                  borderRadius: '8px',
                  padding: '16px',
                }}
              >
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#8b3a2b', marginBottom: '12px' }}>
                  求测人基本信息
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px 16px', fontSize: '13px' }}>
                  <div>姓名：<strong>{selectedRecord.name}</strong></div>
                  <div>性别：<strong>{selectedRecord.gender === '女' ? '坤造 (女命)' : '乾造 (男命)'}</strong></div>
                  <div>阳历生辰：<strong>{selectedRecord.solarDate}</strong></div>
                  <div>阴历生辰：<strong>{selectedRecord.lunarDate}</strong></div>
                  <div>五行局：<strong>{selectedRecord.wuxingJu}</strong></div>
                  <div>命身宫：<strong>命在{selectedRecord.mingGong} / 身在{selectedRecord.shenGong}</strong></div>
                </div>
              </div>

              {/* 问答对话历史 */}
              <div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#8b3a2b', marginBottom: '12px' }}>
                  全案问答与深度解读对话流 ({selectedRecord.messages.length})
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {selectedRecord.messages.map((msg, i) => (
                    <div
                      key={i}
                      style={{
                        border: '1px solid #e6dfd3',
                        borderRadius: '8px',
                        overflow: 'hidden',
                        background: msg.role === 'user' ? '#f0f5fa' : '#ffffff',
                        borderLeft: msg.role === 'user' ? '4px solid #0958d9' : '4px solid #8b3a2b',
                      }}
                    >
                      <div
                        style={{
                          padding: '8px 14px',
                          background: msg.role === 'user' ? '#e6f0fa' : '#fbf0ee',
                          fontSize: '12px',
                          fontWeight: 600,
                          color: msg.role === 'user' ? '#0958d9' : '#8b3a2b',
                          display: 'flex',
                          justifyContent: 'space-between',
                        }}
                      >
                        <span>{msg.role === 'user' ? '🙋‍♂️ 求测人提问' : '📜 倪海夏大师深度解读'}</span>
                        <span>#{i + 1}</span>
                      </div>
                      <div
                        style={{
                          padding: '14px',
                          fontSize: '13px',
                          lineHeight: 1.7,
                          color: '#242220',
                          whiteSpace: 'pre-wrap',
                        }}
                      >
                        {msg.content}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
