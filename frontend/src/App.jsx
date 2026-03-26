import React, { useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import PostCard, { StarButton } from './components/PostCard'

const API = '/api'

function useDebounce(value, delay) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}

export default function App() {
  const [posts, setPosts] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [subreddits, setSubreddits] = useState([])
  const [selectedSub, setSelectedSub] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(false)
  const [showSubModal, setShowSubModal] = useState(false)
  const [newSubInput, setNewSubInput] = useState('')
  const [subError, setSubError] = useState('')
  const [subAdding, setSubAdding] = useState(false)
  const [starredIds, setStarredIds] = useState(() => {
    try { return JSON.parse(localStorage.getItem('starred') || '[]') } catch { return [] }
  })
  const [showStarred, setShowStarred] = useState(false)
  const [sortBy, setSortBy] = useState('latest')
  const [sortDir, setSortDir] = useState('desc')
  const searchQuery = useDebounce(searchInput, 350)
  const isSearching = searchQuery.length > 0
  const perPage = 20

  const toggleStar = (id) => {
    setStarredIds(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
      localStorage.setItem('starred', JSON.stringify(next))
      axios.post(`${API}/starred`, { ids: next }).catch(() => {})
      return next
    })
  }

  const fetchStatus = async () => {
    try {
      const res = await axios.get(`${API}/status`)
      setStatus(res.data)
      setSubreddits(res.data.subreddits || [])
    } catch {}
  }

  const fetchPosts = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page, per_page: perPage }
      if (selectedSub) params.subreddit = selectedSub
      const res = await axios.get(`${API}/posts`, { params })
      setPosts(res.data.posts)
      setTotal(res.data.total)
      setTotalPages(res.data.total_pages)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [page, selectedSub])

  const searchPosts = useCallback(async () => {
    setLoading(true)
    try {
      const keywords = searchQuery.split('+').map(k => k.trim()).filter(Boolean)
      const params = { q: keywords.join('+') }
      if (selectedSub) params.subreddit = selectedSub
      const res = await axios.get(`${API}/posts/search`, { params })
      setPosts(res.data.posts)
      setTotal(res.data.total)
      setTotalPages(1)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [searchQuery, selectedSub])

  useEffect(() => { fetchStatus() }, [])
  useEffect(() => { setPage(1) }, [selectedSub, searchQuery])
  useEffect(() => {
    if (isSearching) searchPosts()
    else fetchPosts()
  }, [isSearching, fetchPosts, searchPosts])

  const handleManualFetch = async () => {
    setFetching(true)
    try {
      await axios.post(`${API}/fetch`)
      await fetchStatus()
      setPage(1)
      setSearchInput('')
      await fetchPosts()
    } catch {
      alert('수집 중 오류가 발생했습니다.')
    } finally {
      setFetching(false)
    }
  }

  const handleAddSubreddit = async () => {
    const name = newSubInput.trim().replace(/^r\//i, '')
    if (!name) return
    setSubAdding(true)
    setSubError('')
    try {
      const res = await axios.post(`${API}/subreddits`, { name })
      setSubreddits(res.data.subreddits)
      setNewSubInput('')
      setShowSubModal(false)
      await fetchStatus()
      await fetchPosts()
    } catch (e) {
      setSubError(e.response?.data?.error || '추가 실패. 서브레딧 이름을 확인해주세요.')
    } finally {
      setSubAdding(false)
    }
  }

  const handleDeleteSubreddit = async (name) => {
    if (!window.confirm(`r/${name} 을 목록에서 제거할까요?\n(수집된 게시물은 유지됩니다)`)) return
    try {
      const res = await axios.delete(`${API}/subreddits/${name}`)
      setSubreddits(res.data.subreddits)
      if (selectedSub === name) setSelectedSub('')
    } catch {
      alert('삭제 실패')
    }
  }

  const lastFetchedLabel = () => {
    if (!status?.last_fetched_at) return '아직 수집 전'
    const diff = Math.floor((Date.now() - new Date(status.last_fetched_at + 'Z')) / 60000)
    if (diff < 1) return '방금 전'
    if (diff < 60) return `${diff}분 전`
    return `${Math.floor(diff / 60)}시간 전`
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      {/* 상단 헤더 */}
      <header style={{
        background: 'var(--surface)',
        borderBottom: '1px solid var(--border)',
        padding: '0 24px',
        position: 'sticky', top: 0, zIndex: 100,
      }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', display: 'flex', alignItems: 'center', gap: 16, height: 60 }}>
          <span style={{ fontWeight: 700, fontSize: 17, color: 'var(--accent)', whiteSpace: 'nowrap' }}>
            Reddit 카드뉴스
          </span>
          <input
            type="text"
            placeholder="키워드 검색..."
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            style={{
              flex: 1, maxWidth: 400,
              background: 'var(--surface2)', border: '1px solid var(--border)',
              borderRadius: 8, padding: '7px 14px',
              color: 'var(--text)', fontSize: 14, outline: 'none',
            }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginLeft: 'auto', whiteSpace: 'nowrap' }}>
            <button
              onClick={() => setShowStarred(v => !v)}
              style={{
                background: showStarred ? '#ff4500' : 'var(--surface2)',
                color: showStarred ? '#fff' : 'var(--text-muted)',
                border: '1px solid ' + (showStarred ? '#ff4500' : 'var(--border)'),
                borderRadius: 7, padding: '6px 14px',
                fontSize: 13, cursor: 'pointer', fontWeight: showStarred ? 700 : 400,
              }}
            >
              ★ 즐겨찾기 {starredIds.length > 0 ? '(' + starredIds.length + ')' : ''}
            </button>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>업데이트 {lastFetchedLabel()}</span>
            <button
              onClick={handleManualFetch} disabled={fetching}
              style={{
                background: fetching ? 'var(--surface2)' : 'var(--accent)',
                color: fetching ? 'var(--text-muted)' : '#fff',
                border: 'none', borderRadius: 7, padding: '6px 16px',
                fontSize: 13, cursor: fetching ? 'not-allowed' : 'pointer', fontWeight: 700,
              }}
            >{fetching ? '수집 중...' : '수집하기'}</button>
          </div>
        </div>
      </header>

      {/* 서브레딧 탭 바 */}
      <div style={{
        background: 'var(--surface)',
        borderBottom: '2px solid var(--border)',
        padding: '0 24px',
        position: 'sticky', top: 60, zIndex: 99,
      }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', display: 'flex', alignItems: 'center', gap: 0 }}>
          {/* 전체 탭 */}
          <button
            onClick={() => setSelectedSub('')}
            style={mainTabStyle(selectedSub === '')}
          >
            전체
          </button>

          {/* 서브레딧 탭들 */}
          {subreddits.map(sub => (
            <div key={sub} style={{ display: 'flex', alignItems: 'stretch', position: 'relative' }}>
              <button
                onClick={() => setSelectedSub(sub)}
                style={mainTabStyle(selectedSub === sub)}
              >
                r/{sub}
              </button>
              <button
                onClick={() => handleDeleteSubreddit(sub)}
                title="제거"
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  fontSize: 10,
                  cursor: 'pointer',
                  padding: '0 6px 0 0',
                  marginLeft: -8,
                  alignSelf: 'center',
                  lineHeight: 1,
                  opacity: 0.6,
                }}
                onMouseEnter={e => e.currentTarget.style.opacity = 1}
                onMouseLeave={e => e.currentTarget.style.opacity = 0.6}
              >✕</button>
            </div>
          ))}

          {/* 추가 버튼 */}
          <button
            onClick={() => { setShowSubModal(true); setSubError(''); setNewSubInput('') }}
            style={{
              background: 'none', border: 'none',
              color: 'var(--text-muted)',
              fontSize: 13, cursor: 'pointer',
              padding: '0 14px', height: 44,
              display: 'flex', alignItems: 'center', gap: 4,
              borderBottom: '2px solid transparent',
              marginBottom: -2,
            }}
          >
            <span style={{ fontSize: 16, lineHeight: 1 }}>+</span> 추가
          </button>
        </div>
      </div>

      {/* 서브레딧 추가 모달 */}
      {showSubModal && (
        <div onClick={() => setShowSubModal(false)} style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.25)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200,
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            background: 'var(--surface)', borderRadius: 12,
            padding: '28px 32px', width: 380,
            border: '1px solid var(--border)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
          }}>
            <p style={{ fontWeight: 700, fontSize: 16, marginBottom: 6 }}>서브레딧 추가</p>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 18 }}>
              추가하면 즉시 게시물을 수집합니다.
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <span style={{
                  position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)',
                  fontSize: 13, color: 'var(--text-muted)', pointerEvents: 'none',
                }}>r/</span>
                <input
                  autoFocus
                  value={newSubInput}
                  onChange={e => { setNewSubInput(e.target.value); setSubError('') }}
                  onKeyDown={e => e.key === 'Enter' && handleAddSubreddit()}
                  placeholder="SaaS"
                  style={{
                    width: '100%', padding: '8px 10px 8px 28px',
                    background: 'var(--surface2)',
                    border: '1px solid ' + (subError ? 'var(--orange)' : 'var(--border)'),
                    borderRadius: 7, color: 'var(--text)', fontSize: 14, outline: 'none',
                  }}
                />
              </div>
              <button
                onClick={handleAddSubreddit}
                disabled={subAdding || !newSubInput.trim()}
                style={{
                  background: 'var(--accent)', color: '#fff',
                  border: 'none', borderRadius: 7, padding: '8px 18px',
                  fontSize: 14, cursor: subAdding ? 'wait' : 'pointer', fontWeight: 700,
                  opacity: !newSubInput.trim() ? 0.5 : 1,
                }}
              >{subAdding ? '추가 중...' : '추가'}</button>
            </div>
            {subError && <p style={{ fontSize: 12, color: 'var(--orange)', marginTop: 8 }}>{subError}</p>}
            <button
              onClick={() => setShowSubModal(false)}
              style={{ marginTop: 16, background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 13, cursor: 'pointer', padding: 0 }}
            >닫기</button>
          </div>
        </div>
      )}

      {/* 메인 콘텐츠 */}
      <main style={{ maxWidth: 1100, margin: '0 auto', padding: '24px 24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 20, gap: 8 }}>
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            {isSearching ? `"${searchQuery}" 검색 결과 ${total}건` : `총 ${total}개 게시물`}
          </span>
        </div>

        {/* 정렬 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>정렬:</span>
          {[['latest', '최신순'], ['score', '좋아요'], ['num_comments', '댓글수']].map(([val, label]) => (
            <button
              key={val}
              onClick={() => {
                if (sortBy === val) setSortDir(d => d === 'desc' ? 'asc' : 'desc')
                else { setSortBy(val); setSortDir('desc') }
              }}
              style={{
                background: sortBy === val ? 'var(--accent)' : 'var(--surface2)',
                color: sortBy === val ? '#fff' : 'var(--text-muted)',
                border: '1px solid ' + (sortBy === val ? 'var(--accent)' : 'var(--border)'),
                borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer',
              }}
            >
              {label} {sortBy === val ? (sortDir === 'desc' ? '↓' : '↑') : ''}
            </button>
          ))}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '80px 0' }}>불러오는 중...</div>
        ) : posts.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '80px 0' }}>
            {isSearching ? '검색 결과가 없습니다.' : '게시물이 없습니다. "지금 수집" 버튼을 눌러보세요.'}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
            {[...posts].filter(p => !showStarred || starredIds.includes(p.id)).sort((a, b) => {
              const key = sortBy === 'latest' ? 'created_utc' : sortBy
              return sortDir === 'desc' ? b[key] - a[key] : a[key] - b[key]
            }).map(post => <PostCard key={post.id} post={post} starred={starredIds.includes(post.id)} onStarToggle={toggleStar} />)}
          </div>
        )}

        {!isSearching && totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 40 }}>
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} style={pageBtn(page > 1)}>이전</button>
            <span style={{ padding: '6px 14px', fontSize: 13, color: 'var(--text-muted)' }}>{page} / {totalPages}</span>
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} style={pageBtn(page < totalPages)}>다음</button>
          </div>
        )}
      </main>
    </div>
  )
}

function mainTabStyle(active) {
  return {
    background: 'none',
    border: 'none',
    borderBottom: active ? '2px solid var(--accent)' : '2px solid transparent',
    color: active ? 'var(--accent)' : 'var(--text-muted)',
    fontWeight: active ? 700 : 400,
    fontSize: 14,
    padding: '0 18px',
    height: 44,
    cursor: 'pointer',
    marginBottom: -2,
    whiteSpace: 'nowrap',
    transition: 'color 0.15s',
  }
}

function pageBtn(enabled) {
  return {
    background: enabled ? 'var(--surface2)' : 'var(--surface)',
    color: enabled ? 'var(--text)' : 'var(--text-muted)',
    border: '1px solid var(--border)', borderRadius: 7,
    padding: '6px 16px', fontSize: 13, cursor: enabled ? 'pointer' : 'not-allowed',
  }
}
