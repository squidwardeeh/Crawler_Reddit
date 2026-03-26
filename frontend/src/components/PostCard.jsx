export function StarButton({ postId, onToggle, starred }) {
  return (
    <button
      onClick={e => { e.stopPropagation(); onToggle(postId) }}
      title={starred ? '즐겨찾기 해제' : '즐겨찾기 추가'}
      style={{
        background: 'none', border: 'none',
        cursor: 'pointer', fontSize: 16,
        color: starred ? '#ff4500' : '#ccc',
        padding: '0 0 0 6px', lineHeight: 1,
      }}
    >
      {starred ? '★' : '☆'}
    </button>
  )
}

import React, { useState } from 'react'

function timeAgo(utc) {
  const diff = Math.floor(Date.now() / 1000 - utc)
  if (diff < 3600) return Math.floor(diff / 60) + '분 전'
  if (diff < 86400) return Math.floor(diff / 3600) + '시간 전'
  return Math.floor(diff / 86400) + '일 전'
}

function scoreColor(score) {
  if (score >= 1000) return '#ff4500'
  if (score >= 100) return '#ff6534'
  return '#878a8c'
}

export default function PostCard({ post, starred, onStarToggle }) {
  const [expanded, setExpanded] = useState(false)
  const hasBody = post.body_ko || post.body

  return (
    <div
      onClick={() => setExpanded(v => !v)}
      style={{
        background: 'var(--surface)',
        border: '1px solid ' + (expanded ? 'var(--accent)' : 'var(--border)'),
        borderRadius: 'var(--radius)',
        padding: '18px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        cursor: 'pointer',
        transition: 'border-color 0.15s, box-shadow 0.15s',
        boxShadow: expanded ? '0 2px 12px rgba(0,0,0,0.08)' : 'none',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span style={{
          background: 'var(--surface2)',
          color: 'var(--accent)',
          fontSize: 11, fontWeight: 600,
          padding: '2px 8px', borderRadius: 20,
        }}>
          r/{post.subreddit}
        </span>
        <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 'auto', display: 'flex', alignItems: 'center' }}>
          {timeAgo(post.created_utc)}
          <StarButton postId={post.id} starred={starred} onToggle={onStarToggle} />
        </span>
      </div>

      <div>
        <p style={{ fontWeight: 600, fontSize: 15, lineHeight: 1.45, marginBottom: 4 }}>
          {post.title_ko || post.title}
        </p>
        {post.title_ko && (
          <p style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.4 }}>
            {post.title}
          </p>
        )}
      </div>

      {hasBody && (
        <div>
          <p style={{
            fontSize: 13,
            color: 'var(--text)',
            lineHeight: 1.6,
            whiteSpace: 'pre-wrap',
            display: expanded ? 'block' : '-webkit-box',
            WebkitLineClamp: expanded ? 'unset' : 3,
            WebkitBoxOrient: 'vertical',
            overflow: expanded ? 'visible' : 'hidden',
          }}>
            {post.body_ko || post.body}
          </p>
          <p style={{ fontSize: 12, color: 'var(--accent)', marginTop: 4, userSelect: 'none' }}>
            {expanded ? '접기' : '더보기'}
          </p>
        </div>
      )}

      <div
        onClick={e => e.stopPropagation()}
        style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 4 }}
      >
        <span style={{ fontSize: 13, color: scoreColor(post.score), fontWeight: 600 }}>
          ▲ {post.score.toLocaleString()}
        </span>
        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          💬 {post.num_comments}
        </span>
        <a
          href={post.url}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            marginLeft: 'auto', fontSize: 12,
            color: 'var(--accent)', padding: '4px 10px',
            border: '1px solid var(--accent)', borderRadius: 6,
          }}
        >
          원문 보기 →
        </a>
      </div>
    </div>
  )
}