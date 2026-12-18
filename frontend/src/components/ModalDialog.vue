<script setup lang="ts">
defineProps<{
  title: string
  width?: number
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()
</script>

<template>
  <div class="overlay" @mousedown.self="emit('close')">
    <div class="dialog" :style="{ width: `${width ?? 380}px` }">
      <div class="dialog-header">
        <span class="dialog-title">{{ title }}</span>
        <button class="close" @click="emit('close')">✕</button>
      </div>
      <div class="dialog-body">
        <slot />
      </div>
      <div class="dialog-footer">
        <slot name="footer" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(15, 23, 42, 0.32);
}

.dialog {
  background: var(--bg);
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  box-shadow: var(--shadow);
  overflow: hidden;
}

.dialog-header {
  display: flex;
  align-items: center;
  height: 40px;
  padding: 0 10px 0 16px;
  border-bottom: 1px solid var(--border);
  background: var(--bg-menu);
}

.dialog-title {
  flex: 1;
  font-weight: 600;
  font-size: 13px;
}

.close {
  width: 26px;
  height: 26px;
  border-radius: 4px;
  color: var(--fg-muted);
}

.close:hover {
  background: var(--bg-hover);
}

.dialog-body {
  padding: 16px;
  font-size: 13px;
  line-height: 1.7;
  max-height: 62vh;
  overflow-y: auto;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 10px 16px 14px;
}

.dialog-footer :deep(button) {
  min-width: 76px;
  height: 30px;
  padding: 0 14px;
  border-radius: 5px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  font-size: 13px;
}

.dialog-footer :deep(button:hover) {
  background: var(--bg-hover);
}

.dialog-footer :deep(button.primary) {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}

.dialog-footer :deep(button.primary:hover) {
  filter: brightness(1.06);
}
</style>
