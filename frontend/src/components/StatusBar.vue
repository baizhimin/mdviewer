<script setup lang="ts">
import { t } from '../lib/i18n'

defineProps<{
  fileName: string
  dirty: boolean
  words: number
  lines: number
  line: number
  column: number
  mode: string
}>()

const modeKeys: Record<string, 'status.mode.instant' | 'status.mode.preview' | 'status.mode.source'> = {
  instant: 'status.mode.instant',
  preview: 'status.mode.preview',
  source: 'status.mode.source',
}
</script>

<template>
  <div class="statusbar">
    <span class="item file">
      {{ fileName }}<span v-if="dirty" class="dot">•</span>
    </span>
    <span class="spacer" />
    <span class="item">{{ modeKeys[mode] ? t(modeKeys[mode]) : mode }}</span>
    <span class="item">{{ t('status.lineColumn', { line, column }) }}</span>
    <span class="item">{{ t('status.lines', { lines }) }}</span>
    <span class="item">{{ t('status.words', { words }) }}</span>
  </div>
</template>

<style scoped>
.statusbar {
  display: flex;
  align-items: center;
  height: 26px;
  padding: 0 12px;
  gap: 16px;
  font-size: 12px;
  color: var(--fg-muted);
  background: var(--bg-menu);
  border-top: 1px solid var(--border);
  user-select: none;
}

.item {
  white-space: nowrap;
}

.file {
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 45vw;
}

.dot {
  color: var(--accent);
  margin-left: 4px;
}

.spacer {
  flex: 1;
}
</style>
