<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import type { MenuDefinition, MenuNode } from '../lib/menu'
import { t } from '../lib/i18n'

const props = defineProps<{
  menus: MenuDefinition[]
  checked: Record<string, boolean>
}>()

const emit = defineEmits<{
  (e: 'command', command: string): void
}>()

const openIndex = ref(-1)
const subIndex = ref(-1)
const root = ref<HTMLElement | null>(null)

function toggle(index: number): void {
  openIndex.value = openIndex.value === index ? -1 : index
  subIndex.value = -1
}

function hover(index: number): void {
  if (openIndex.value !== -1 && openIndex.value !== index) {
    openIndex.value = index
    subIndex.value = -1
  }
}

function close(): void {
  openIndex.value = -1
  subIndex.value = -1
}

function onItemClick(item: MenuNode, itemIndex: number): void {
  if (item.children) {
    subIndex.value = itemIndex
    return
  }
  if (item.command) {
    close()
    emit('command', item.command)
  }
}

function onSubItemClick(item: MenuNode): void {
  if (item.command) {
    close()
    emit('command', item.command)
  }
}

function onDocumentMouseDown(event: MouseEvent): void {
  if (openIndex.value === -1) return
  if (root.value && !root.value.contains(event.target as Node)) {
    close()
  }
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') close()
}

window.addEventListener('mousedown', onDocumentMouseDown)
window.addEventListener('keydown', onKeyDown)

onBeforeUnmount(() => {
  window.removeEventListener('mousedown', onDocumentMouseDown)
  window.removeEventListener('keydown', onKeyDown)
})

defineExpose({ close })
</script>

<template>
  <div ref="root" class="menubar">
    <div v-for="(menu, index) in menus" :key="menu.label" class="menu-root">
      <button
        class="menu-title"
        :class="{ active: openIndex === index }"
        @mousedown.prevent
        @click="toggle(index)"
        @mouseenter="hover(index)"
      >
        {{ menu.label }}
      </button>

      <div v-if="openIndex === index" class="dropdown">
        <template v-for="(item, itemIndex) in menu.items" :key="itemIndex">
          <div v-if="item.type === 'separator'" class="sep" />
          <div
            v-else
            class="menu-item"
            :class="{ 'has-children': item.children }"
            @mouseenter="subIndex = item.children ? itemIndex : -1"
            @click="onItemClick(item, itemIndex)"
          >
            <span class="check">{{ item.check && checked[item.check] ? '✓' : '' }}</span>
            <span class="label">{{ item.label }}</span>
            <span class="accel">{{ item.accel }}</span>
            <span v-if="item.children" class="arrow">▸</span>

            <div v-if="item.children && subIndex === itemIndex" class="submenu">
              <div
                v-for="(child, childIndex) in item.children"
                :key="childIndex"
                class="menu-item"
                @click.stop="onSubItemClick(child)"
              >
                <span class="check"></span>
                <span class="label">{{ child.label }}</span>
                <span class="accel">{{ child.accel }}</span>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>

    <div class="brand">{{ t('app.name') }}</div>
  </div>
</template>

<style scoped>
.menubar {
  display: flex;
  align-items: center;
  height: 32px;
  padding: 0 6px;
  background: var(--bg-menu);
  border-bottom: 1px solid var(--border);
  user-select: none;
  position: relative;
  z-index: 40;
}

.menu-root {
  position: relative;
}

.menu-title {
  height: 26px;
  padding: 0 10px;
  border-radius: 4px;
  font-size: 13px;
  color: var(--fg);
}

.menu-title:hover,
.menu-title.active {
  background: var(--bg-hover);
}

.dropdown,
.submenu {
  position: absolute;
  top: 100%;
  left: 0;
  min-width: 226px;
  padding: 5px;
  background: var(--bg-menu);
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  box-shadow: var(--shadow);
  z-index: 50;
}

.submenu {
  top: -6px;
  left: 100%;
  min-width: 168px;
}

.sep {
  height: 1px;
  margin: 4px 8px;
  background: var(--border);
}

.menu-item {
  display: flex;
  align-items: center;
  height: 28px;
  padding: 0 8px 0 4px;
  border-radius: 4px;
  cursor: pointer;
  position: relative;
  white-space: nowrap;
}

.menu-item:hover {
  background: var(--accent-soft);
}

.check {
  width: 20px;
  text-align: center;
  color: var(--accent);
  font-size: 12px;
}

.label {
  flex: 1;
}

.accel {
  margin-left: 24px;
  color: var(--fg-muted);
  font-size: 12px;
}

.arrow {
  margin-left: 8px;
  color: var(--fg-muted);
  font-size: 11px;
}

.brand {
  margin-left: auto;
  padding-right: 8px;
  color: var(--fg-muted);
  font-size: 12px;
}
</style>
