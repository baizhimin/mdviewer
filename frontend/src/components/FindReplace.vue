<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { t } from '../lib/i18n'

const props = defineProps<{
  getText: () => string
  applyReplace: (start: number, end: number, text: string) => void
  initialQuery?: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const query = ref(props.initialQuery ?? '')
const replacement = ref('')
const caseSensitive = ref(false)
const message = ref('')
const queryInput = ref<HTMLInputElement | null>(null)
const lastMatch = ref<{ start: number; end: number } | null>(null)

interface Match {
  start: number
  end: number
}

function collectMatches(): Match[] {
  const keyword = query.value
  if (!keyword) return []
  const text = props.getText()
  const matches: Match[] = []
  const needle = caseSensitive.value ? keyword : keyword.toLowerCase()
  const haystack = caseSensitive.value ? text : text.toLowerCase()
  let from = 0
  while (from <= haystack.length - needle.length) {
    const index = haystack.indexOf(needle, from)
    if (index === -1) break
    matches.push({ start: index, end: index + needle.length })
    from = index + Math.max(1, needle.length)
  }
  return matches
}

function findNext(from?: number): void {
  const matches = collectMatches()
  if (matches.length === 0) {
    lastMatch.value = null
    message.value = query.value ? t('find.noMatch') : ''
    return
  }
  const position = from ?? (lastMatch.value ? lastMatch.value.end : 0)
  const next = matches.find((match) => match.start >= position) ?? matches[0]
  lastMatch.value = next
  message.value = t('find.matchInfo', { count: matches.length, index: matches.indexOf(next) + 1 })
}

function findPrev(): void {
  const matches = collectMatches()
  if (matches.length === 0) {
    lastMatch.value = null
    message.value = query.value ? t('find.noMatch') : ''
    return
  }
  const position = lastMatch.value ? lastMatch.value.start : props.getText().length
  const candidates = matches.filter((match) => match.end <= position)
  const prev = candidates.length > 0 ? candidates[candidates.length - 1] : matches[matches.length - 1]
  lastMatch.value = prev
  message.value = t('find.matchInfo', { count: matches.length, index: matches.indexOf(prev) + 1 })
}

function replaceOne(): void {
  if (!query.value) return
  if (!lastMatch.value) {
    findNext()
    return
  }
  const match = lastMatch.value
  props.applyReplace(match.start, match.end, replacement.value)
  message.value = t('find.replacedOne')
  findNext(match.start + replacement.value.length)
}

function replaceAll(): void {
  const matches = collectMatches()
  if (matches.length === 0) {
    message.value = t('find.noMatch')
    return
  }
  for (let i = matches.length - 1; i >= 0; i--) {
    props.applyReplace(matches[i].start, matches[i].end, replacement.value)
  }
  lastMatch.value = null
  message.value = t('find.replacedCount', { count: matches.length })
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    emit('close')
    return
  }
  if (event.key === 'Enter') {
    event.preventDefault()
    if (event.shiftKey) findPrev()
    else findNext()
  }
}

onMounted(() => {
  queryInput.value?.focus()
  queryInput.value?.select()
})
</script>

<template>
  <div class="find-panel" @keydown="onKeyDown">
    <div class="row">
      <input ref="queryInput" v-model="query" class="field" :placeholder="t('find.placeholder')" @input="message = ''" />
      <span class="count">{{ message }}</span>
      <button class="icon" :title="t('find.prev')" @click="findPrev">↑</button>
      <button class="icon" :title="t('find.next')" @click="findNext()">↓</button>
      <button class="icon" :title="t('find.close')" @click="emit('close')">✕</button>
    </div>
    <div class="row">
      <input v-model="replacement" class="field" :placeholder="t('find.replacePlaceholder')" />
      <button class="text-btn" @click="replaceOne">{{ t('find.replace') }}</button>
      <button class="text-btn" @click="replaceAll">{{ t('find.replaceAll') }}</button>
      <label class="case">
        <input v-model="caseSensitive" type="checkbox" />
        {{ t('find.caseSensitive') }}
      </label>
    </div>
  </div>
</template>

<style scoped>
.find-panel {
  position: absolute;
  top: 40px;
  right: 24px;
  z-index: 60;
  width: 400px;
  padding: 10px;
  background: var(--bg-menu);
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  box-shadow: var(--shadow);
}

.row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.row + .row {
  margin-top: 8px;
}

.field {
  flex: 1;
  min-width: 0;
  height: 28px;
}

.count {
  flex: none;
  width: 112px;
  font-size: 11.5px;
  color: var(--fg-muted);
  text-align: right;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.icon {
  width: 26px;
  height: 26px;
  border-radius: 4px;
  border: 1px solid var(--border);
  background: var(--bg);
}

.icon:hover {
  background: var(--bg-hover);
}

.text-btn {
  flex: none;
  height: 26px;
  padding: 0 10px;
  border-radius: 4px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  font-size: 12px;
}

.text-btn:hover {
  background: var(--bg-hover);
}

.case {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--fg-muted);
  white-space: nowrap;
}
</style>
