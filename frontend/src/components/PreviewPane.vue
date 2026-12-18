<script setup lang="ts">
import { ref } from 'vue'

defineProps<{
  html: string
  zoom: number
}>()

const emit = defineEmits<{
  (e: 'scroll', ratio: number): void
  (e: 'link', href: string): void
}>()

const container = ref<HTMLElement | null>(null)
const body = ref<HTMLElement | null>(null)
let ignoreScroll = false

function onScroll(): void {
  const el = container.value
  if (!el || ignoreScroll) return
  const max = el.scrollHeight - el.clientHeight
  emit('scroll', max <= 0 ? 0 : el.scrollTop / max)
}

function onClick(event: MouseEvent): void {
  const target = event.target as HTMLElement | null
  const anchor = target?.closest('a')
  if (!anchor) return
  event.preventDefault()
  const href = anchor.getAttribute('href') ?? ''
  if (href.startsWith('#')) {
    scrollToId(href.slice(1))
    return
  }
  emit('link', href)
}

function scrollToRatio(ratio: number): void {
  const el = container.value
  if (!el) return
  ignoreScroll = true
  const max = el.scrollHeight - el.clientHeight
  el.scrollTop = max <= 0 ? 0 : max * ratio
  window.setTimeout(() => {
    ignoreScroll = false
  }, 40)
}

function scrollToId(id: string): void {
  const el = container.value
  const target = body.value?.querySelector<HTMLElement>(`#${CSS.escape(id)}`)
  if (!el || !target) return
  el.scrollTop = target.offsetTop - 12
  target.classList.add('flash')
  window.setTimeout(() => target.classList.remove('flash'), 900)
}

function getElement(): HTMLElement | null {
  return container.value
}

defineExpose({ scrollToRatio, scrollToId, getElement })
</script>

<template>
  <div class="preview-pane">
    <div ref="container" class="preview-scroll" @scroll="onScroll" @click="onClick">
      <div
        ref="body"
        class="markdown-body"
        :style="{ fontSize: `${15 * zoom}px`, maxWidth: 'var(--content-max-width)' }"
        v-html="html"
      />
    </div>
  </div>
</template>

<style scoped>
.preview-pane {
  min-width: 0;
  height: 100%;
  background: var(--bg);
  overflow: hidden;
}

.preview-scroll {
  height: 100%;
  overflow-y: auto;
  padding: 24px 36px 96px;
}

.markdown-body {
  margin: 0 auto;
}

:deep(.flash) {
  animation: flash 0.9s ease;
}

@keyframes flash {
  0% {
    background: var(--accent-soft);
  }
  100% {
    background: transparent;
  }
}
</style>
