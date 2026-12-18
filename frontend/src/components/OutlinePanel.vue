<script setup lang="ts">
import { computed } from 'vue'
import type { HeadingItem } from '../lib/markdown'
import { t } from '../lib/i18n'

const props = defineProps<{
  headings: HeadingItem[]
  activeId: string
}>()

const emit = defineEmits<{
  (e: 'select', heading: HeadingItem): void
}>()

const minLevel = computed(() => {
  if (props.headings.length === 0) return 1
  return Math.min(...props.headings.map((item) => item.level))
})
</script>

<template>
  <div class="outline">
    <div class="outline-header">{{ t('outline.title') }}</div>
    <div class="outline-list">
      <div v-if="headings.length === 0" class="empty">{{ t('outline.empty') }}</div>
      <div
        v-for="heading in headings"
        :key="heading.id"
        class="outline-item"
        :class="[`level-${heading.level}`, { active: heading.id === activeId }]"
        :style="{ paddingLeft: `${10 + (heading.level - minLevel) * 14}px` }"
        :title="heading.text"
        @click="emit('select', heading)"
      >
        {{ heading.text }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.outline {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--bg-sidebar);
  border-right: 1px solid var(--border);
  overflow: hidden;
}

.outline-header {
  flex: none;
  height: 30px;
  line-height: 30px;
  padding: 0 12px;
  font-size: 12px;
  font-weight: 600;
  color: var(--fg-muted);
  letter-spacing: 0.4px;
}

.outline-list {
  flex: 1;
  overflow-y: auto;
  padding-bottom: 16px;
}

.empty {
  padding: 16px 12px;
  color: var(--fg-muted);
  font-size: 12px;
}

.outline-item {
  height: 26px;
  line-height: 26px;
  padding-right: 10px;
  font-size: 13px;
  color: var(--fg);
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  border-left: 2px solid transparent;
}

.outline-item:hover {
  background: var(--bg-hover);
}

.outline-item.active {
  background: var(--bg-active);
  border-left-color: var(--accent);
  color: var(--accent);
}

.level-1 {
  font-weight: 600;
}

.level-2 {
  font-size: 13px;
}

.level-3,
.level-4,
.level-5,
.level-6 {
  font-size: 12.5px;
  color: var(--fg-muted);
}
</style>
