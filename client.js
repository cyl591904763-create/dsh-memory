/**
 * 长期记忆面板 —— 本插件的浏览器半边。
 *
 * 一个 `sidebar.footer.action` 条目（设置按钮旁边的那一排）：「记忆」触发器，
 * 点开后是一个贴着触发器上方的固定浮层，用来查看 / 新增 / 删除记忆，
 * 以及编辑「用户画像」。数据通过同源路由 `/api/dsh-memory` 向宿主读写，
 * 与 `memory_*` 工具共享同一份存储和同一套校验。
 *
 * @module @local/dsh-memory/client
 */

window.__ModuleLoader__.load({
  id: '@local/dsh-memory',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    const NAMESPACE = 'dsh-memory'
    const ROUTE = '/api/dsh-memory'
    const PANEL_MAX_WIDTH = 380
    const PANEL_MAX_HEIGHT = 520
    /** 面板版本标记，显示在面板底部，方便确认新代码是否已加载。 */
    const PANEL_VERSION = 'v2'

    /** 基线词典；其余语言回退英文。 */
    const DICTS = {
      zh: {
        'trigger.label': '记忆',
        'panel.title': '长期记忆',
        'panel.close': '关闭',
        'panel.refresh': '刷新',
        'panel.loading': '正在读取…',
        'panel.empty': '还没有保存任何记忆。让助手「记住」某件事，或在这里手动添加。',
        'panel.readFailed': '读取失败：',
        'panel.savedHint': '数据只保存在本机，不会上传。',
        'panel.autoHint': '对话里明确说「记住…」会自动收录（句首 / 冒号后 / 句尾「请记住这个」）；助手也会把新观察到的性格、偏好与边界沉淀下来。',
        'profile.title': '用户画像',
        'profile.placeholder': '例如：常用中文交流；偏好简洁给结论；在做鸿蒙端侧开发。',
        'profile.save': '保存画像',
        'profile.saving': '保存中…',
        'profile.clear': '清空',
        'profile.updated': '更新于',
        'profile.unsaved': '有未保存的修改',
        'memory.title': '记忆条目',
        'memory.search': '筛选已有记忆',
        'memory.addPlaceholder': '要记住的内容，例如「周末更愿意处理文档类任务」',
        'memory.add': '添加',
        'memory.adding': '添加中…',
        'memory.delete': '删除',
        'memory.confirmDelete': '确认删除？',
        'memory.cancel': '取消',
        'memory.count': '共 {count} 条',
        'memory.filteredEmpty': '没有匹配的记忆。',
        'category.trait': '性格',
        'category.preference': '偏好',
        'category.boundary': '边界',
        'category.project': '项目',
        'category.profile': '背景',
        'category.fact': '事实',
        'error.generic': '操作失败，请重试。',
        'count.suffix': '{count} 条',
      },
      en: {
        'trigger.label': 'Memory',
        'panel.title': 'Long-term memory',
        'panel.close': 'Close',
        'panel.refresh': 'Refresh',
        'panel.loading': 'Loading…',
        'panel.empty': 'Nothing saved yet. Ask the assistant to remember something, or add it here.',
        'panel.readFailed': 'Could not read: ',
        'panel.savedHint': 'Stored on this device only; nothing is uploaded.',
        'panel.autoHint': 'Clear “remember…” instructions are captured automatically; the assistant also records new long-term traits, preferences and boundaries.',
        'profile.title': 'User profile',
        'profile.placeholder': 'e.g. writes in Chinese; prefers short answers; builds HarmonyOS apps.',
        'profile.save': 'Save profile',
        'profile.saving': 'Saving…',
        'profile.clear': 'Clear',
        'profile.updated': 'Updated',
        'profile.unsaved': 'Unsaved changes',
        'memory.title': 'Memories',
        'memory.search': 'Filter memories',
        'memory.addPlaceholder': 'Something to remember, e.g. "prefers document work on weekends"',
        'memory.add': 'Add',
        'memory.adding': 'Adding…',
        'memory.delete': 'Delete',
        'memory.confirmDelete': 'Delete?',
        'memory.cancel': 'Cancel',
        'memory.count': '{count} total',
        'memory.filteredEmpty': 'No matching memories.',
        'category.trait': 'Personality',
        'category.preference': 'Preference',
        'category.boundary': 'Boundary',
        'category.project': 'Project',
        'category.profile': 'Background',
        'category.fact': 'Fact',
        'error.generic': 'The action failed. Try again.',
        'count.suffix': '{count}',
      },
    }

    const CSS = `
.dmp-root { position: relative; flex: none; display: flex; align-items: center; width: 100%; height: 42px; margin: 8px 0 0; }
.dmp-root.dmp-rail { width: 36px; height: 36px; margin: 0; }
.dmp-trigger {
  display: inline-flex; align-items: center; gap: 8px; width: calc(100% + 4px); height: 42px;
  margin: 0 -2px; padding: 0 10px 0 8px; border: none; border-radius: 12px; background: transparent;
  color: var(--dsw-alias-label-primary); font-family: inherit; font-size: 14px; cursor: pointer; overflow: hidden;
}
.dmp-root.dmp-rail .dmp-trigger { justify-content: center; gap: 0; width: 36px; height: 36px; padding: 0; border-radius: 50%; margin: 0; }
@media (hover: hover) { .dmp-trigger:hover { background: var(--dsw-alias-interactive-bg-hover); } }
.dmp-trigger[data-active] { background: var(--dsw-alias-interactive-bg-hover); }
.dmp-trigger-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dmp-trigger-count { flex: none; margin-left: auto; color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 16px; font-variant-numeric: tabular-nums; }
.dmp-panel {
  position: fixed; isolation: isolate; z-index: 1200; display: flex; flex-direction: column;
  border: 0; border-radius: 12px; overflow: hidden;
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  box-shadow: var(--dsw-elevation-prominent);
  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2);
  --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2);
}
.dmp-panel::before {
  position: absolute; z-index: -1; inset: 0; border-radius: inherit;
  background: var(--dsw-specific-menu); backdrop-filter: var(--dsw-menu-backdrop-filter);
  content: ''; pointer-events: none;
}
.dmp-header { flex: none; display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 10px 10px 10px 14px; box-sizing: border-box; }
.dmp-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; font-weight: 500; line-height: 20px; color: var(--dsw-alias-label-primary); }
.dmp-iconbtn {
  display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px;
  padding: 0; border: none; border-radius: 999px; background: transparent; color: var(--dsw-alias-label-tertiary);
  font: inherit; cursor: pointer;
}
@media (hover: hover) { .dmp-iconbtn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-secondary); } }
.dmp-iconbtn:disabled { opacity: 0.4; cursor: default; }
.dmp-body { flex: 1; min-height: 0; overflow-y: auto; padding: 0 14px 14px; }
.dmp-error { margin: 0 0 8px; padding: 8px 10px; border-radius: 8px; background: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-label-on-color, #fff); font-size: 12px; line-height: 18px; }
.dmp-note { margin: 4px 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-tertiary); }
.dmp-section { margin-top: 12px; }
.dmp-section-head { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
.dmp-section-title { flex: 1; font-size: 12px; font-weight: 600; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.dmp-meta { flex: none; font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-caption); }
.dmp-textarea, .dmp-input {
  width: 100%; box-sizing: border-box; padding: 8px 10px; border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: 8px; background: var(--dsw-alias-bg-l1, transparent); color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 13px; line-height: 19px; resize: vertical;
}
.dmp-textarea { min-height: 72px; }
.dmp-textarea:focus, .dmp-input:focus, .dmp-select:focus { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -1px; }
.dmp-row { display: flex; align-items: center; gap: 8px; margin-top: 8px; }
.dmp-select {
  flex: none; height: 32px; padding: 0 6px; border: 0.5px solid var(--dsw-alias-border-l3); border-radius: 8px;
  background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px;
}
.dmp-btn {
  flex: none; height: 32px; padding: 0 12px; border: 0.5px solid var(--dsw-alias-border-l3); border-radius: 999px;
  background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; cursor: pointer;
}
@media (hover: hover) { .dmp-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); } }
.dmp-btn:disabled { opacity: 0.4; cursor: default; }
.dmp-btn.dmp-primary { border-color: transparent; background: var(--dsw-alias-state-business-primary); color: var(--dsw-alias-label-on-color, #fff); }
.dmp-list { display: flex; flex-direction: column; gap: 8px; margin: 8px 0 0; padding: 0; list-style: none; }
.dmp-item { display: flex; align-items: flex-start; gap: 8px; padding: 10px 10px 9px; border: 0.5px solid var(--dsw-alias-border-l4); border-radius: 10px; }
.dmp-item-main { flex: 1; min-width: 0; }
.dmp-item-text { font-size: 13px; line-height: 19px; color: var(--dsw-alias-label-primary); word-break: break-word; white-space: pre-wrap; }
.dmp-item-foot { display: flex; align-items: center; gap: 8px; margin-top: 6px; }
.dmp-chip {
  flex: none; padding: 1px 7px; border-radius: 999px; background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px;
}
.dmp-time { flex: 1; min-width: 0; overflow: hidden; font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-caption); text-overflow: ellipsis; white-space: nowrap; }
.dmp-item-actions { flex: none; display: flex; align-items: center; gap: 4px; }
.dmp-hint { margin-top: 10px; font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-caption); }
/* 手机端：整宽底部抽屉，更大的点按区域，添加行改为纵排。 */
.dmp-panel.dmp-mobile { border-radius: 16px 16px 0 0; }
.dmp-mobile .dmp-header { min-height: 48px; padding: 4px 8px 10px 16px; }
.dmp-mobile .dmp-body { padding: 0 14px calc(14px + env(safe-area-inset-bottom, 0px)); overscroll-behavior: contain; }
.dmp-mobile .dmp-iconbtn { width: 36px; height: 36px; }
.dmp-mobile .dmp-btn { min-height: 40px; padding: 0 16px; font-size: 14px; }
.dmp-mobile .dmp-select { height: 40px; padding: 0 10px; font-size: 14px; }
.dmp-mobile .dmp-textarea, .dmp-mobile .dmp-input { font-size: 16px; line-height: 22px; }
.dmp-mobile .dmp-textarea { min-height: 104px; padding: 10px 12px; }
.dmp-mobile .dmp-title { font-size: 15px; }
.dmp-mobile .dmp-section { margin-top: 14px; }
.dmp-mobile .dmp-row { gap: 10px; margin-top: 10px; }
.dmp-mobile .dmp-add-row { flex-wrap: wrap; }
.dmp-mobile .dmp-add-row .dmp-input { flex: 1 1 100%; order: 1; }
.dmp-mobile .dmp-add-row .dmp-select { order: 2; flex: 1 1 auto; }
.dmp-mobile .dmp-add-row .dmp-btn { order: 3; }
.dmp-mobile .dmp-list { gap: 10px; }
.dmp-mobile .dmp-item { flex-direction: column; align-items: stretch; padding: 12px; }
.dmp-mobile .dmp-item-actions { justify-content: flex-end; margin-top: 2px; }
.dmp-mobile .dmp-item-text { font-size: 14px; line-height: 21px; }
.dmp-grab { flex: none; width: 36px; height: 4px; margin: 8px auto 0; border-radius: 2px; background: var(--dsw-alias-border-l3); }
.dmp-scrim { position: fixed; inset: 0; z-index: 1199; background: rgba(0, 0, 0, 0.32); }
`.trim()

    /**
     * @param {unknown} error - 抛出值或错误响应。
     * @returns 可展示文本。
     */
    function messageOf(error) {
      if (error === null || error === undefined) return ''
      if (typeof error === 'string') return error
      if (typeof error.message === 'string' && error.message !== '') return error.message
      return String(error)
    }

    /**
     * 同源读取/写入宿主存储。
     * @param {string} method - 'GET' 或 'POST'。
     * @param {object} [body] - POST 请求体。
     * @returns 宿主返回的快照。
     */
    async function request(method, body) {
      const init = { method, credentials: 'same-origin', cache: 'no-store', headers: {} }
      if (body !== undefined) {
        init.headers['content-type'] = 'application/json'
        init.body = JSON.stringify(body)
      }
      const response = await fetch(ROUTE, init)
      let payload = null
      try {
        payload = await response.json()
      } catch (_error) { /* 非 JSON 响应按状态码处理 */ }
      if (payload === null || typeof payload !== 'object') {
        throw new Error(response.status === 404
          ? '存储接口未就绪（HTTP 404）；若是刚安装或刚更新插件，重启一次 DSHM 应用即可'
          : `HTTP ${String(response.status)}`)
      }
      if (payload.ok !== true) throw new Error(messageOf(payload.error) || `HTTP ${String(response.status)}`)
      return payload.value
    }

    /**
     * @param {string} iso - ISO 时间。
     * @returns 本地日期文本。
     */
    function formatTime(iso) {
      if (typeof iso !== 'string' || iso === '') return ''
      const date = new Date(iso)
      if (Number.isNaN(date.getTime())) return ''
      try {
        return date.toLocaleString()
      } catch (_error) {
        return date.toISOString().slice(0, 16).replace('T', ' ')
      }
    }

    /**
     * 面板位置：桌面贴着触发器弹出；手机端是整宽的底部抽屉（不依赖触发器位置，
     * 键盘把视口压缩后仍然可见）。
     * @param {DOMRect | undefined} rect - 触发器矩形。
     * @param {{width: number, height: number}} viewport - 当前可视区域。
     * @param {boolean} mobile - 是否使用手机端抽屉布局。
     * @returns 固定定位的 left/right/bottom/width/maxHeight。
     */
    function panelPlacement(rect, viewport, compact) {
      // 面板经 useDocumentPortal() 挂到 document.body，坐标即视口坐标，不再被侧栏裁切。
      const width = Math.min(viewport.width, compact ? 560 : PANEL_MAX_WIDTH)
      if (compact) {
        return {
          left: Math.round((viewport.width - width) / 2),
          width,
          bottom: 0,
          maxHeight: Math.min(viewport.height * 0.82, 680),
        }
      }
      const left = rect === undefined
        ? Math.max(8, viewport.width - width - 12)
        : Math.min(Math.max(8, rect.left), Math.max(8, viewport.width - width - 8))
      const bottom = rect === undefined ? 16 : Math.max(8, viewport.height - rect.top + 8)
      return { left, width, bottom, maxHeight: Math.max(220, Math.min(PANEL_MAX_HEIGHT, viewport.height * 0.68)) }
    }

    /**
     * 侧栏底部的「记忆」入口与浮层。
     * @param {object} props - 槽位属性：`wide`、`t` 与标准 hooks。
     * @returns 触发器与可选的浮层。
     */
    function MemoryPanel(props) {
      const wide = props.wide !== false
      const translateNamespace = props.t
      const useDocumentViewport = props.useDocumentViewport
      const viewport = typeof useDocumentViewport === 'function' ? useDocumentViewport() : { width: 390, height: 760 }
      const useMobile = props.useMobile
      const mobile = typeof useMobile === 'function' ? useMobile() : viewport.width < 600
      const compact = mobile || viewport.width < 560
      const Portal = typeof props.useDocumentPortal === 'function' ? props.useDocumentPortal() : null
      const [viewHeight, setViewHeight] = useState(viewport.height)

      const [open, setOpen] = useState(false)
      const [snapshot, setSnapshot] = useState(null)
      const [loading, setLoading] = useState(false)
      const [error, setError] = useState(null)
      const [busy, setBusy] = useState(false)
      const [query, setQuery] = useState('')
      const [memoryDraft, setMemoryDraft] = useState('')
      const [category, setCategory] = useState('preference')
      const [profileDraft, setProfileDraft] = useState('')
      const [profileDirty, setProfileDirty] = useState(false)
      const [confirmId, setConfirmId] = useState(null)
      const [anchor, setAnchor] = useState(undefined)
      const rootRef = useRef(null)
      const aliveRef = useRef(true)

      const t = useCallback((key, params) => {
        let value
        if (typeof translateNamespace === 'function') {
          try {
            value = translateNamespace(key)
          } catch (_error) { /* 回退到基线词典 */ }
        }
        if (typeof value !== 'string' || value === '' || value === key) {
          value = DICTS.en[key] !== undefined ? DICTS.en[key] : key
        }
        if (params !== undefined) {
          for (const [name, replacement] of Object.entries(params)) {
            value = value.split(`{${name}}`).join(String(replacement))
          }
        }
        return value
      }, [translateNamespace])

      const load = useCallback(async () => {
        setLoading(true)
        try {
          const value = await request('GET')
          if (!aliveRef.current) return
          setSnapshot(value)
          setError(null)
        } catch (failure) {
          if (!aliveRef.current) return
          setError(messageOf(failure))
        } finally {
          if (aliveRef.current) setLoading(false)
        }
      }, [])

      const run = useCallback(async (body) => {
        setBusy(true)
        try {
          const value = await request('POST', body)
          if (!aliveRef.current) return true
          setSnapshot(value)
          setError(null)
          return true
        } catch (failure) {
          if (aliveRef.current) setError(messageOf(failure))
          return false
        } finally {
          if (aliveRef.current) setBusy(false)
        }
      }, [])

      useEffect(() => {
        aliveRef.current = true
        return () => { aliveRef.current = false }
      }, [])

      useEffect(() => {
        if (!open) return
        void load()
      }, [open, load])

      // 软键盘会压缩可视区域；抽屉高度跟着可视高度走，避免输入时被键盘顶出屏幕。
      useEffect(() => {
        const visual = typeof window === 'undefined' ? undefined : window.visualViewport
        const update = () => {
          const height = visual !== undefined && visual !== null && visual.height > 0
            ? Math.min(viewport.height, visual.height)
            : viewport.height
          setViewHeight(height)
        }
        update()
        if (visual !== undefined && visual !== null) {
          visual.addEventListener('resize', update)
          visual.addEventListener('scroll', update)
        }
        return () => {
          if (visual !== undefined && visual !== null) {
            visual.removeEventListener('resize', update)
            visual.removeEventListener('scroll', update)
          }
        }
      }, [viewport.height])

      // 打开时量一次触发器位置；窗口或可视区域变化后重新贴合。
      useEffect(() => {
        if (!open) return
        const root = rootRef.current
        const rect = root === null || root === undefined ? undefined : root.getBoundingClientRect()
        setAnchor(panelPlacement(rect, { width: viewport.width, height: viewHeight }, compact))
      }, [open, viewport.width, viewHeight, compact])

      // 侧栏夹住了 overflow，浮层用 fixed 定位；点外部和 Esc 关闭。
      useEffect(() => {
        if (!open) return undefined
        const onKey = (event) => {
          if (event.key === 'Escape') setOpen(false)
        }
        const onPointer = (event) => {
          const target = event === null || event === undefined ? undefined : event.target
          if (!(target instanceof Element)) return
          const root = rootRef.current
          if (root !== null && root !== undefined && root.contains(target)) return
          // 面板经 Portal 挂在 body 上，用属性标记判断点击是否落在面板里。
          if (target.closest('[data-dmp-panel]') !== null) return
          setOpen(false)
        }
        window.addEventListener('keydown', onKey)
        document.addEventListener('pointerdown', onPointer, true)
        return () => {
          window.removeEventListener('keydown', onKey)
          document.removeEventListener('pointerdown', onPointer, true)
        }
      }, [open])

      useEffect(() => {
        if (profileDirty) return
        setProfileDraft(snapshot === null ? '' : snapshot.profile)
      }, [snapshot, profileDirty])

      const memories = snapshot === null || !Array.isArray(snapshot.memories) ? [] : snapshot.memories
      const trimmedQuery = query.trim().toLocaleLowerCase()
      const visible = useMemo(() => {
        if (trimmedQuery === '') return memories
        return memories.filter(item => item.text.toLocaleLowerCase().includes(trimmedQuery)
          || t(`category.${item.category}`).toLocaleLowerCase().includes(trimmedQuery))
      }, [memories, trimmedQuery, t])

      const addMemory = async () => {
        const text = memoryDraft.trim()
        if (text === '' || busy) return
        const ok = await run({ action: 'remember', category, text })
        if (ok) setMemoryDraft('')
      }

      const saveProfile = async () => {
        if (busy) return
        const ok = await run({ action: 'profile', text: profileDraft })
        if (ok) setProfileDirty(false)
      }

      const clearProfile = async () => {
        if (busy) return
        const ok = await run({ action: 'profile', text: '' })
        if (ok) {
          setProfileDirty(false)
          setProfileDraft('')
        }
      }

      const forget = async (id) => {
        if (busy) return
        const ok = await run({ action: 'forget', id })
        if (ok) setConfirmId(null)
      }

      // 手机端软键盘弹出后把正在编辑的输入框滚到可视区中部，避免被键盘挡住。
      const focusIntoView = (event) => {
        if (!compact) return
        const target = event === null || event === undefined ? undefined : event.target
        if (target === null || target === undefined || typeof target.scrollIntoView !== 'function') return
        setTimeout(() => {
          try {
            target.scrollIntoView({ block: 'center', behavior: 'smooth' })
          } catch (_error) {
            try { target.scrollIntoView() } catch (_ignored) { /* 不支持时忽略 */ }
          }
        }, 300)
      }

      const icon = h('svg', {
        width: wide ? 16 : 18,
        height: wide ? 16 : 18,
        viewBox: '0 0 36 36',
        'aria-hidden': true,
        style: { flex: 'none', display: 'block' },
      }, [
        h('rect', {
          key: 'card',
          x: 5.5, y: 8, width: 25, height: 20, rx: 4.5,
          fill: 'none', stroke: 'currentColor', strokeWidth: 2,
        }),
        h('circle', { key: 'head', cx: 14, cy: 15.2, r: 2.7, fill: 'currentColor' }),
        h('path', {
          key: 'body',
          d: 'M9.6 22.6c0-2.5 2-4.2 4.4-4.2s4.4 1.7 4.4 4.2z',
          fill: 'currentColor',
        }),
        h('rect', { key: 'l1', x: 20.6, y: 12.6, width: 6.4, height: 1.7, rx: 0.85, fill: 'currentColor', opacity: 0.75 }),
        h('rect', { key: 'l2', x: 20.6, y: 16.3, width: 6.4, height: 1.7, rx: 0.85, fill: 'currentColor', opacity: 0.75 }),
        h('rect', { key: 'l3', x: 20.6, y: 20, width: 4.2, height: 1.7, rx: 0.85, fill: 'currentColor', opacity: 0.75 }),
      ])

      const panelStyle = anchor === undefined
        ? (compact
          ? { left: 0, width: viewport.width, bottom: 0, maxHeight: 520 }
          : { left: 8, bottom: 72, width: PANEL_MAX_WIDTH, maxHeight: PANEL_MAX_HEIGHT })
        : {
          left: anchor.left,
          bottom: anchor.bottom,
          width: anchor.width,
          maxHeight: anchor.maxHeight,
        }

      const panel = open
        ? h('section', {
          key: 'panel',
          className: compact ? 'dmp-panel dmp-mobile' : 'dmp-panel',
          role: 'dialog',
          'aria-modal': compact || undefined,
          'aria-label': t('panel.title'),
          'data-dmp-panel': '',
          style: panelStyle,
        }, [
          compact ? h('div', { key: 'grab', className: 'dmp-grab', 'aria-hidden': true }) : null,
          h('header', { key: 'head', className: 'dmp-header' }, [
            h('span', { key: 'title', className: 'dmp-title' }, t('panel.title')),
            h('button', {
              key: 'refresh',
              type: 'button',
              className: 'dmp-iconbtn',
              'aria-label': t('panel.refresh'),
              title: t('panel.refresh'),
              disabled: loading || busy,
              onClick: () => { void load() },
            }, h('svg', { width: 15, height: 15, viewBox: '0 0 15 15', 'aria-hidden': true }, [
              h('path', {
                d: 'M12.5 7.5a5 5 0 1 1-1.6-3.7M12.6 1.7v2.9H9.7',
                fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
              }),
            ])),
            h('button', {
              key: 'close',
              type: 'button',
              className: 'dmp-iconbtn',
              'aria-label': t('panel.close'),
              title: t('panel.close'),
              onClick: () => setOpen(false),
            }, h('svg', { width: 15, height: 15, viewBox: '0 0 15 15', 'aria-hidden': true }, [
              h('path', {
                d: 'M3.8 3.8l7.4 7.4M11.2 3.8l-7.4 7.4',
                fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round',
              }),
            ])),
          ]),
          h('div', { key: 'body', className: 'dmp-body' }, [
            error === null ? null : h('p', { key: 'err', className: 'dmp-error', role: 'alert' }, `${t('panel.readFailed')}${error}`),
            loading && snapshot === null ? h('p', { key: 'loading', className: 'dmp-note' }, t('panel.loading')) : null,

            h('section', { key: 'profile', className: 'dmp-section' }, [
              h('div', { key: 'h', className: 'dmp-section-head' }, [
                h('span', { key: 't', className: 'dmp-section-title' }, t('profile.title')),
                profileDirty
                  ? h('span', { key: 'dirty', className: 'dmp-meta' }, t('profile.unsaved'))
                  : (snapshot !== null && snapshot.profileUpdatedAt !== null && snapshot.profileUpdatedAt !== undefined
                    ? h('span', { key: 'time', className: 'dmp-meta' }, `${t('profile.updated')} ${formatTime(snapshot.profileUpdatedAt)}`)
                    : null),
              ]),
              h('textarea', {
                key: 'input',
                className: 'dmp-textarea',
                rows: 4,
                maxLength: 2000,
                placeholder: t('profile.placeholder'),
                value: profileDraft,
                'aria-label': t('profile.title'),
                onFocus: focusIntoView,
                onChange: (event) => {
                  setProfileDraft(event.target.value)
                  setProfileDirty(true)
                },
              }),
              h('div', { key: 'actions', className: 'dmp-row' }, [
                h('button', {
                  key: 'save',
                  type: 'button',
                  className: 'dmp-btn dmp-primary',
                  disabled: busy || profileDraft.trim() === (snapshot === null ? '' : snapshot.profile),
                  onClick: () => { void saveProfile() },
                }, busy ? t('profile.saving') : t('profile.save')),
                h('button', {
                  key: 'clear',
                  type: 'button',
                  className: 'dmp-btn',
                  disabled: busy || (snapshot !== null && (snapshot.profile === '' || snapshot.profile === null)),
                  onClick: () => { void clearProfile() },
                }, t('profile.clear')),
              ]),
            ]),

            h('section', { key: 'memories', className: 'dmp-section' }, [
              h('div', { key: 'h', className: 'dmp-section-head' }, [
                h('span', { key: 't', className: 'dmp-section-title' }, t('memory.title')),
                h('span', { key: 'count', className: 'dmp-meta' }, t('memory.count', { count: memories.length })),
              ]),
              h('input', {
                key: 'search',
                className: 'dmp-input',
                type: 'search',
                placeholder: t('memory.search'),
                'aria-label': t('memory.search'),
                value: query,
                onFocus: focusIntoView,
                onChange: (event) => setQuery(event.target.value),
              }),
              h('div', { key: 'add', className: 'dmp-row dmp-add-row' }, [
                h('select', {
                  key: 'category',
                  className: 'dmp-select',
                  value: category,
                  'aria-label': t('memory.title'),
                  onChange: (event) => setCategory(event.target.value),
                }, ['trait', 'preference', 'boundary', 'project', 'profile', 'fact'].map(value => h('option', { key: value, value }, t(`category.${value}`)))),
                h('input', {
                  key: 'text',
                  className: 'dmp-input',
                  type: 'text',
                  maxLength: 2000,
                  placeholder: t('memory.addPlaceholder'),
                  'aria-label': t('memory.addPlaceholder'),
                  value: memoryDraft,
                  onFocus: focusIntoView,
                  onChange: (event) => setMemoryDraft(event.target.value),
                  onKeyDown: (event) => {
                    if (event.key !== 'Enter') return
                    event.preventDefault()
                    void addMemory()
                  },
                }),
                h('button', {
                  key: 'add',
                  type: 'button',
                  className: 'dmp-btn dmp-primary',
                  disabled: busy || memoryDraft.trim() === '',
                  onClick: () => { void addMemory() },
                }, busy ? t('memory.adding') : t('memory.add')),
              ]),
              memories.length === 0
                ? h('p', { key: 'empty', className: 'dmp-note' }, t('panel.empty'))
                : null,
              visible.length === 0 && memories.length > 0
                ? h('p', { key: 'filtered', className: 'dmp-note' }, t('memory.filteredEmpty'))
                : null,
              h('ul', { key: 'list', className: 'dmp-list' }, visible.map(item => h('li', { key: item.id, className: 'dmp-item' }, [
                h('div', { key: 'main', className: 'dmp-item-main' }, [
                  h('div', { key: 'text', className: 'dmp-item-text' }, item.text),
                  h('div', { key: 'foot', className: 'dmp-item-foot' }, [
                    h('span', { key: 'chip', className: 'dmp-chip' }, t(`category.${item.category}`)),
                    h('span', { key: 'time', className: 'dmp-time' }, formatTime(item.updatedAt)),
                  ]),
                ]),
                h('div', { key: 'actions', className: 'dmp-item-actions' }, confirmId === item.id
                  ? [
                    h('button', {
                      key: 'yes',
                      type: 'button',
                      className: 'dmp-btn',
                      disabled: busy,
                      onClick: () => { void forget(item.id) },
                    }, t('memory.confirmDelete')),
                    h('button', {
                      key: 'no',
                      type: 'button',
                      className: 'dmp-btn',
                      disabled: busy,
                      onClick: () => setConfirmId(null),
                    }, t('memory.cancel')),
                  ]
                  : h('button', {
                    key: 'del',
                    type: 'button',
                    className: 'dmp-btn',
                    disabled: busy,
                    onClick: () => setConfirmId(item.id),
                  }, t('memory.delete'))),
              ]))),
              h('p', { key: 'hint', className: 'dmp-hint' }, `${t('panel.savedHint')} · ${PANEL_VERSION}`),
              h('p', { key: 'auto', className: 'dmp-hint' }, t('panel.autoHint')),
            ]),
          ]),
        ])
        : null

      // 面板挂到 document.body：侧栏的 overflow/transform 都裁不到它，且 z-index 高于侧栏抽屉。
      const scrim = compact && open
        ? h('div', { key: 'scrim', className: 'dmp-scrim', 'aria-hidden': true, onClick: () => setOpen(false) })
        : null
      const content = panel === null ? null : [scrim, panel]
      const layered = content === null
        ? null
        : (Portal === null ? h('div', { key: 'portal-fallback' }, content) : h(Portal, { key: 'portal' }, content))

      return h('div', {
        ref: rootRef,
        className: wide ? 'dmp-root' : 'dmp-root dmp-rail',
      }, [
        h('style', { key: 'style' }, CSS),
        layered,
        h('button', {
          key: 'trigger',
          type: 'button',
          className: 'dmp-trigger',
          'aria-label': t('trigger.label'),
          'aria-expanded': open,
          'data-active': open || undefined,
          title: t('panel.title'),
          onClick: () => setOpen(value => !value),
        }, [
          icon,
          wide ? h('span', { key: 'label', className: 'dmp-trigger-label' }, t('trigger.label')) : null,
          wide && snapshot !== null && Array.isArray(snapshot.memories)
            ? h('span', { key: 'count', className: 'dmp-trigger-count' }, t('count.suffix', { count: snapshot.memories.length }))
            : null,
        ]),
      ])
    }

    /**
     * 把客户端版本与视口信息回报给宿主，用来确认页面实际加载的是哪一版代码。
     * 失败不影响面板。
     */
    function reportVersion() {
      try {
        const win = typeof window === 'undefined' ? undefined : window
        const body = {
          action: 'report',
          version: PANEL_VERSION,
          viewport: win === undefined ? 0 : win.innerWidth,
          height: win === undefined ? 0 : win.innerHeight,
          dpr: win === undefined || win.devicePixelRatio === undefined ? 1 : win.devicePixelRatio,
          compactQuery: win === undefined || typeof win.matchMedia !== 'function'
            ? false
            : win.matchMedia('(max-width: 560px)').matches,
        }
        void fetch(ROUTE, {
          method: 'POST',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        }).catch(() => undefined)
      } catch (_error) { /* 诊断失败忽略 */ }
    }

    const inject = ['slots', 'locale']

    /**
     * 注册词典与侧栏入口。
     * @param {object} ctx - 客户端插件上下文。
     * @returns nothing；所有注册都是 ctx 上的 effect。
     */
    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NAMESPACE, DICTS), 'memory panel: dictionaries')
      ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
        name: 'sidebar.footer.action',
        id: 'dsh-memory',
        order: 2,
        locale: NAMESPACE,
      }, MemoryPanel))
      reportVersion()
    }

    return { inject, apply }
  },
})
