<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { t } from '../lib/i18n'

const props = defineProps<{
  modelValue: string
  zoom: number
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'scroll', ratio: number): void
  (e: 'caret', info: { line: number; column: number }): void
}>()

const el = ref<HTMLTextAreaElement | null>(null)
let ignoreScroll = false

function onInput(event: Event): void {
  emit('update:modelValue', (event.target as HTMLTextAreaElement).value)
}

function onScroll(): void {
  const textarea = el.value
  if (!textarea || ignoreScroll) return
  const max = textarea.scrollHeight - textarea.clientHeight
  emit('scroll', max <= 0 ? 0 : textarea.scrollTop / max)
}

function onKeyUp(): void {
  reportCaret()
}

function onClick(): void {
  reportCaret()
}

function reportCaret(): void {
  const textarea = el.value
  if (!textarea) return
  const upto = textarea.value.slice(0, textarea.selectionStart)
  const line = upto.split('\n').length
  const column = upto.length - (upto.lastIndexOf('\n') + 1) + 1
  emit('caret', { line, column })
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key !== 'Tab') return
  event.preventDefault()
  const textarea = el.value
  if (!textarea) return
  const start = textarea.selectionStart
  const end = textarea.selectionEnd
  if (start !== end && textarea.value.slice(start, end).includes('\n')) {
    const value = textarea.value
    const lineStart = value.lastIndexOf('\n', start - 1) + 1
    const slice = value.slice(lineStart, end)
    const updated = event.shiftKey
      ? slice.replace(/^ {1,2}/gm, '')
      : slice.replace(/^/gm, '  ')
    textarea.setSelectionRange(lineStart, end)
    document.execCommand('insertText', false, updated)
    textarea.setSelectionRange(lineStart, lineStart + updated.length)
    return
  }
  document.execCommand('insertText', false, event.shiftKey ? '' : '  ')
}

function scrollToRatio(ratio: number): void {
  const textarea = el.value
  if (!textarea) return
  ignoreScroll = true
  const max = textarea.scrollHeight - textarea.clientHeight
  textarea.scrollTop = max <= 0 ? 0 : max * ratio
  window.setTimeout(() => {
    ignoreScroll = false
  }, 40)
}

function focus(): void {
  el.value?.focus()
}

function getElement(): HTMLTextAreaElement | null {
  return el.value
}

defineExpose({ el, scrollToRatio, focus, getElement })

onMounted(reportCaret)
</script>

<template>
  <div class="editor-pane">
    <textarea
      ref="el"
      class="editor-input"
      :value="modelValue"
      :style="{ fontSize: `${15 * zoom}px` }"
      spellcheck="false"
      autocomplete="off"
      autocorrect="off"
      autocapitalize="off"
      wrap="soft"
      :placeholder="t('editor.placeholder')"
      @input="onInput"
      @scroll="onScroll"
      @keydown="onKeyDown"
      @keyup="onKeyUp"
      @click="onClick"
    />
  </div>
</template>
<style scoped>
.editor-pane {
  display: flex;
  flex-direction: column;
  min-width: 0;
  height: 100%;
  border-right: 1px solid var(--border);
  background: var(--bg);
}

.editor-input {
  flex: 1;
  width: 100%;
  height: 100%;
  padding: 20px 24px 64px;
  border: none;
  outline: none;
  resize: none;
  background: transparent;
  color: var(--fg);
  font-family: var(--font-code);
  line-height: 1.75;
  tab-size: 2;
  white-space: pre-wrap;
  overflow-wrap: break-word;
  overflow-x: hidden;
}
</style>
