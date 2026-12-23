/**
 * Bot Studio browser half.
 *
 * React comes only from DSH's shared runtime module table. The roster and chat
 * surface use the same theme tokens and locale service as the surrounding app.
 */
window.__ModuleLoader__.load({
  id: 'dsh-bot-studio',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useCallback } = React
    const NS = 'bot-studio'
    const API_BASE = '/bot-studio/api'
    const BRIDGE_ENDPOINT = '/api/bot-studio'
    const WORKSPACE_KEY = 'bot-studio.workspace'

    const STYLE = `
.bs-root, .bs-root * { box-sizing: border-box; }
.bs-root {
  position: relative; display: flex; width: 100%; height: 100%; min-height: 0;
  overflow: hidden; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary);
  font-family: inherit; font-size: 14px; line-height: 1.5;
}
.bs-root button, .bs-root input, .bs-root textarea, .bs-root select { font: inherit; }
.bs-roster {
  width: clamp(248px, 26%, 320px); flex: 0 0 auto; min-height: 0; display: flex;
  flex-direction: column; gap: 14px; padding: 22px 16px 16px 20px;
  border-right: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1);
}
.bs-roster-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.bs-title { margin: 0; font-size: 20px; line-height: 1.3; letter-spacing: -0.01em; font-weight: 600; }
.bs-subtitle { margin: 4px 0 0; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.bs-count { flex: none; padding: 2px 8px; border-radius: 999px; background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); font-size: 12px; }
.bs-field-label { display: block; margin: 0 0 6px; font-size: 12px; font-weight: 500; color: var(--dsw-alias-label-secondary); }
.bs-select, .bs-input, .bs-textarea {
  width: 100%; border: 1px solid var(--dsw-alias-border-l2); border-radius: 10px;
  background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); outline: none;
  transition: border-color .15s ease, box-shadow .15s ease;
}
.bs-select { height: 36px; padding: 0 10px; }
.bs-input { height: 40px; padding: 0 12px; }
.bs-textarea { display: block; resize: vertical; min-height: 96px; padding: 10px 12px; line-height: 1.6; }
.bs-select:focus-visible, .bs-input:focus-visible, .bs-textarea:focus-visible { border-color: var(--dsw-alias-brand-primary); box-shadow: 0 0 0 1px var(--dsw-alias-brand-primary); }
.bs-input::placeholder, .bs-textarea::placeholder, .bs-composer-input::placeholder { color: var(--dsw-alias-label-secondary); opacity: .8; }
.bs-button {
  display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 36px;
  padding: 7px 12px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary);
  font-size: 13px; font-weight: 500; cursor: pointer; white-space: nowrap;
  transition: background .15s ease, border-color .15s ease;
}
.bs-button:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-brand-primary); }
.bs-button:focus-visible, .bs-bot-row:focus-visible, .bs-icon-button:focus-visible, .bs-send:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.bs-button:disabled { opacity: .55; cursor: not-allowed; }
.bs-button-primary { border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-brand-primary); }
.bs-button-danger { color: var(--dsw-alias-state-error-primary); }
.bs-button-danger:hover:not(:disabled) { border-color: var(--dsw-alias-state-error-primary); }
.bs-button-ghost { border-color: transparent; background: transparent; color: var(--dsw-alias-label-secondary); }
.bs-button-ghost:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l1); color: var(--dsw-alias-label-primary); }
.bs-create { width: 100%; }
.bs-roster-scroll { flex: 1 1 auto; min-height: 0; overflow-y: auto; margin: 0 -6px; padding: 0 6px; overscroll-behavior: contain; }
.bs-roster-list { display: flex; flex-direction: column; gap: 6px; margin: 0; padding: 0; list-style: none; }
.bs-bot-row {
  width: 100%; display: flex; align-items: center; gap: 10px; padding: 9px 10px; text-align: left;
  border: 1px solid transparent; border-radius: 12px; background: transparent; color: var(--dsw-alias-label-primary); cursor: pointer;
}
.bs-bot-row:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }
.bs-bot-row[aria-current="true"] { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-brand-primary); }
.bs-bot-row:disabled { opacity: .65; cursor: default; }
.bs-avatar { flex: none; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 10px; background: var(--dsw-alias-bg-base); border: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-brand-primary); font-size: 13px; font-weight: 600; }
.bs-bot-copy { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.bs-bot-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
.bs-bot-model { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-secondary); font-size: 11px; font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace; }
.bs-roster-foot { flex: none; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 1.5; overflow-wrap: anywhere; }
.bs-roster-note { margin: 0; padding: 10px 2px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.7; }
.bs-roster-error { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding: 10px 6px; color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 1.6; }
.bs-main { flex: 1 1 auto; min-width: 0; min-height: 0; display: flex; flex-direction: column; background: var(--dsw-alias-bg-base); position: relative; }
.bs-empty { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 32px; text-align: center; color: var(--dsw-alias-label-secondary); }
.bs-empty-mark { display: grid; place-items: center; width: 56px; height: 56px; margin-bottom: 16px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 18px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); }
.bs-empty-title { margin: 0 0 6px; color: var(--dsw-alias-label-primary); font-size: 17px; font-weight: 600; }
.bs-empty-body { max-width: 360px; margin: 0; font-size: 13px; line-height: 1.7; }
.bs-empty-action { margin-top: 16px; }
.bs-chat { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.bs-chat-head { flex: none; display: flex; align-items: center; gap: 12px; padding: 18px 24px 16px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.bs-chat-identity { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 3px; }
.bs-chat-title { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 17px; line-height: 1.35; font-weight: 600; }
.bs-chat-meta { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-secondary); font-size: 12px; }
.bs-chat-actions { display: flex; align-items: center; gap: 8px; flex: none; }
.bs-messages { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 22px 24px; display: flex; flex-direction: column; gap: 14px; overscroll-behavior: contain; }
.bs-message { display: flex; flex-direction: column; gap: 5px; max-width: min(78%, 760px); }
.bs-message[data-role="user"] { align-self: flex-end; align-items: flex-end; }
.bs-message[data-role="assistant"] { align-self: flex-start; align-items: flex-start; }
.bs-message-label { color: var(--dsw-alias-label-secondary); font-size: 11px; padding: 0 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.bs-bubble { padding: 9px 13px; border-radius: 14px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.6; }
.bs-message[data-role="user"] .bs-bubble { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l2); border-bottom-right-radius: 4px; }
.bs-message[data-role="assistant"] .bs-bubble { border-bottom-left-radius: 4px; }
.bs-message-pending .bs-bubble { opacity: .7; }
.bs-typing { display: inline-flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-secondary); }
.bs-typing-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--dsw-alias-label-secondary); animation: bs-pulse 1.2s infinite ease-in-out; }
.bs-typing-dot:nth-child(2) { animation-delay: .15s; }
.bs-typing-dot:nth-child(3) { animation-delay: .3s; }
@keyframes bs-pulse { 0%, 80%, 100% { opacity: .25; transform: translateY(0); } 40% { opacity: .9; transform: translateY(-1px); } }
.bs-composer { flex: none; padding: 14px 24px 18px; border-top: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base); }
.bs-composer-box { display: flex; align-items: flex-end; gap: 10px; padding: 8px 8px 8px 12px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 14px; background: var(--dsw-alias-bg-layer-1); }
.bs-composer-box:focus-within { border-color: var(--dsw-alias-brand-primary); }
.bs-composer-input { flex: 1; min-width: 0; resize: none; border: 0; outline: none; background: transparent; color: var(--dsw-alias-label-primary); padding: 5px 0; line-height: 1.55; max-height: 140px; overflow-y: auto; }
.bs-send { flex: none; width: 34px; height: 34px; padding: 0; border-radius: 10px; border: 1px solid var(--dsw-alias-brand-primary); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-brand-primary); cursor: pointer; display: grid; place-items: center; }
.bs-send:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }
.bs-send:disabled { opacity: .45; cursor: not-allowed; }
.bs-composer-hint { margin: 7px 2px 0; font-size: 11px; color: var(--dsw-alias-label-secondary); }
.bs-alert { margin: 12px 24px 0; padding: 9px 11px; border: 1px solid var(--dsw-alias-state-error-primary); border-radius: 10px; color: var(--dsw-alias-state-error-primary); background: var(--dsw-alias-bg-layer-1); font-size: 12px; line-height: 1.6; display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.bs-alert button { flex: none; }
.bs-inline-note { margin: 12px 24px 0; padding: 8px 11px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-1); font-size: 12px; line-height: 1.6; }
.bs-overlay { position: absolute; inset: 0; z-index: 30; display: flex; align-items: center; justify-content: center; padding: 24px; background: color-mix(in srgb, var(--dsw-alias-bg-base) 72%, transparent); backdrop-filter: blur(2px); }
.bs-dialog { width: min(560px, 100%); max-height: calc(100% - 24px); overflow-y: auto; border: 1px solid var(--dsw-alias-border-l2); border-radius: 16px; background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-primary); padding: 22px; }
.bs-dialog-sm { width: min(440px, 100%); }
.bs-dialog-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 16px; }
.bs-dialog-title { margin: 0; font-size: 18px; line-height: 1.4; font-weight: 600; }
.bs-icon-button { display: inline-grid; place-items: center; width: 30px; height: 30px; padding: 0; border-radius: 8px; border: 1px solid transparent; background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; }
.bs-icon-button:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.bs-icon-button:disabled { opacity: .5; cursor: not-allowed; }
.bs-form { display: flex; flex-direction: column; gap: 16px; }
.bs-form-field { display: flex; flex-direction: column; }
.bs-help { margin: 6px 0 0; font-size: 12px; line-height: 1.6; color: var(--dsw-alias-label-secondary); }
.bs-dialog-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 20px; flex-wrap: wrap; }
.bs-dialog-error { margin: 14px 0 0; padding: 8px 10px; border: 1px solid var(--dsw-alias-state-error-primary); border-radius: 8px; color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 1.6; }
.bs-dialog-confirm { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.75; }
.bs-loading { flex: 1; display: flex; align-items: center; justify-content: center; min-height: 120px; padding: 20px; color: var(--dsw-alias-label-secondary); font-size: 13px; }
@media (max-width: 900px) {
  .bs-roster { width: 232px; padding-left: 16px; }
  .bs-chat-head { padding: 16px 18px 14px; }
  .bs-messages { padding: 18px; }
  .bs-composer { padding: 12px 18px 16px; }
  .bs-alert, .bs-inline-note { margin-left: 18px; margin-right: 18px; }
}
@media (max-width: 680px) {
  .bs-root { flex-direction: column; overflow: auto; }
  .bs-roster { width: 100%; max-height: 42%; border-right: 0; border-bottom: 1px solid var(--dsw-alias-border-l1); }
  .bs-main { min-height: 360px; }
  .bs-chat-head { flex-wrap: wrap; }
  .bs-chat-actions { width: 100%; justify-content: flex-start; }
  .bs-message { max-width: 92%; }
}
@media (prefers-reduced-motion: reduce) {
  .bs-root *, .bs-root *::before, .bs-root *::after { transition: none !important; animation: none !important; }
  .bs-typing-dot { opacity: .7; }
}
`

    const MORE_STYLE = `
.bs-main { container: bs-main / inline-size; }
.bs-create-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.bs-model-actions { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px; }
.bs-model-actions .bs-help { margin: 0; }
.bs-path-row { display: flex; align-items: center; gap: 8px; }
.bs-path-row .bs-input { flex: 1 1 auto; min-width: 0; }
.bs-path-row .bs-button { flex: none; }
.bs-model-switch { display: flex; align-items: center; gap: 6px; min-width: 0; }
.bs-model-switch-label { color: var(--dsw-alias-label-secondary); font-size: 12px; white-space: nowrap; }
.bs-model-switch-select { width: auto; max-width: 220px; height: 36px; padding: 0 8px; font-size: 12px; }
.bs-create-row .bs-button { min-width: 0; padding-left: 8px; padding-right: 8px; }
.bs-section { display: flex; flex-direction: column; gap: 6px; }
.bs-section-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 5px 2px 0; }
.bs-section-title { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 11px; font-weight: 600; letter-spacing: .04em; }
.bs-section-count { color: var(--dsw-alias-label-secondary); font-size: 11px; }
.bs-badge { display: inline-flex; align-items: center; margin-left: 6px; padding: 1px 6px; border: 1px solid var(--dsw-alias-brand-primary); border-radius: 999px; color: var(--dsw-alias-brand-primary); font-size: 10px; font-weight: 500; line-height: 1.5; vertical-align: 1px; white-space: nowrap; }
.bs-bot-copy { flex: 1; }
.bs-group-row { width: 100%; display: flex; align-items: center; gap: 10px; padding: 9px 10px; text-align: left; border: 1px solid transparent; border-radius: 12px; background: transparent; color: var(--dsw-alias-label-primary); cursor: pointer; }
.bs-group-row:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }
.bs-group-row[aria-current="true"] { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-brand-primary); }
.bs-group-row:disabled { opacity: .65; cursor: default; }
.bs-group-row:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.bs-group-icon { flex: none; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 10px; background: var(--dsw-alias-bg-base); border: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); }
.bs-check-list { display: flex; flex-direction: column; gap: 4px; max-height: 230px; overflow-y: auto; padding: 6px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-base); }
.bs-check-row { display: flex; align-items: center; gap: 9px; padding: 7px 8px; border-radius: 8px; cursor: pointer; color: var(--dsw-alias-label-primary); }
.bs-check-row:hover { background: var(--dsw-alias-bg-layer-2); }
.bs-check-row input { accent-color: var(--dsw-alias-brand-primary); width: 16px; height: 16px; flex: none; }
.bs-check-row:focus-within { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -2px; }
.bs-check-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; }
.bs-check-model { max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-secondary); font-size: 11px; }
.bs-controller-option { display: flex; align-items: flex-start; gap: 9px; padding: 10px 11px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-base); cursor: pointer; }
.bs-controller-option input { accent-color: var(--dsw-alias-brand-primary); width: 16px; height: 16px; margin-top: 2px; flex: none; }
.bs-controller-option-title { display: block; font-size: 13px; font-weight: 500; color: var(--dsw-alias-label-primary); }
.bs-controller-option-hint { display: block; margin-top: 2px; font-size: 12px; line-height: 1.55; color: var(--dsw-alias-label-secondary); }
.bs-mentions { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 9px 24px; border-bottom: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base); }
.bs-mentions-label { color: var(--dsw-alias-label-secondary); font-size: 12px; margin-right: 2px; }
.bs-mention-chip { border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); padding: 4px 9px; font-size: 12px; cursor: pointer; line-height: 1.4; }
.bs-mention-chip:hover:not(:disabled) { border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-brand-primary); }
.bs-mention-chip:disabled { opacity: .55; cursor: not-allowed; }
.bs-mention-chip:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.bs-group { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.bs-group-body { flex: 1 1 auto; min-height: 0; display: flex; align-items: stretch; }
.bs-group-chat { flex: 1 1 auto; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.bs-group-chat .bs-messages { min-height: 0; }
.bs-ticket-pane { flex: 0 0 clamp(252px, 32%, 336px); width: clamp(252px, 32%, 336px); min-height: 0; overflow-y: auto; padding: 18px 16px; border-left: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); display: flex; flex-direction: column; gap: 10px; }
.bs-ticket-pane-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.bs-pane-title { margin: 0; font-size: 14px; font-weight: 600; }
.bs-ticket-pane-hint { margin: 0; font-size: 12px; line-height: 1.6; color: var(--dsw-alias-label-secondary); }
.bs-ticket-list { display: flex; flex-direction: column; gap: 9px; }
.bs-ticket { flex: none; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-base); padding: 11px 12px; min-width: 0; }
.bs-ticket-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.bs-ticket-id { font-size: 11px; font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace; color: var(--dsw-alias-label-secondary); }
.bs-ticket-status { display: inline-flex; align-items: center; white-space: nowrap; padding: 1px 7px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; color: var(--dsw-alias-label-secondary); font-size: 10px; font-weight: 600; line-height: 1.6; }
.bs-ticket-status[data-status="in_progress"] { color: var(--dsw-alias-brand-primary); border-color: var(--dsw-alias-brand-primary); }
.bs-ticket-status[data-status="pending_acceptance"] { color: var(--dsw-alias-state-warn-primary); border-color: var(--dsw-alias-state-warn-primary); }
.bs-ticket-status[data-status="done"] { color: var(--dsw-alias-state-success-primary); border-color: var(--dsw-alias-state-success-primary); }
.bs-ticket-status[data-status="returned"] { color: var(--dsw-alias-state-error-primary); border-color: var(--dsw-alias-state-error-primary); }
.bs-ticket-title { margin: 7px 0 4px; font-size: 13px; line-height: 1.45; font-weight: 600; overflow-wrap: anywhere; }
.bs-ticket-meta { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 1.5; overflow-wrap: anywhere; }
.bs-ticket-desc { margin: 6px 0 0; color: var(--dsw-alias-label-primary); font-size: 12px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.bs-ticket-block { margin-top: 7px; }
.bs-ticket-block-label { display: block; color: var(--dsw-alias-label-secondary); font-size: 11px; font-weight: 600; margin-bottom: 2px; }
.bs-ticket-block p { margin: 0; font-size: 12px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.bs-ticket-block ul { margin: 0; padding-left: 17px; font-size: 12px; line-height: 1.6; overflow-wrap: anywhere; }
.bs-ticket-block li + li { margin-top: 2px; }
.bs-ticket-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 9px; }
.bs-button-sm { min-height: 28px; padding: 4px 9px; border-radius: 8px; font-size: 12px; }
.bs-ticket-empty { padding: 12px 4px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.7; }
.bs-bot-tickets { flex: none; max-height: 42%; overflow-y: auto; padding: 12px 24px 11px; border-bottom: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); display: flex; flex-direction: column; gap: 8px; }
.bs-bot-tickets-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.bs-bot-tickets-title { margin: 0; font-size: 12px; font-weight: 600; color: var(--dsw-alias-label-secondary); }
.bs-bot-tickets-list { display: flex; gap: 9px; overflow-x: auto; padding: 1px 2px 5px; align-items: flex-start; overscroll-behavior: contain; }
.bs-bot-tickets-list .bs-ticket { width: min(310px, 78vw); }
.bs-ticket-pane .bs-ticket-actions .bs-button { white-space: normal; }
.bs-inline-note:focus { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
@container bs-main (max-width: 640px) {
  .bs-group-body { flex-direction: column; }
  .bs-ticket-pane { width: 100%; flex: 0 0 auto; max-height: 34%; border-left: 0; border-top: 1px solid var(--dsw-alias-border-l1); }
}
@media (max-width: 900px) {
  .bs-mentions { padding-left: 18px; padding-right: 18px; }
  .bs-bot-tickets { padding-left: 18px; padding-right: 18px; }
}
`

    const dictionaries = {
      zh: {
        title: 'Bot 工作室',
        subtitle: '名册、群聊与工单',
        rosterLabel: 'Bot 名册',
        workspace: '工作区',
        workspaceCustomOption: '自定义路径…',
        workspacePathTitle: '选择工作区路径',
        workspacePathLabel: '目录绝对路径',
        workspacePathPlaceholder: '例如：D:\\my-project',
        workspacePathHint: '填写一个已存在的目录。它会加入 DSH 的工作区列表，并立即在这个面板中选中。',
        workspacePathBrowse: '浏览…',
        workspacePathBrowsing: '正在等待选择…',
        workspacePathAdd: '添加并选择',
        workspacePathAdding: '正在打开…',
        create: '创建 Bot',
        refresh: '刷新',
        loadingWorkspaces: '正在读取工作区…',
        noWorkspace: '没有可用工作区。请先在 DeepSeek Harness 中添加或打开一个工作区。',
        loadingBots: '正在读取 Bot 名册…',
        rosterError: '无法读取 Bot 名册',
        emptyRoster: '名册还是空的',
        emptyTitle: '还没有 Bot',
        emptyBody: '创建一个 Bot，写下它的 BOT.md 人格，然后开始单聊。',
        selectTitle: '选择一个 Bot 或群聊',
        selectBody: '从左侧打开一个 Bot 单聊或群聊。',
        retry: '重试',
        loadingChat: '正在打开单聊…',
        chatErrorTitle: '无法打开这个单聊',
        newChatHint: '给 {name} 发第一条消息',
        newChatBody: '回复由 DeepSeek Harness Agent 生成。',
        messagesLabel: '单聊消息',
        you: '你',
        thinking: '正在思考',
        messagePlaceholder: '给 {name} 发消息…',
        messageLabel: '消息内容',
        send: '发送',
        sending: '正在等待回复…',
        composerHint: 'Enter 发送 · Shift+Enter 换行',
        editPersona: '编辑 Bot',
        deleteBot: '删除',
        dismiss: '知道了',
        botCreated: '已创建「{name}」，它的独立会话已准备好。',
        personaUpdated: 'BOT.md 已保存。下一轮对话将使用新的人格设定。',
        chatMeta: '{model} · 独立 Agent 会话',
        storageHint: '名册目录：{path}/.bot-studio',
        createTitle: '创建 Bot',
        templatesLabel: '从模板创建',
        templateNone: '不使用模板（手动填写）',
        templatesLoading: '正在读取模板…',
        templatesUnavailable: '模板读取失败，仍可手动填写。',
        templateHint: '选择模板会填充名称、模型建议和 BOT.md；创建前仍可编辑。',
        templateApplied: '已填入「{name}」模板；创建的是独立副本，之后修改不会影响模板。',
        templateModelSuggestion: '模型建议：当前默认模型 {model}（已随模板填入，可修改）。',
        nameLabel: 'Bot 名称',
        namePlaceholder: '例如：测试Bot',
        modelLabel: '模型',
        modelPlaceholder: '输入模型 ID',
        modelHint: '当前默认模型：{model}。',
        modelHintSession: '默认取当前会话的模型：{model}。',
        modelPickerHint: '可随时切换；Bot 的会话会按所选模型运行。',
        modelCustomOption: '自定义模型 ID…',
        modelCustomLabel: '模型 ID',
        modelCustomHint: '手动输入的模型 ID 必须被某个提供方支持；若有多个提供方提供同一 ID，需要写提供方。',
        modelCustomBack: '返回模型列表',
        modelPlaceholderOption: '选择模型…',
        modelNoDefault: '当前没有可用的默认模型，请手动填写模型 ID。',
        catalogLoading: '正在读取当前可用模型…',
        catalogUnavailable: '暂时无法读取模型目录；仍可手动填写模型 ID。',
        personalityLabel: '人格描述',
        personalityPlaceholder: '例如：你是一个测试助手',
        personalityHint: '内容会写入该 Bot 的 BOT.md，并作为它的系统提示词。',
        cancel: '取消',
        creating: '正在创建…',
        createSubmit: '创建 Bot',
        editTitle: '编辑 BOT.md',
        editHint: '模型切换立即生效；BOT.md 从下一轮对话起生效，都无需重启。',
        saving: '正在保存…',
        savePersona: '保存修改',
        modelUpdated: '模型已切换为 {model}。',
        modelSwitchLabel: '模型',
        groupDelete: '删除群聊',
        groupDeleteTitle: '删除群聊？',
        groupDeleteConfirm: '将删除群聊「{name}」及其 {count} 条消息。成员 Bot、它们的单聊和已创建的工单都不受影响，工单仍保留在任务列表中。此操作不可撤销。',
        groupDeleting: '正在删除…',
        groupDeleted: '已删除群聊「{name}」。',
        deleteTitle: '删除 Bot？',
        deleteConfirm: '将从当前工作区移除「{name}」的 BOT.md 和元数据。已产生的 DSH 会话日志不会被删除。此操作不可撤销。',
        deleting: '正在删除…',
        confirmDelete: '删除 Bot',
        closeDialog: '关闭对话框',
        botsSection: 'Bot 单聊',
        groupSection: '群聊',
        createGroup: '创建群聊',
        createGroupTitle: '创建群聊',
        groupNameLabel: '群聊名称',
        groupNamePlaceholder: '例如：验收群',
        groupMembersLabel: '选择 Bot（至少 2 个）',
        groupMembersHint: '只有被 @ 的 Bot 才会回复，其他成员不会被唤醒。',
        groupSelectionCount: '已选择 {count} 个',
        groupNeedTwo: '至少需要选择两个 Bot。',
        noGroups: '还没有群聊',
        groupSubtitle: '{count} 位成员 · 只有被 @ 的 Bot 会回复',
        groupLoading: '正在打开群聊…',
        groupErrorTitle: '无法打开这个群聊',
        groupMessagesLabel: '群聊消息',
        groupEmptyTitle: '在群里 @ 一个 Bot 开始对话',
        groupEmptyBody: '点击下面的成员按钮插入 @ 提及；只有被 @ 的 Bot 会回复。',
        groupMentionLabel: '选择要 @ 的 Bot',
        groupMentionHint: '点击成员插入 @ 提及',
        groupPlaceholder: '输入消息，用 @Bot 名称提及…',
        groupComposerHint: '仅被 @ 的 Bot 会回复 · Enter 发送 · Shift+Enter 换行',
        groupSending: '正在等待群聊回复…',
        groupCreated: '已创建群聊「{name}」。',
        groupPartialError: '部分 Bot 未能回复：{detail}',
        controllerBadge: '总控',
        makeController: '设为总控',
        controllerOn: '取消总控',
        controllerLabel: '设为总控 Bot',
        controllerHint: '总控 Bot 可以使用 studio_assign 创建工单，并用 studio_review_ticket 验收或退回。',
        controllerUpdated: '总控角色已更新。',
        ticketsTitle: '任务工单',
        ticketsForBotTitle: '我的工单',
        ticketsForWorkspaceTitle: '工作区工单',
        ticketsEmptyGroup: '还没有工单。',
        ticketsEmptyGroupHint: '总控 Bot 可以调用 studio_assign 创建并分派工单。',
        ticketsEmptyBot: '暂时没有指派给你的工单。',
        ticketAssignee: '负责人：{name}',
        ticketCreatedBy: '创建者：{name}',
        ticketAcceptance: '验收标准',
        ticketEvidence: '提交的证据',
        ticketEvidenceFile: '证据（文件路径或文字说明）',
        ticketEvidencePlaceholder: '例如：报告已生成到 docs/result.md；或描述完成情况和验证结果',
        ticketEvidenceHint: '必填。请填写可核验的文件路径或文字说明。',
        ticketFeedback: '退回意见',
        ticketFeedbackLabel: '退回意见（可选）',
        ticketFeedbackPlaceholder: '说明需要补充或修改的内容',
        ticketWaitingReview: '等待总控验收',
        ticketStart: '开始处理',
        ticketRework: '开始返工',
        ticketSubmit: '提交验收',
        ticketApprove: '通过验收',
        ticketReturn: '退回修改',
        ticketSubmitTitle: '提交验收',
        ticketReturnTitle: '退回修改',
        ticketSubmitAction: '提交验收',
        ticketReturnAction: '确认退回',
        ticketSubmitting: '正在提交…',
        ticketReturning: '正在退回…',
        ticketNoticeStarted: '{id} 已开始处理。',
        ticketNoticeSubmitted: '{id} 的证据已提交，等待验收。',
        ticketNoticeApproved: '{id} 已通过验收。',
        ticketNoticeReturned: '{id} 已退回修改。',
        'ticketStatus.pending': '待开始',
        'ticketStatus.in_progress': '处理中',
        'ticketStatus.pending_acceptance': '待验收',
        'ticketStatus.done': '已完成',
        'ticketStatus.returned': '已退回',
        'error.network': '无法连接到 Bot Studio 后端。请确认插件仍在运行。',
        'error.invalid-input': '请检查填写的内容。',
        'error.invalid-bot-id': 'Bot 标识无效。',
        'error.bot-not-found': '这个 Bot 已不在名册中。',
        'error.bot-name-exists': '这个工作区里已经有同名的 Bot。',
        'error.bot-busy': '这个 Bot 正在回复，请稍候。',
        'error.workspace-required': '缺少工作区信息。',
        'error.workspace-not-found': '工作区不存在或已移除。',
        'error.workspace-path-required': '请填写目录路径。',
        'error.workspace-path-relative': '请填写绝对路径（例如 D:\\my-project 或 /home/me/project）。',
        'error.workspace-path-missing': '这个目录不存在，请检查路径。',
        'error.workspace-path-not-directory': '这个路径不是目录。',
        'error.workspace-path-forbidden': '没有权限读取这个目录。',
        'error.model-not-found': '模型 ID 不可用，请检查后重试。',
        'error.model-ambiguous': '这个模型 ID 属于多个提供方，请指定提供方。',
        'error.model-unavailable': '当前没有可用的模型提供方。',
        'error.bot-meta-invalid': 'Bot 元数据损坏，无法读取。',
        'error.service-stopping': '插件正在重新加载，请稍后再试。',
        'error.model-error': '模型调用失败：{detail}',
        'error.chat-failed': '发送失败：{detail}',
        'error.group-partial': '部分 Bot 未能回复：{detail}',
        'error.group-busy': '这个群聊正在等待回复，请稍候。',
        'error.group-not-found': '群聊不存在或已移除。',
        'error.group-name-exists': '这个工作区里已经有同名的群聊。',
        'error.group-members-required': '请至少选择两个 Bot。',
        'error.group-membership-changed': '被 @ 的 Bot 已不在这个群聊中。',
        'error.group-meta-invalid': '群聊数据损坏，无法读取。',
        'error.invalid-group-id': '群聊标识无效。',
        'error.invalid-ticket-id': '工单标识无效。',
        'error.ticket-not-found': '这张工单不存在。',
        'error.ticket-forbidden': '只有被指派的 Bot 可以更新这张工单。',
        'error.ticket-store-invalid': '工单数据损坏，无法读取。',
        'error.controller-only': '只有总控 Bot 可以执行这个操作。',
        'error.invalid-transition': '当前工单状态不能执行这个操作。',
        'error.assignee-not-found': '找不到指定名称的 Bot。',
        'error.assignee-ambiguous': '有多个同名 Bot，无法按名称判断负责人；请先让名称唯一。',
        'error.group-member-name-ambiguous': '同一个群聊不能加入两个同名的 Bot。',
        'error.template-not-found': '找不到这个 Bot 模板。',
        'error.template-invalid': 'Bot 模板无法读取或已损坏。',
        'error.bot-session-busy': '这个 Bot 的会话仍被另一个运行实例占用，请稍后重试或重启 DSH。',
        'error.unknown': '操作失败：{detail}',
      },
      en: {
        title: 'Bot Studio',
        subtitle: 'Roster, groups, and tickets',
        rosterLabel: 'Bot roster',
        workspace: 'Workspace',
        workspaceCustomOption: 'Custom path…',
        workspacePathTitle: 'Choose a workspace path',
        workspacePathLabel: 'Absolute directory path',
        workspacePathPlaceholder: 'e.g. D:\\my-project',
        workspacePathHint: 'Enter an existing directory. It is added to DSH’s workspace list and selected here immediately.',
        workspacePathBrowse: 'Browse…',
        workspacePathBrowsing: 'Waiting for the picker…',
        workspacePathAdd: 'Add and select',
        workspacePathAdding: 'Opening…',
        create: 'Create bot',
        refresh: 'Refresh',
        loadingWorkspaces: 'Loading workspaces…',
        noWorkspace: 'No workspace is available. Add or open a workspace in DeepSeek Harness first.',
        loadingBots: 'Loading the bot roster…',
        rosterError: 'Could not load the bot roster',
        emptyRoster: 'The roster is empty',
        emptyTitle: 'No bots yet',
        emptyBody: 'Create a bot, write its BOT.md persona, and start a single chat.',
        selectTitle: 'Select a bot or group',
        selectBody: 'Open a bot single chat or a group from the left.',
        retry: 'Retry',
        loadingChat: 'Opening the single chat…',
        chatErrorTitle: 'Could not open this single chat',
        newChatHint: 'Send {name} the first message',
        newChatBody: 'Replies are generated by its DeepSeek Harness Agent.',
        messagesLabel: 'Single chat messages',
        you: 'You',
        thinking: 'Thinking',
        messagePlaceholder: 'Message {name}…',
        messageLabel: 'Message',
        send: 'Send',
        sending: 'Waiting for the reply…',
        composerHint: 'Enter to send · Shift+Enter for a new line',
        editPersona: 'Edit bot',
        deleteBot: 'Delete',
        dismiss: 'Dismiss',
        botCreated: 'Created “{name}”. Its independent session is ready.',
        personaUpdated: 'BOT.md saved. The new persona takes effect on the next turn.',
        chatMeta: '{model} · Independent Agent session',
        storageHint: 'Roster directory: {path}/.bot-studio',
        createTitle: 'Create bot',
        templatesLabel: 'Create from template',
        templateNone: 'No template (fill manually)',
        templatesLoading: 'Loading templates…',
        templatesUnavailable: 'Could not load templates; you can still fill the form manually.',
        templateHint: 'A template fills the name, model suggestion, and BOT.md. You can still edit everything before creating.',
        templateApplied: 'Filled from the “{name}” template. The new Bot gets an independent copy; edits never change the template.',
        templateModelSuggestion: 'Suggested model: the current default, {model} (prefilled by the template and editable).',
        nameLabel: 'Bot name',
        namePlaceholder: 'e.g. Test Bot',
        modelLabel: 'Model',
        modelPlaceholder: 'Enter a model ID',
        modelHint: 'Global default model: {model}.',
        modelHintSession: 'Defaults to the model of your current DSH conversation: {model}.',
        modelPickerHint: 'You can change it any time; the Bot runs on the selected model.',
        modelCustomOption: 'Custom model ID…',
        modelCustomLabel: 'Model ID',
        modelCustomHint: 'The ID must be supported by a provider; when several providers offer it, name the provider as well.',
        modelCustomBack: 'Back to the model list',
        modelPlaceholderOption: 'Choose a model…',
        modelNoDefault: 'No default model is available; enter a model ID manually.',
        catalogLoading: 'Loading the available models…',
        catalogUnavailable: 'The model catalog is unavailable; you can still enter a model ID manually.',
        personalityLabel: 'Persona',
        personalityPlaceholder: 'e.g. You are a test assistant',
        personalityHint: 'This text is written to the bot\u2019s BOT.md and used as its system prompt.',
        cancel: 'Cancel',
        creating: 'Creating…',
        createSubmit: 'Create bot',
        editTitle: 'Edit BOT.md',
        editHint: 'Model changes apply immediately; BOT.md applies from the next turn. Neither needs a restart.',
        saving: 'Saving…',
        savePersona: 'Save changes',
        modelUpdated: 'Model switched to {model}.',
        modelSwitchLabel: 'Model',
        groupDelete: 'Delete group',
        groupDeleteTitle: 'Delete group?',
        groupDeleteConfirm: 'This deletes the group “{name}” and its {count} messages. Member bots, their single chats, and existing tickets are kept, and those tickets stay in the task list. This cannot be undone.',
        groupDeleting: 'Deleting…',
        groupDeleted: 'Deleted the group “{name}”.',
        deleteTitle: 'Delete bot?',
        deleteConfirm: 'This removes “{name}”, its BOT.md, and its metadata from the current workspace. Existing DSH session logs are kept. This cannot be undone.',
        deleting: 'Deleting…',
        confirmDelete: 'Delete bot',
        closeDialog: 'Close dialog',
        botsSection: 'Bot single chats',
        groupSection: 'Groups',
        createGroup: 'Create group',
        createGroupTitle: 'Create group',
        groupNameLabel: 'Group name',
        groupNamePlaceholder: 'e.g. Review group',
        groupMembersLabel: 'Select bots (at least 2)',
        groupMembersHint: 'Only a mentioned bot replies. Other members are never woken.',
        groupSelectionCount: '{count} selected',
        groupNeedTwo: 'Select at least two bots.',
        noGroups: 'No groups yet',
        groupSubtitle: '{count} members · Only mentioned bots reply',
        groupLoading: 'Opening the group…',
        groupErrorTitle: 'Could not open this group',
        groupMessagesLabel: 'Group messages',
        groupEmptyTitle: 'Mention a bot to start the group chat',
        groupEmptyBody: 'Use a member button below to insert an @ mention. Only mentioned bots reply.',
        groupMentionLabel: 'Choose a bot to mention',
        groupMentionHint: 'Click a member to insert an @ mention',
        groupPlaceholder: 'Message the group, mentioning a bot with @…',
        groupComposerHint: 'Only mentioned bots reply · Enter to send · Shift+Enter for a new line',
        groupSending: 'Waiting for group replies…',
        groupCreated: 'Created group “{name}”.',
        groupPartialError: 'Some bots could not reply: {detail}',
        controllerBadge: 'Controller',
        makeController: 'Make controller',
        controllerOn: 'Remove controller',
        controllerLabel: 'Make this the controller bot',
        controllerHint: 'The controller bot can create tickets with studio_assign and accept or return them with studio_review_ticket.',
        controllerUpdated: 'Controller role updated.',
        ticketsTitle: 'Task tickets',
        ticketsForBotTitle: 'My tickets',
        ticketsForWorkspaceTitle: 'Workspace tickets',
        ticketsEmptyGroup: 'No tickets yet.',
        ticketsEmptyGroupHint: 'The controller bot can call studio_assign to create and assign one.',
        ticketsEmptyBot: 'No tickets are assigned to this bot yet.',
        ticketAssignee: 'Assignee: {name}',
        ticketCreatedBy: 'Created by: {name}',
        ticketAcceptance: 'Acceptance criteria',
        ticketEvidence: 'Submitted evidence',
        ticketEvidenceFile: 'Evidence (file path or text explanation)',
        ticketEvidencePlaceholder: 'e.g. Report generated at docs/result.md; or describe what was done and how it was verified',
        ticketEvidenceHint: 'Required. Give a checkable file path or a clear text explanation.',
        ticketFeedback: 'Return feedback',
        ticketFeedbackLabel: 'Return feedback (optional)',
        ticketFeedbackPlaceholder: 'Explain what needs to be added or changed',
        ticketWaitingReview: 'Waiting for controller acceptance',
        ticketStart: 'Start',
        ticketRework: 'Start rework',
        ticketSubmit: 'Submit for acceptance',
        ticketApprove: 'Accept',
        ticketReturn: 'Return for changes',
        ticketSubmitTitle: 'Submit for acceptance',
        ticketReturnTitle: 'Return for changes',
        ticketSubmitAction: 'Submit',
        ticketReturnAction: 'Return ticket',
        ticketSubmitting: 'Submitting…',
        ticketReturning: 'Returning…',
        ticketNoticeStarted: '{id} started.',
        ticketNoticeSubmitted: '{id} evidence submitted and is awaiting acceptance.',
        ticketNoticeApproved: '{id} accepted.',
        ticketNoticeReturned: '{id} returned for changes.',
        'ticketStatus.pending': 'Pending',
        'ticketStatus.in_progress': 'In progress',
        'ticketStatus.pending_acceptance': 'Awaiting acceptance',
        'ticketStatus.done': 'Done',
        'ticketStatus.returned': 'Returned',
        'error.network': 'Could not reach the Bot Studio backend. Make sure the plugin is still running.',
        'error.invalid-input': 'Check the values you entered.',
        'error.invalid-bot-id': 'The bot id is not valid.',
        'error.bot-not-found': 'This bot is no longer in the roster.',
        'error.bot-name-exists': 'A bot with this name already exists in this workspace.',
        'error.bot-busy': 'This bot is still replying. Try again in a moment.',
        'error.workspace-required': 'Workspace information is missing.',
        'error.workspace-not-found': 'This workspace does not exist or was removed.',
        'error.workspace-path-required': 'Enter a directory path.',
        'error.workspace-path-relative': 'Enter an absolute path, such as D:\\my-project or /home/me/project.',
        'error.workspace-path-missing': 'That directory does not exist. Check the path.',
        'error.workspace-path-not-directory': 'That path is not a directory.',
        'error.workspace-path-forbidden': 'This directory cannot be read.',
        'error.model-not-found': 'That model ID is not available. Check it and try again.',
        'error.model-ambiguous': 'That model ID belongs to more than one provider; specify the provider.',
        'error.model-unavailable': 'No model provider is available.',
        'error.bot-meta-invalid': 'The bot metadata is damaged and cannot be read.',
        'error.service-stopping': 'The plugin is reloading. Try again shortly.',
        'error.model-error': 'Model request failed: {detail}',
        'error.chat-failed': 'Could not send the message: {detail}',
        'error.group-partial': 'Some bots could not reply: {detail}',
        'error.group-busy': 'This group is still waiting for a reply. Try again in a moment.',
        'error.group-not-found': 'This group does not exist or was removed.',
        'error.group-name-exists': 'A group with this name already exists in this workspace.',
        'error.group-members-required': 'Select at least two bots.',
        'error.group-membership-changed': 'A mentioned bot is no longer a member of this group.',
        'error.group-meta-invalid': 'The group data is damaged and cannot be read.',
        'error.invalid-group-id': 'The group id is not valid.',
        'error.invalid-ticket-id': 'The ticket id is not valid.',
        'error.ticket-not-found': 'This ticket does not exist.',
        'error.ticket-forbidden': 'Only the assigned bot can update this ticket.',
        'error.ticket-store-invalid': 'The ticket data is damaged and cannot be read.',
        'error.controller-only': 'Only the controller bot can perform this action.',
        'error.invalid-transition': 'The ticket cannot make that transition from its current status.',
        'error.assignee-not-found': 'No bot with that name was found.',
        'error.assignee-ambiguous': 'More than one Bot has that name, so the assignee is ambiguous. Rename the duplicates first.',
        'error.group-member-name-ambiguous': 'A group cannot contain two Bots with the same name.',
        'error.template-not-found': 'That Bot template was not found.',
        'error.template-invalid': 'The Bot templates could not be read or are damaged.',
        'error.bot-session-busy': 'This bot session is still held by another live instance. Try again shortly or restart DSH.',
        'error.unknown': 'The operation failed: {detail}',
      },
    }

    function readStorage(key) {
      try { return window.localStorage.getItem(key) || '' } catch { return '' }
    }

    function writeStorage(key, value) {
      try { window.localStorage.setItem(key, value) } catch { /* storage can be unavailable on file pages */ }
    }

    class TransportFailure extends Error {}
    class RemoteError extends Error {
      constructor(message, code, status) {
        super(message)
        this.name = 'RemoteError'
        this.code = code || 'unknown'
        this.status = status || 0
      }
    }

    let preferBridge = false
    /** Host client context, used for optional services such as the directory picker. */
    let studioCtx = null

    function directoryPickerService() {
      try {
        if (studioCtx === null || typeof studioCtx.get !== 'function') return undefined
        const service = studioCtx.get('uiWorkspace')
        return service && typeof service.pickDirectory === 'function' ? service : undefined
      } catch {
        return undefined
      }
    }

    async function jsonFetch(input, init) {
      let response
      try {
        response = await fetch(input, init)
      } catch (error) {
        throw new TransportFailure(error && error.message ? error.message : String(error))
      }
      const contentType = response.headers.get('content-type') || ''
      if (!contentType.includes('application/json')) throw new TransportFailure('Unexpected HTTP ' + response.status)
      let data
      try { data = await response.json() } catch { throw new TransportFailure('Response was not JSON') }
      if (!data || typeof data !== 'object') throw new TransportFailure('Unexpected response shape')
      if (!response.ok || data.ok === false) {
        const detail = data.error || {}
        throw new RemoteError(
          typeof detail.message === 'string' ? detail.message : 'HTTP ' + response.status,
          typeof detail.code === 'string' ? detail.code : 'http-' + response.status,
          response.status,
        )
      }
      return data
    }

    function directRequest(action, payload) {
      const ws = encodeURIComponent(payload.workspaceId || '')
      switch (action) {
        case 'catalog': return { url: API_BASE + '/catalog', init: { method: 'GET' } }
        case 'listTemplates': return { url: API_BASE + '/templates', init: { method: 'GET' } }
        case 'sessionContext': return { url: API_BASE + '/session', init: { method: 'GET' } }
        case 'openWorkspacePath': return { url: API_BASE + '/workspaces', init: { method: 'POST', body: JSON.stringify({ path: payload.path }) } }
        case 'listBots': return { url: API_BASE + '/bots?workspaceId=' + ws, init: { method: 'GET' } }
        case 'createBot': return { url: API_BASE + '/bots', init: { method: 'POST', body: JSON.stringify(payload) } }
        case 'getBot': return { url: API_BASE + '/bots/' + encodeURIComponent(payload.botId) + '?workspaceId=' + ws, init: { method: 'GET' } }
        case 'updateBot': return { url: API_BASE + '/bots/' + encodeURIComponent(payload.botId), init: { method: 'PATCH', body: JSON.stringify(payload) } }
        case 'deleteBot': return { url: API_BASE + '/bots/' + encodeURIComponent(payload.botId) + '?workspaceId=' + ws, init: { method: 'DELETE' } }
        case 'sendMessage': return { url: API_BASE + '/bots/' + encodeURIComponent(payload.botId) + '/messages', init: { method: 'POST', body: JSON.stringify(payload) } }
        case 'listGroups': return { url: API_BASE + '/groups?workspaceId=' + ws, init: { method: 'GET' } }
        case 'createGroup': return { url: API_BASE + '/groups', init: { method: 'POST', body: JSON.stringify(payload) } }
        case 'getGroup': return { url: API_BASE + '/groups/' + encodeURIComponent(payload.groupId) + '?workspaceId=' + ws, init: { method: 'GET' } }
        case 'deleteGroup': return { url: API_BASE + '/groups/' + encodeURIComponent(payload.groupId) + '?workspaceId=' + ws, init: { method: 'DELETE' } }
        case 'sendGroupMessage': return { url: API_BASE + '/groups/' + encodeURIComponent(payload.groupId) + '/messages', init: { method: 'POST', body: JSON.stringify(payload) } }
        case 'listTickets': return { url: API_BASE + '/tickets?workspaceId=' + ws, init: { method: 'GET' } }
        case 'startTicket': return { url: API_BASE + '/tickets/' + encodeURIComponent(payload.ticketId) + '/start', init: { method: 'POST', body: JSON.stringify(payload) } }
        case 'submitTicket': return { url: API_BASE + '/tickets/' + encodeURIComponent(payload.ticketId) + '/submit', init: { method: 'POST', body: JSON.stringify(payload) } }
        case 'reviewTicket': return { url: API_BASE + '/tickets/' + encodeURIComponent(payload.ticketId) + '/review', init: { method: 'POST', body: JSON.stringify(payload) } }
        default: throw new Error('Unknown Bot Studio action: ' + action)
      }
    }

    async function callDirect(action, payload) {
      const request = directRequest(action, payload)
      const headers = Object.assign({ accept: 'application/json' }, request.init.body === undefined ? {} : { 'content-type': 'application/json' })
      return jsonFetch(request.url, Object.assign({}, request.init, { headers }))
    }

    async function callBridge(action, payload) {
      return jsonFetch(BRIDGE_ENDPOINT, {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify({ action, payload }),
      })
    }

    async function callApi(action, payload = {}) {
      if (!preferBridge) {
        try {
          return await callDirect(action, payload)
        } catch (error) {
          if (error instanceof TransportFailure) preferBridge = true
          else throw error
        }
      }
      try {
        return await callBridge(action, payload)
      } catch (error) {
        if (error instanceof TransportFailure) throw new RemoteError(String(error.message || error), 'network', 0)
        throw error
      }
    }

    function errorText(error, t) {
      const code = error && error.code
      const detail = error && error.message ? error.message : String(error)
      if (code) {
        const key = 'error.' + code
        const translated = t(key, { detail })
        if (translated !== key) return translated
      }
      return t('error.unknown', { detail })
    }

    function filterTicketsForBot(allTickets, bot) {
      const tickets = Array.isArray(allTickets) ? allTickets : []
      return bot && bot.controller === true ? tickets : tickets.filter(ticket => ticket.assigneeBotId === bot.id)
    }

    function mentionedMembers(text, members) {
      const candidates = (Array.isArray(members) ? members : [])
        .filter(member => !member.missing && member.name)
        .slice().sort((left, right) => right.name.length - left.name.length)
      const found = []
      const seen = new Set()
      for (let index = 0; index < text.length; index += 1) {
        if (text[index] !== '@') continue
        for (const member of candidates) {
          if (!text.startsWith(member.name, index + 1)) continue
          const next = text[index + 1 + member.name.length] || ''
          if (/[A-Za-z0-9_]/.test(next)) continue
          if (!seen.has(member.id)) {
            seen.add(member.id)
            found.push(member)
          }
          index += member.name.length
          break
        }
      }
      return found
    }

    function Icon({ kind, size = 16 }) {
      const common = {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
        focusable: 'false', style: { display: 'block', flex: 'none' },
      }
      if (kind === 'robot') {
        return h('svg', common,
          h('path', { d: 'M12 7V4.5', key: 'a' }),
          h('circle', { cx: 12, cy: 3, r: 1.25, fill: 'currentColor', stroke: 'none', key: 'b' }),
          h('rect', { x: 4.25, y: 7.25, width: 15.5, height: 13, rx: 4.25, key: 'c' }),
          h('circle', { cx: 9, cy: 13, r: 1.15, fill: 'currentColor', stroke: 'none', key: 'd' }),
          h('circle', { cx: 15, cy: 13, r: 1.15, fill: 'currentColor', stroke: 'none', key: 'e' }),
          h('path', { d: 'M9.2 16.4c.85.75 1.78 1.12 2.8 1.12s1.95-.37 2.8-1.12', key: 'f' }),
        )
      }
      if (kind === 'plus') return h('svg', common, h('path', { d: 'M12 5v14M5 12h14', key: 'p' }))
      if (kind === 'refresh') return h('svg', common,
        h('path', { d: 'M20 7v5h-5', key: 'p1' }),
        h('path', { d: 'M19 12a7 7 0 1 0-2 5', key: 'p2' }),
      )
      if (kind === 'send') return h('svg', common, h('path', { d: 'M21 3 10.5 13.5M21 3l-6.2 18-4.3-7.5L3 9.2 21 3Z', key: 'p' }))
      if (kind === 'edit') return h('svg', common,
        h('path', { d: 'M12 20h9', key: 'p1' }),
        h('path', { d: 'M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4L16.5 3.5Z', key: 'p2' }),
      )
      if (kind === 'trash') return h('svg', common,
        h('path', { d: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', key: 'p' }),
      )
      if (kind === 'close') return h('svg', common, h('path', { d: 'M6 6l12 12M18 6 6 18', key: 'p' }))
      if (kind === 'alert') return h('svg', common,
        h('path', { d: 'M12 9v4M12 17h.01', key: 'p1' }),
        h('path', { d: 'M10.3 4.3 2.7 17.5A1.5 1.5 0 0 0 4 19.8h16a1.5 1.5 0 0 0 1.3-2.3L13.7 4.3a2 2 0 0 0-3.4 0Z', key: 'p2' }),
      )
      if (kind === 'group') return h('svg', common,
        h('circle', { cx: 9, cy: 8, r: 3, key: 'p1' }),
        h('path', { d: 'M3.5 20v-1.4A4.1 4.1 0 0 1 7.6 14.5h2.8a4.1 4.1 0 0 1 4.1 4.1V20', key: 'p2' }),
        h('path', { d: 'M15.5 5.3a3 3 0 0 1 0 5.4M17 14.6a4.1 4.1 0 0 1 3.5 4.1V20', key: 'p3' }),
      )
      return null
    }

    function Modal({ t, title, onClose, busy, small, children }) {
      const dialogRef = useRef(null)
      const onCloseRef = useRef(onClose)
      const busyRef = useRef(busy)
      onCloseRef.current = onClose
      busyRef.current = busy
      useEffect(() => {
        const previous = document.activeElement
        const dialog = dialogRef.current
        const target = dialog && (dialog.querySelector('[data-autofocus]') || dialog)
        if (target && typeof target.focus === 'function') target.focus()
        function onKey(event) {
          if (event.key === 'Escape') {
            if (!busyRef.current) {
              event.preventDefault()
              event.stopPropagation()
              onCloseRef.current()
            }
            return
          }
          if (event.key !== 'Tab' || !dialog) return
          const focusable = Array.from(dialog.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'))
            .filter(element => element.getClientRects().length > 0)
          if (focusable.length === 0) {
            event.preventDefault()
            dialog.focus()
            return
          }
          const first = focusable[0]
          const last = focusable[focusable.length - 1]
          if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first.focus()
          }
        }
        document.addEventListener('keydown', onKey, true)
        return () => {
          document.removeEventListener('keydown', onKey, true)
          if (previous && typeof previous.focus === 'function') previous.focus()
        }
      }, [])

      return h('div', {
        className: 'bs-overlay',
        onMouseDown: event => { if (event.target === event.currentTarget && !busy) onClose() },
      },
      h('div', {
        className: 'bs-dialog' + (small ? ' bs-dialog-sm' : ''),
        role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'bs-dialog-title', tabIndex: -1, ref: dialogRef,
      },
      h('div', { className: 'bs-dialog-head' },
        h('h2', { id: 'bs-dialog-title', className: 'bs-dialog-title' }, title),
        h('button', { type: 'button', className: 'bs-icon-button', onClick: onClose, disabled: busy, 'aria-label': t('closeDialog') }, h(Icon, { kind: 'close', size: 18 })),
      ),
      children))
    }

    const MODEL_CUSTOM = '__custom__'
    const WORKSPACE_CUSTOM = '__custom_path__'

    function modelKey(selection) {
      if (!selection || !selection.model) return ''
      return selection.provider ? selection.provider + '\u0000' + selection.model : '\u0000' + selection.model
    }

    function decodeModelKey(key) {
      const split = key.indexOf('\u0000')
      if (split < 0) return { model: key }
      const provider = key.slice(0, split)
      const model = key.slice(split + 1)
      return provider === '' ? { model } : { provider, model }
    }

    /**
     * A model catalog picker: grouped options for every known provider/model,
     * the current selection when the catalog does not list it, and a manual
     * entry for an ID the catalog has not seen yet.
     */
    function ModelPicker({ t, id, catalog, catalogLoading, catalogError, value, onChange, disabled, hint }) {
      const models = catalog && Array.isArray(catalog.models) ? catalog.models : []
      const providers = catalog && Array.isArray(catalog.providers) ? catalog.providers : []
      const currentKey = modelKey(value)
      const known = models.some(item => modelKey({ provider: item.provider, model: item.id }) === currentKey)
      // Manual entry is a user choice; an unknown model (or a still-empty catalog)
      // also needs the text input, but must not stick once the catalog arrives.
      const [manual, setManual] = useState(false)
      const custom = manual || models.length === 0 || (currentKey !== '' && !known)
      const [customModel, setCustomModel] = useState(value && value.model ? value.model : '')
      const currentModel = value && value.model ? value.model : ''
      useEffect(() => {
        if (!manual) setCustomModel(currentModel)
      }, [currentModel])
      const groups = []
      for (const item of models) {
        let group = groups.find(entry => entry.provider === item.provider)
        if (group === undefined) {
          const name = providers.find(provider => provider.id === item.provider)?.name || item.provider
          group = { provider: item.provider, name, items: [] }
          groups.push(group)
        }
        group.items.push(item)
      }
      function handleSelect(event) {
        const next = event.target.value
        if (next === MODEL_CUSTOM) {
          setManual(true)
          if (value && value.model) setCustomModel(value.model)
          onChange({ model: (value && value.model) || customModel })
          return
        }
        setManual(false)
        onChange(decodeModelKey(next))
      }
      function handleCustom(event) {
        const text = event.target.value
        setCustomModel(text)
        onChange({ model: text })
      }
      return h(React.Fragment, null,
        models.length > 0 && !custom
          ? h('select', {
              id, className: 'bs-select', value: currentKey, onChange: handleSelect, disabled, required: true,
            },
            currentKey === '' ? h('option', { value: '' }, t('modelPlaceholderOption')) : null,
            !known && currentKey !== '' ? h('option', { value: currentKey }, (value && value.model) || currentKey) : null,
            groups.map(group => h('optgroup', { key: group.provider, label: group.name },
              group.items.map(item => h('option', {
                key: item.provider + ':' + item.id, value: modelKey({ provider: item.provider, model: item.id }),
              }, item.id === item.name ? item.id : item.name + ' · ' + item.id)),
            )),
            h('option', { value: MODEL_CUSTOM }, t('modelCustomOption')),
          )
          : h('input', {
              id, className: 'bs-input', type: 'text', value: customModel, onChange: handleCustom,
              placeholder: t('modelPlaceholder'), maxLength: 200, required: true, disabled,
              autoComplete: 'off', spellCheck: false,
            }),
        custom
          ? h('div', { className: 'bs-model-actions' },
              h('p', { className: 'bs-help' }, t('modelCustomHint')),
              models.length > 0
                ? h('button', {
                    type: 'button', className: 'bs-button bs-button-sm',
                    onClick: () => {
                      setManual(false)
                      const first = models[0]
                      onChange(first ? { provider: first.provider, model: first.id } : { model: '' })
                    },
                    disabled,
                  }, t('modelCustomBack'))
                : null,
            )
          : null,
        h('p', { className: 'bs-help' }, catalogLoading ? t('catalogLoading') : hint),
        catalogError ? h('p', { className: 'bs-help' }, t('catalogUnavailable')) : null,
      )
    }

    /**
     * Compact catalog selector used in the single-chat header, so changing a
     * Bot's model after creation needs no dialog.
     */
    function ModelSelect({ t, id, catalog, value, disabled, onChange }) {
      const models = catalog && Array.isArray(catalog.models) ? catalog.models : []
      const providers = catalog && Array.isArray(catalog.providers) ? catalog.providers : []
      const currentKey = modelKey(value)
      const known = models.some(item => modelKey({ provider: item.provider, model: item.id }) === currentKey)
      const groups = []
      for (const item of models) {
        let group = groups.find(entry => entry.provider === item.provider)
        if (group === undefined) {
          const name = providers.find(provider => provider.id === item.provider)?.name || item.provider
          group = { provider: item.provider, name, items: [] }
          groups.push(group)
        }
        group.items.push(item)
      }
      return h('select', {
        id, className: 'bs-select bs-model-switch-select', value: currentKey,
        disabled: disabled || models.length === 0,
        onChange: event => onChange(decodeModelKey(event.target.value)),
        title: value && value.model ? value.model : undefined,
      },
      !known && currentKey !== '' ? h('option', { value: currentKey }, value && value.model ? value.model : currentKey) : null,
      groups.map(group => h('optgroup', { key: group.provider, label: group.name },
        group.items.map(item => h('option', {
          key: item.provider + ':' + item.id, value: modelKey({ provider: item.provider, model: item.id }),
        }, item.id === item.name ? item.id : item.name + ' · ' + item.id)),
      )))
    }

    function CreateForm({ t, catalog, catalogLoading, catalogError, sessionContext, templates, templatesLoading, templatesError, busy, error, onCancel, onSubmit }) {
      const suggested = sessionContext && sessionContext.suggestedModel ? sessionContext.suggestedModel : null
      const defaultModel = suggested && suggested.model
        ? suggested.model
        : (catalog.defaultModel && catalog.defaultModel.model ? catalog.defaultModel.model : '')
      const defaultSelection = suggested && suggested.model
        ? { provider: suggested.provider, model: suggested.model }
        : (catalog.defaultModel && catalog.defaultModel.model
            ? { provider: catalog.defaultModel.provider, model: catalog.defaultModel.model }
            : null)
      const templateOptions = Array.isArray(templates) ? templates : []
      const [name, setName] = useState('')
      const [modelSelection, setModelSelection] = useState(defaultSelection)
      const [persona, setPersona] = useState('')
      const [controller, setController] = useState(false)
      const [templateId, setTemplateId] = useState('')
      const modelTouched = useRef(false)
      const selectedTemplate = templateOptions.find(template => template.id === templateId)
      useEffect(() => {
        if (!modelTouched.current && defaultSelection && defaultSelection.model) setModelSelection(defaultSelection)
      }, [defaultModel])

      function handleTemplateChange(event) {
        const nextId = event.target.value
        setTemplateId(nextId)
        const template = templateOptions.find(item => item.id === nextId)
        if (!template) return
        setName(template.name)
        const suggested = template.modelSuggestion && template.modelSuggestion !== 'default'
          ? { model: template.modelSuggestion }
          : defaultSelection
        if (suggested && suggested.model) {
          setModelSelection(suggested)
          modelTouched.current = true
        } else {
          setModelSelection(null)
          modelTouched.current = false
        }
        setPersona(template.botMd)
        setController(template.controller === true)
      }

      function handleSubmit(event) {
        event.preventDefault()
        if (busy) return
        const model = modelSelection && modelSelection.model ? modelSelection.model : ''
        const payload = {
          name, model, controller,
          ...(modelSelection && modelSelection.provider ? { provider: modelSelection.provider } : {}),
        }
        if (selectedTemplate) {
          payload.templateId = selectedTemplate.id
          // Untouched template text is copied by the Host from the built-in file.
          if (persona !== selectedTemplate.botMd) payload.botMd = persona
        } else {
          payload.botMd = persona
        }
        onSubmit(payload)
      }

      return h('form', {
        className: 'bs-form',
        onSubmit: handleSubmit,
      },
      h('div', { className: 'bs-form-field' },
        h('label', { className: 'bs-field-label', htmlFor: 'bs-bot-template' }, t('templatesLabel')),
        h('select', {
          id: 'bs-bot-template', className: 'bs-select', value: templateId, onChange: handleTemplateChange,
          disabled: busy || templatesLoading || templatesError,
        },
        h('option', { value: '' }, templatesLoading ? t('templatesLoading') : t('templateNone')),
        templateOptions.map(template => h('option', { key: template.id, value: template.id }, template.name))),
        h('p', { className: 'bs-help' }, templatesError
          ? t('templatesUnavailable')
          : selectedTemplate
            ? t('templateApplied', { name: selectedTemplate.name })
            : t('templateHint')),
      ),
      h('div', { className: 'bs-form-field' },
        h('label', { className: 'bs-field-label', htmlFor: 'bs-bot-name' }, t('nameLabel')),
        h('input', {
          id: 'bs-bot-name', className: 'bs-input', type: 'text', value: name,
          onChange: event => setName(event.target.value), placeholder: t('namePlaceholder'),
          maxLength: 80, required: true, disabled: busy, autoComplete: 'off', 'data-autofocus': 'true',
        }),
      ),
      h('div', { className: 'bs-form-field' },
        h('label', { className: 'bs-field-label', htmlFor: 'bs-bot-model' }, t('modelLabel')),
        h(ModelPicker, {
          t, id: 'bs-bot-model', catalog, catalogLoading, catalogError,
          value: modelSelection, disabled: busy,
          hint: sessionContext && sessionContext.source === 'session'
            ? t('modelHintSession', { model: defaultModel })
            : defaultModel
              ? (selectedTemplate ? t('templateModelSuggestion', { model: defaultModel }) : t('modelHint', { model: defaultModel }))
              : t('modelNoDefault'),
          onChange: selection => { modelTouched.current = true; setModelSelection(selection) },
        }),
      ),
      h('div', { className: 'bs-form-field' },
        h('label', { className: 'bs-field-label', htmlFor: 'bs-bot-persona' }, t('personalityLabel')),
        h('textarea', {
          id: 'bs-bot-persona', className: 'bs-textarea', rows: 7, value: persona,
          onChange: event => setPersona(event.target.value), placeholder: t('personalityPlaceholder'),
          maxLength: 20000, required: true, disabled: busy,
        }),
        h('p', { className: 'bs-help' }, t('personalityHint')),
      ),
      h('label', { className: 'bs-controller-option', htmlFor: 'bs-bot-controller' },
        h('input', {
          id: 'bs-bot-controller', type: 'checkbox', checked: controller, disabled: busy,
          onChange: event => setController(event.target.checked),
        }),
        h('span', null,
          h('span', { className: 'bs-controller-option-title' }, t('controllerLabel')),
          h('span', { className: 'bs-controller-option-hint' }, t('controllerHint')),
        ),
      ),
      error ? h('p', { className: 'bs-dialog-error', role: 'alert' }, error) : null,
      h('div', { className: 'bs-dialog-actions' },
        h('button', { type: 'button', className: 'bs-button', onClick: onCancel, disabled: busy }, t('cancel')),
        h('button', { type: 'submit', className: 'bs-button bs-button-primary', disabled: busy }, busy ? t('creating') : t('createSubmit')),
      ))
    }

    function EditForm({ t, bot, catalog, catalogLoading, catalogError, busy, error, onCancel, onSubmit }) {
      const [persona, setPersona] = useState(bot.botMd || '')
      const [modelSelection, setModelSelection] = useState({ provider: bot.provider, model: bot.model })
      return h('form', {
        className: 'bs-form',
        onSubmit: event => {
          event.preventDefault()
          if (busy) return
          const model = modelSelection && modelSelection.model ? modelSelection.model : ''
          onSubmit({
            botMd: persona,
            model,
            ...(modelSelection && modelSelection.provider ? { provider: modelSelection.provider } : {}),
          })
        },
      },
      h('div', { className: 'bs-form-field' },
        h('label', { className: 'bs-field-label', htmlFor: 'bs-edit-model' }, t('modelLabel')),
        h(ModelPicker, {
          t, id: 'bs-edit-model', catalog, catalogLoading, catalogError,
          value: modelSelection, disabled: busy, hint: t('modelPickerHint'),
          onChange: setModelSelection,
        }),
      ),
      h('div', { className: 'bs-form-field' },
        h('label', { className: 'bs-field-label', htmlFor: 'bs-edit-persona' }, 'BOT.md'),
        h('textarea', {
          id: 'bs-edit-persona', className: 'bs-textarea', rows: 12, value: persona,
          onChange: event => setPersona(event.target.value), maxLength: 20000, required: true,
          disabled: busy, spellCheck: false, 'data-autofocus': 'true',
        }),
        h('p', { className: 'bs-help' }, t('editHint')),
      ),
      error ? h('p', { className: 'bs-dialog-error', role: 'alert' }, error) : null,
      h('div', { className: 'bs-dialog-actions' },
        h('button', { type: 'button', className: 'bs-button', onClick: onCancel, disabled: busy }, t('cancel')),
        h('button', { type: 'submit', className: 'bs-button bs-button-primary', disabled: busy }, busy ? t('saving') : t('savePersona')),
      ))
    }

    function DeleteConfirm({ t, bot, busy, error, onCancel, onConfirm }) {
      return h('div', null,
        h('p', { className: 'bs-dialog-confirm' }, t('deleteConfirm', { name: bot.name })),
        error ? h('p', { className: 'bs-dialog-error', role: 'alert' }, error) : null,
        h('div', { className: 'bs-dialog-actions' },
          h('button', { type: 'button', className: 'bs-button', onClick: onCancel, disabled: busy, 'data-autofocus': 'true' }, t('cancel')),
          h('button', { type: 'button', className: 'bs-button bs-button-danger', onClick: onConfirm, disabled: busy }, busy ? t('deleting') : t('confirmDelete')),
        ))
    }

    function WorkspacePathForm({ t, busy, error, onCancel, onSubmit, onPick }) {
      const [path, setPath] = useState('')
      const [picking, setPicking] = useState(false)
      async function browse() {
        if (busy || picking) return
        setPicking(true)
        try {
          const picked = await onPick()
          if (typeof picked === 'string' && picked !== '') setPath(picked)
        } finally {
          setPicking(false)
        }
      }
      return h('form', {
        className: 'bs-form',
        onSubmit: event => { event.preventDefault(); if (!busy && path.trim() !== '') onSubmit({ path }) },
      },
      h('div', { className: 'bs-form-field' },
        h('label', { className: 'bs-field-label', htmlFor: 'bs-workspace-path' }, t('workspacePathLabel')),
        h('div', { className: 'bs-path-row' },
          h('input', {
            id: 'bs-workspace-path', className: 'bs-input', type: 'text', value: path,
            onChange: event => setPath(event.target.value), placeholder: t('workspacePathPlaceholder'),
            maxLength: 4096, required: true, disabled: busy, autoComplete: 'off', spellCheck: false,
            'data-autofocus': 'true',
          }),
          onPick
            ? h('button', {
                type: 'button', className: 'bs-button', onClick: browse, disabled: busy || picking,
              }, picking ? t('workspacePathBrowsing') : t('workspacePathBrowse'))
            : null,
        ),
        h('p', { className: 'bs-help' }, t('workspacePathHint')),
      ),
      error ? h('p', { className: 'bs-dialog-error', role: 'alert' }, error) : null,
      h('div', { className: 'bs-dialog-actions' },
        h('button', { type: 'button', className: 'bs-button', onClick: onCancel, disabled: busy }, t('cancel')),
        h('button', { type: 'submit', className: 'bs-button bs-button-primary', disabled: busy || path.trim() === '' }, busy ? t('workspacePathAdding') : t('workspacePathAdd')),
      ))
    }

    function DeleteGroupConfirm({ t, group, busy, error, onCancel, onConfirm }) {
      return h('div', null,
        h('p', { className: 'bs-dialog-confirm' }, t('groupDeleteConfirm', { name: group.name, count: group.messageCount || 0 })),
        error ? h('p', { className: 'bs-dialog-error', role: 'alert' }, error) : null,
        h('div', { className: 'bs-dialog-actions' },
          h('button', { type: 'button', className: 'bs-button', onClick: onCancel, disabled: busy, 'data-autofocus': 'true' }, t('cancel')),
          h('button', { type: 'button', className: 'bs-button bs-button-danger', onClick: onConfirm, disabled: busy }, busy ? t('groupDeleting') : t('groupDelete')),
        ))
    }

    function CreateGroupForm({ t, bots, busy, error, onCancel, onSubmit }) {
      const [name, setName] = useState('')
      const [selected, setSelected] = useState([])
      const toggle = id => setSelected(previous => previous.includes(id)
        ? previous.filter(item => item !== id)
        : previous.concat([id]))
      const canSubmit = name.trim() !== '' && selected.length >= 2
      return h('form', {
        className: 'bs-form',
        onSubmit: event => { event.preventDefault(); if (!busy && canSubmit) onSubmit({ name, memberIds: selected }) },
      },
      h('div', { className: 'bs-form-field' },
        h('label', { className: 'bs-field-label', htmlFor: 'bs-group-name' }, t('groupNameLabel')),
        h('input', {
          id: 'bs-group-name', className: 'bs-input', type: 'text', value: name,
          onChange: event => setName(event.target.value), placeholder: t('groupNamePlaceholder'),
          maxLength: 80, required: true, disabled: busy, autoComplete: 'off', 'data-autofocus': 'true',
        }),
      ),
      h('div', { className: 'bs-form-field' },
        h('span', { className: 'bs-field-label' }, t('groupMembersLabel')),
        h('div', { className: 'bs-check-list', role: 'group', 'aria-label': t('groupMembersLabel') },
          bots.length === 0
            ? h('p', { className: 'bs-help' }, t('groupNeedTwo'))
            : bots.map(bot => h('label', { className: 'bs-check-row', key: bot.id },
                h('input', {
                  type: 'checkbox', checked: selected.includes(bot.id), disabled: busy,
                  onChange: () => toggle(bot.id),
                }),
                h('span', { className: 'bs-check-name' }, bot.name,
                  bot.controller === true ? h('span', { className: 'bs-badge' }, t('controllerBadge')) : null),
                h('span', { className: 'bs-check-model' }, bot.model),
              )),
        ),
        h('p', { className: 'bs-help' }, selected.length < 2
          ? t('groupNeedTwo')
          : t('groupSelectionCount', { count: selected.length }) + ' · ' + t('groupMembersHint')),
      ),
      error ? h('p', { className: 'bs-dialog-error', role: 'alert' }, error) : null,
      h('div', { className: 'bs-dialog-actions' },
        h('button', { type: 'button', className: 'bs-button', onClick: onCancel, disabled: busy }, t('cancel')),
        h('button', { type: 'submit', className: 'bs-button bs-button-primary', disabled: busy || !canSubmit }, busy ? t('creating') : t('createGroup')),
      ))
    }

    function TicketCard({ t, ticket, busy, canReview, onStart, onSubmit, onApprove, onReturn }) {
      const criteria = Array.isArray(ticket.acceptance) ? ticket.acceptance : []
      const status = String(ticket.status || 'pending')
      const actions = []
      if (status === 'pending' || status === 'returned') {
        actions.push(h('button', {
          key: 'start', type: 'button', className: 'bs-button bs-button-primary bs-button-sm',
          disabled: busy, onClick: () => onStart(ticket), 'aria-label': ticket.id + ' · ' + (status === 'returned' ? t('ticketRework') : t('ticketStart')),
        }, status === 'returned' ? t('ticketRework') : t('ticketStart')))
      } else if (status === 'in_progress') {
        actions.push(h('button', {
          key: 'submit', type: 'button', className: 'bs-button bs-button-primary bs-button-sm',
          disabled: busy, onClick: () => onSubmit(ticket), 'aria-label': ticket.id + ' · ' + t('ticketSubmit'),
        }, t('ticketSubmit')))
      } else if (status === 'pending_acceptance' && canReview) {
        actions.push(h('button', {
          key: 'approve', type: 'button', className: 'bs-button bs-button-primary bs-button-sm',
          disabled: busy, onClick: () => onApprove(ticket), 'aria-label': ticket.id + ' · ' + t('ticketApprove'),
        }, t('ticketApprove')))
        actions.push(h('button', {
          key: 'return', type: 'button', className: 'bs-button bs-button-danger bs-button-sm',
          disabled: busy, onClick: () => onReturn(ticket), 'aria-label': ticket.id + ' · ' + t('ticketReturn'),
        }, t('ticketReturn')))
      }
      const accessibleLabel = [ticket.id, ticket.title, t('ticketStatus.' + status), t('ticketAssignee', { name: ticket.assignee })].join(' · ')
      return h('article', { className: 'bs-ticket', 'data-ticket-id': ticket.id, 'data-status': status, 'aria-label': accessibleLabel },
        h('div', { className: 'bs-ticket-head' },
          h('span', { className: 'bs-ticket-id' }, ticket.id),
          h('span', { className: 'bs-ticket-status', 'data-status': status }, t('ticketStatus.' + status)),
        ),
        h('h3', { className: 'bs-ticket-title' }, ticket.title),
        h('p', { className: 'bs-ticket-meta' }, t('ticketAssignee', { name: ticket.assignee })
          + (ticket.createdBy ? ' · ' + t('ticketCreatedBy', { name: ticket.createdBy }) : '')),
        h('p', { className: 'bs-ticket-desc' }, ticket.description),
        criteria.length > 0 ? h('div', { className: 'bs-ticket-block' },
          h('span', { className: 'bs-ticket-block-label' }, t('ticketAcceptance')),
          h('ul', null, criteria.map((item, index) => h('li', { key: String(index) }, item))),
        ) : null,
        ticket.evidence ? h('div', { className: 'bs-ticket-block' },
          h('span', { className: 'bs-ticket-block-label' }, t('ticketEvidence')),
          h('p', null, ticket.evidence),
        ) : null,
        status === 'returned' && ticket.feedback ? h('div', { className: 'bs-ticket-block' },
          h('span', { className: 'bs-ticket-block-label' }, t('ticketFeedback')),
          h('p', null, ticket.feedback),
        ) : null,
        status === 'pending_acceptance' && !canReview
          ? h('p', { className: 'bs-ticket-meta', style: { marginTop: '7px' } }, t('ticketWaitingReview'))
          : null,
        actions.length > 0 ? h('div', { className: 'bs-ticket-actions' }, actions) : null,
      )
    }

    function SubmitTicketForm({ t, ticket, busy, error, onCancel, onSubmit }) {
      const [evidence, setEvidence] = useState('')
      return h('form', {
        className: 'bs-form',
        onSubmit: event => { event.preventDefault(); if (!busy && evidence.trim() !== '') onSubmit({ evidence }) },
      },
      h('p', { className: 'bs-dialog-confirm' }, ticket.id + ' · ' + ticket.title),
      h('div', { className: 'bs-form-field' },
        h('label', { className: 'bs-field-label', htmlFor: 'bs-ticket-evidence' }, t('ticketEvidenceFile')),
        h('textarea', {
          id: 'bs-ticket-evidence', className: 'bs-textarea', rows: 6, value: evidence,
          onChange: event => setEvidence(event.target.value), placeholder: t('ticketEvidencePlaceholder'),
          maxLength: 8000, required: true, disabled: busy, 'data-autofocus': 'true',
        }),
        h('p', { className: 'bs-help' }, t('ticketEvidenceHint')),
      ),
      error ? h('p', { className: 'bs-dialog-error', role: 'alert' }, error) : null,
      h('div', { className: 'bs-dialog-actions' },
        h('button', { type: 'button', className: 'bs-button', onClick: onCancel, disabled: busy }, t('cancel')),
        h('button', { type: 'submit', className: 'bs-button bs-button-primary', disabled: busy || evidence.trim() === '' }, busy ? t('ticketSubmitting') : t('ticketSubmitAction')),
      ))
    }

    function ReturnTicketForm({ t, ticket, busy, error, onCancel, onSubmit }) {
      const [feedback, setFeedback] = useState('')
      return h('form', {
        className: 'bs-form',
        onSubmit: event => { event.preventDefault(); if (!busy) onSubmit({ feedback }) },
      },
      h('p', { className: 'bs-dialog-confirm' }, ticket.id + ' · ' + ticket.title),
      h('div', { className: 'bs-form-field' },
        h('label', { className: 'bs-field-label', htmlFor: 'bs-ticket-feedback' }, t('ticketFeedbackLabel')),
        h('textarea', {
          id: 'bs-ticket-feedback', className: 'bs-textarea', rows: 4, value: feedback,
          onChange: event => setFeedback(event.target.value), placeholder: t('ticketFeedbackPlaceholder'),
          maxLength: 2000, disabled: busy, 'data-autofocus': 'true',
        }),
      ),
      error ? h('p', { className: 'bs-dialog-error', role: 'alert' }, error) : null,
      h('div', { className: 'bs-dialog-actions' },
        h('button', { type: 'button', className: 'bs-button', onClick: onCancel, disabled: busy }, t('cancel')),
        h('button', { type: 'submit', className: 'bs-button bs-button-danger', disabled: busy }, busy ? t('ticketReturning') : t('ticketReturnAction')),
      ))
    }

    function BotStudioIcon({ size = 16 }) {
      return h(Icon, { kind: 'robot', size })
    }

    function BotStudioPanel({ useWorkspaces, t }) {
      const workspaceSnapshot = useWorkspaces(snapshot => snapshot)
      const workspaceItems = workspaceSnapshot && Array.isArray(workspaceSnapshot.items) ? workspaceSnapshot.items : []
      const [workspaceId, setWorkspaceId] = useState(() => readStorage(WORKSPACE_KEY))
      const [bots, setBots] = useState([])
      const [workspaceInfo, setWorkspaceInfo] = useState(null)
      const [listStatus, setListStatus] = useState('idle')
      const [listError, setListError] = useState(null)
      const [reloadNonce, setReloadNonce] = useState(0)
      const [catalog, setCatalog] = useState({ providers: [], models: [], defaultModel: null })
      const [catalogLoading, setCatalogLoading] = useState(true)
      const [catalogError, setCatalogError] = useState(false)
      const [templates, setTemplates] = useState([])
      const [templatesLoading, setTemplatesLoading] = useState(true)
      const [templatesError, setTemplatesError] = useState(false)
      const [sessionContext, setSessionContext] = useState(null)
      const [sessionContextRefresh, setSessionContextRefresh] = useState(0)
      const [selectedId, setSelectedId] = useState(null)
      const [detail, setDetail] = useState(null)
      const [detailStatus, setDetailStatus] = useState('idle')
      const [detailError, setDetailError] = useState(null)
      const [draft, setDraft] = useState('')
      const [sending, setSending] = useState(false)
      const [sendError, setSendError] = useState(null)
      const [notice, setNotice] = useState('')
      const [modal, setModal] = useState(null)
      const [modalBusy, setModalBusy] = useState(false)
      const [modalError, setModalError] = useState('')
      const [groups, setGroups] = useState([])
      const [selectedGroupId, setSelectedGroupId] = useState(null)
      const [groupDetail, setGroupDetail] = useState(null)
      const [groupStatus, setGroupStatus] = useState('idle')
      const [groupError, setGroupError] = useState(null)
      const [groupDraft, setGroupDraft] = useState('')
      const [groupSending, setGroupSending] = useState(false)
      const [groupSendError, setGroupSendError] = useState(null)
      const [groupPendingNames, setGroupPendingNames] = useState([])
      const [ticketBusy, setTicketBusy] = useState(false)
      const [ticketNotice, setTicketNotice] = useState(null)
      const detailToken = useRef(0)
      const groupToken = useRef(0)
      const ticketNoticeRef = useRef(null)
      const ticketNoticeSeq = useRef(0)
      const pendingWorkspace = useRef(null)
      const messagesRef = useRef(null)
      const groupMessagesRef = useRef(null)
      const mountedRef = useRef(true)

      const closeModal = useCallback(() => {
        if (modalBusy) return
        setModal(null)
        setModalError('')
      }, [modalBusy])

      useEffect(() => {
        mountedRef.current = true
        return () => {
          mountedRef.current = false
          detailToken.current += 1
          groupToken.current += 1
        }
      }, [])

      useEffect(() => {
        if (workspaceItems.length === 0) return
        if (workspaceId && workspaceItems.some(item => item.workspaceId === workspaceId)) {
          pendingWorkspace.current = null
          return
        }
        // A workspace added by path becomes visible through the DSH snapshot one
        // render later; keep the user's choice instead of snapping to the first row.
        if (workspaceId && pendingWorkspace.current === workspaceId) return
        if (!workspaceId || !workspaceItems.some(item => item.workspaceId === workspaceId)) {
          const next = workspaceItems[0].workspaceId
          setWorkspaceId(next)
          writeStorage(WORKSPACE_KEY, next)
          setSelectedId(null)
          setDetail(null)
          setDetailStatus('idle')
          setBots([])
          setGroups([])
          setWorkspaceInfo(null)
          setListError(null)
          setListStatus('loading')
          setTicketNotice(null)
          setSelectedGroupId(null)
          setGroupDetail(null)
          setGroupStatus('idle')
          setGroupError(null)
          groupToken.current += 1
          detailToken.current += 1
        }
      }, [workspaceItems, workspaceId])

      useEffect(() => {
        let ignore = false
        setCatalogLoading(true)
        setCatalogError(false)
        callApi('catalog').then(result => {
          if (ignore || !mountedRef.current) return
          const nextCatalog = {
            providers: Array.isArray(result.providers) ? result.providers : [],
            models: Array.isArray(result.models) ? result.models : [],
            defaultModel: result.defaultModel || null,
          }
          setCatalog(nextCatalog)
          setCatalogLoading(false)
        }).catch(() => {
          if (ignore || !mountedRef.current) return
          setCatalogLoading(false)
          setCatalogError(true)
        })
        return () => { ignore = true }
      }, [])

      useEffect(() => {
        let ignore = false
        setTemplatesLoading(true)
        setTemplatesError(false)
        callApi('listTemplates').then(result => {
          if (ignore || !mountedRef.current) return
          setTemplates(Array.isArray(result.templates) ? result.templates : [])
          setTemplatesLoading(false)
        }).catch(() => {
          if (ignore || !mountedRef.current) return
          setTemplatesLoading(false)
          setTemplatesError(true)
        })
        return () => { ignore = true }
      }, [])

      useEffect(() => {
        let ignore = false
        // The suggestion is refreshed whenever the panel mounts and whenever a
        // Bot is created, so it tracks the conversation the user is in.
        callApi('sessionContext').then(result => {
          if (ignore || !mountedRef.current) return
          setSessionContext({
            suggestedModel: result && result.suggestedModel ? result.suggestedModel : null,
            source: result && typeof result.source === 'string' ? result.source : 'none',
          })
        }).catch(() => {
          if (ignore || !mountedRef.current) return
          setSessionContext(null)
        })
        return () => { ignore = true }
      }, [sessionContextRefresh])

      useEffect(() => {
        if (!workspaceId) return undefined
        let ignore = false
        setListStatus('loading')
        setListError(null)
        Promise.all([
          callApi('listBots', { workspaceId }),
          callApi('listGroups', { workspaceId }),
        ]).then(([result, groupResult]) => {
          if (ignore || !mountedRef.current) return
          setBots(Array.isArray(result.bots) ? result.bots : [])
          setGroups(Array.isArray(groupResult.groups) ? groupResult.groups : [])
          setWorkspaceInfo(result.workspace || null)
          setListStatus('ready')
        }).catch(error => {
          if (ignore || !mountedRef.current) return
          setBots([])
          setGroups([])
          setWorkspaceInfo(null)
          setListError(error)
          setListStatus('error')
        })
        return () => { ignore = true }
      }, [workspaceId, reloadNonce])

      const openBot = useCallback(async botId => {
        if (!workspaceId) return
        const token = ++detailToken.current
        groupToken.current += 1
        setSelectedGroupId(null)
        setGroupDetail(null)
        setGroupStatus('idle')
        setGroupError(null)
        setGroupDraft('')
        setGroupSendError(null)
        setGroupPendingNames([])
        setSelectedId(botId)
        setDetail(null)
        setDetailStatus('loading')
        setDetailError(null)
        setDraft('')
        setSendError(null)
        setNotice('')
        setTicketNotice(null)
        try {
          const result = await callApi('getBot', { workspaceId, botId })
          if (token !== detailToken.current || !mountedRef.current) return
          setDetail({
            bot: result.bot,
            messages: Array.isArray(result.messages) ? result.messages : [],
            tickets: Array.isArray(result.tickets) ? result.tickets : [],
          })
          setDetailStatus('ready')
        } catch (error) {
          if (token !== detailToken.current || !mountedRef.current) return
          setDetailError(error)
          setDetailStatus('error')
        }
      }, [workspaceId])

      const openGroup = useCallback(async groupId => {
        if (!workspaceId) return
        const token = ++groupToken.current
        detailToken.current += 1
        setSelectedId(null)
        setDetail(null)
        setDetailStatus('idle')
        setDetailError(null)
        setDraft('')
        setSendError(null)
        setNotice('')
        setTicketNotice(null)
        setSelectedGroupId(groupId)
        setGroupDetail(null)
        setGroupStatus('loading')
        setGroupError(null)
        setGroupDraft('')
        setGroupSendError(null)
        setGroupPendingNames([])
        try {
          const result = await callApi('getGroup', { workspaceId, groupId })
          if (token !== groupToken.current || !mountedRef.current) return
          setGroupDetail({
            group: result.group,
            messages: Array.isArray(result.messages) ? result.messages : [],
            tickets: Array.isArray(result.tickets) ? result.tickets : [],
          })
          setGroupStatus('ready')
        } catch (error) {
          if (token !== groupToken.current || !mountedRef.current) return
          setGroupError(error)
          setGroupStatus('error')
        }
      }, [workspaceId])

      useEffect(() => {
        const element = messagesRef.current
        if (element) element.scrollTop = element.scrollHeight
      }, [detail && detail.messages, sending])

      useEffect(() => {
        const element = groupMessagesRef.current
        if (element) element.scrollTop = element.scrollHeight
      }, [groupDetail && groupDetail.messages, groupSending, groupPendingNames])

      useEffect(() => {
        if (ticketNotice && ticketNoticeRef.current) ticketNoticeRef.current.focus()
      }, [ticketNotice])

      useEffect(() => {
        if (reloadNonce === 0 || !workspaceId) return
        // Refreshing the roster must also refresh whichever chat/group is open,
        // including its messages and ticket list.
        if (selectedId) openBot(selectedId)
        else if (selectedGroupId) openGroup(selectedGroupId)
      }, [reloadNonce])

      function switchWorkspace(next) {
        setWorkspaceId(next)
        writeStorage(WORKSPACE_KEY, next)
        detailToken.current += 1
        setSelectedId(null)
        setDetail(null)
        setDetailStatus('idle')
        setDetailError(null)
        setBots([])
        setGroups([])
        setSelectedGroupId(null)
        setGroupDetail(null)
        setGroupStatus('idle')
        setGroupError(null)
        setGroupDraft('')
        setGroupSendError(null)
        setGroupPendingNames([])
        groupToken.current += 1
        setWorkspaceInfo(null)
        setListError(null)
        setListStatus('loading')
        setDraft('')
        setSendError(null)
        setNotice('')
        setTicketNotice(null)
        setModal(null)
        setModalError('')
      }

      function handleWorkspaceChange(event) {
        const next = event.target.value
        if (next === WORKSPACE_CUSTOM) {
          setModalError('')
          setModal({ type: 'workspacePath' })
          return
        }
        switchWorkspace(next)
      }

      async function handleOpenWorkspacePath(values) {
        setModalBusy(true)
        setModalError('')
        try {
          const result = await callApi('openWorkspacePath', { path: values.path })
          if (!mountedRef.current) return
          pendingWorkspace.current = result.workspace.id
          switchWorkspace(result.workspace.id)
          setReloadNonce(value => value + 1)
        } catch (error) {
          if (mountedRef.current) setModalError(errorText(error, t))
        } finally {
          if (mountedRef.current) setModalBusy(false)
        }
      }

      async function handleSend() {
        const text = draft.trim()
        if (!workspaceId || sending || !detail || !text) return
        const bot = detail.bot
        setSending(true)
        setSendError(null)
        setNotice('')
        setDraft('')
        setDetail(previous => previous && previous.bot.id === bot.id
          ? Object.assign({}, previous, { messages: previous.messages.concat([{ id: 'local-' + Date.now(), role: 'user', text, local: true }]) })
          : previous)
        try {
          const result = await callApi('sendMessage', { workspaceId, botId: bot.id, text })
          if (!mountedRef.current) return
          setDetail(previous => previous && previous.bot.id === bot.id
            ? { bot: result.bot, messages: result.messages, tickets: Array.isArray(result.tickets) ? result.tickets : previous.tickets }
            : previous)
          setBots(previous => previous.map(item => item.id === bot.id ? result.bot : item))
        } catch (error) {
          if (!mountedRef.current) return
          setSendError(error)
          if (error && error.code === 'network') setDraft(current => current || text)
          try {
            const fresh = await callApi('getBot', { workspaceId, botId: bot.id })
            if (mountedRef.current) {
              setDetail(previous => previous && previous.bot.id === bot.id
                ? { bot: fresh.bot, messages: fresh.messages, tickets: Array.isArray(fresh.tickets) ? fresh.tickets : previous.tickets }
                : previous)
            }
          } catch { /* Keep the optimistic message and the visible error. */ }
        } finally {
          if (mountedRef.current) setSending(false)
        }
      }

      async function handleCreate(values) {
        setModalBusy(true)
        setModalError('')
        try {
          const result = await callApi('createBot', Object.assign({ workspaceId }, values))
          if (!mountedRef.current) return
          setBots(previous => [result.bot].concat(previous))
          setModal(null)
          await openBot(result.bot.id)
          if (mountedRef.current) setNotice(t('botCreated', { name: result.bot.name }))
        } catch (error) {
          if (mountedRef.current) setModalError(errorText(error, t))
        } finally {
          if (mountedRef.current) setModalBusy(false)
        }
      }

      async function handleEdit(values) {
        if (!modal || !modal.bot) return
        const botId = modal.bot.id
        setModalBusy(true)
        setModalError('')
        try {
          const result = await callApi('updateBot', {
            workspaceId, botId, botMd: values.botMd, model: values.model,
            ...(values.provider ? { provider: values.provider } : {}),
          })
          if (!mountedRef.current) return
          setDetail(previous => previous && previous.bot.id === botId
            ? Object.assign({}, previous, {
                bot: result.bot,
                tickets: Array.isArray(result.tickets) ? filterTicketsForBot(result.tickets, result.bot) : previous.tickets,
              })
            : previous)
          setBots(previous => previous.map(item => item.id === botId ? result.bot : item))
          setModal(null)
          setNotice(t('personaUpdated'))
        } catch (error) {
          if (mountedRef.current) setModalError(errorText(error, t))
        } finally {
          if (mountedRef.current) setModalBusy(false)
        }
      }

      async function handleDelete() {
        if (!modal || !modal.bot) return
        const botId = modal.bot.id
        setModalBusy(true)
        setModalError('')
        try {
          await callApi('deleteBot', { workspaceId, botId })
          if (!mountedRef.current) return
          detailToken.current += 1
          setBots(previous => previous.filter(item => item.id !== botId))
          setSelectedId(null)
          setDetail(null)
          setDetailStatus('idle')
          setDetailError(null)
          setDraft('')
          setSendError(null)
          setNotice('')
          setModal(null)
        } catch (error) {
          if (mountedRef.current) setModalError(errorText(error, t))
        } finally {
          if (mountedRef.current) setModalBusy(false)
        }
      }

      function applyTicketResult(result) {
        const nextTickets = Array.isArray(result.tickets) ? result.tickets : []
        setDetail(previous => previous
          ? Object.assign({}, previous, { tickets: filterTicketsForBot(nextTickets, previous.bot) })
          : previous)
        setGroupDetail(previous => previous
          ? Object.assign({}, previous, { tickets: nextTickets })
          : previous)
      }

      function announceTicket(key, params) {
        ticketNoticeSeq.current += 1
        setTicketNotice({ key: ticketNoticeSeq.current, text: t(key, params) })
      }

      async function handleToggleController() {
        if (!workspaceId || !detail || sending || groupSending) return
        const botId = detail.bot.id
        try {
          const result = await callApi('updateBot', { workspaceId, botId, controller: detail.bot.controller !== true })
          if (!mountedRef.current) return
          setBots(previous => previous.map(item => item.id === botId ? result.bot : item))
          setDetail(previous => previous && previous.bot.id === botId
            ? Object.assign({}, previous, {
                bot: result.bot,
                tickets: Array.isArray(result.tickets) ? filterTicketsForBot(result.tickets, result.bot) : previous.tickets,
              })
            : previous)
          setNotice(t('controllerUpdated'))
        } catch (error) {
          if (mountedRef.current) setSendError(error)
        }
      }

      async function handleCreateGroup(values) {
        setModalBusy(true)
        setModalError('')
        try {
          const result = await callApi('createGroup', { workspaceId, name: values.name, memberIds: values.memberIds })
          if (!mountedRef.current) return
          setGroups(previous => [result.group].concat(previous.filter(group => group.id !== result.group.id)))
          setModal(null)
          await openGroup(result.group.id)
        } catch (error) {
          if (mountedRef.current) setModalError(errorText(error, t))
        } finally {
          if (mountedRef.current) setModalBusy(false)
        }
      }

      async function handleDeleteGroup() {
        if (!modal || modal.type !== 'deleteGroup' || !workspaceId) return
        const group = modal.group
        setModalBusy(true)
        setModalError('')
        try {
          await callApi('deleteGroup', { workspaceId, groupId: group.id })
          if (!mountedRef.current) return
          setGroups(previous => previous.filter(item => item.id !== group.id))
          groupToken.current += 1
          setSelectedGroupId(null)
          setGroupDetail(null)
          setGroupStatus('idle')
          setGroupError(null)
          setGroupDraft('')
          setGroupSendError(null)
          setGroupPendingNames([])
          setModal(null)
          setNotice(t('groupDeleted', { name: group.name }))
        } catch (error) {
          if (mountedRef.current) setModalError(errorText(error, t))
        } finally {
          if (mountedRef.current) setModalBusy(false)
        }
      }

      async function handleModelChange(selection) {
        if (!workspaceId || !detail || sending) return
        const botId = detail.bot.id
        const model = selection && selection.model ? selection.model : ''
        if (model === '' || (model === detail.bot.model && selection.provider === detail.bot.provider)) return
        setSendError(null)
        try {
          const result = await callApi('updateBot', {
            workspaceId, botId, model, ...(selection.provider ? { provider: selection.provider } : {}),
          })
          if (!mountedRef.current) return
          setBots(previous => previous.map(item => item.id === botId ? result.bot : item))
          setDetail(previous => previous && previous.bot.id === botId
            ? Object.assign({}, previous, { bot: result.bot })
            : previous)
          setNotice(t('modelUpdated', { model: result.bot.model }))
        } catch (error) {
          if (mountedRef.current) setSendError(error)
        }
      }

      async function handleSendGroup() {
        const text = groupDraft.trim()
        if (!workspaceId || groupSending || !groupDetail || !text) return
        const group = groupDetail.group
        const pending = mentionedMembers(text, group.members)
        setGroupSending(true)
        setGroupSendError(null)
        setGroupDraft('')
        setGroupPendingNames(pending.map(member => member.name))
        setGroupDetail(previous => previous && previous.group.id === group.id
          ? Object.assign({}, previous, {
              messages: previous.messages.concat([{
                id: 'local-group-' + Date.now(), role: 'user', authorName: '', text, local: true, mentions: pending.map(member => member.name),
              }]),
            })
          : previous)
        try {
          const result = await callApi('sendGroupMessage', { workspaceId, groupId: group.id, text })
          if (!mountedRef.current) return
          setGroupDetail(previous => previous && previous.group.id === group.id
            ? { group: result.group, messages: Array.isArray(result.messages) ? result.messages : [], tickets: Array.isArray(result.tickets) ? result.tickets : [] }
            : previous)
          setGroups(previous => previous.map(item => item.id === group.id ? result.group : item))
          if (Array.isArray(result.errors) && result.errors.length > 0) {
            setGroupSendError(new RemoteError(result.errors.map(item => item.bot + ': ' + item.message).join('; '), 'group-partial', 502))
          }
        } catch (error) {
          if (!mountedRef.current) return
          setGroupSendError(error)
          if (error && error.code === 'network') setGroupDraft(current => current || text)
          try {
            const fresh = await callApi('getGroup', { workspaceId, groupId: group.id })
            if (mountedRef.current) {
              setGroupDetail(previous => previous && previous.group.id === group.id
                ? { group: fresh.group, messages: fresh.messages || [], tickets: fresh.tickets || [] }
                : previous)
            }
          } catch { /* Keep the optimistic message and the visible error. */ }
        } finally {
          if (mountedRef.current) {
            setGroupSending(false)
            setGroupPendingNames([])
          }
        }
      }

      async function performTicketAction(action, payload) {
        const result = await callApi(action, Object.assign({ workspaceId }, payload))
        if (mountedRef.current) applyTicketResult(result)
        return result
      }

      async function handleTicketStart(ticket) {
        setTicketBusy(true)
        try {
          await performTicketAction('startTicket', { ticketId: ticket.id })
          if (mountedRef.current) announceTicket('ticketNoticeStarted', { id: ticket.id })
        } catch (error) {
          if (mountedRef.current) {
            if (selectedGroupId) setGroupSendError(error)
            else setSendError(error)
          }
        } finally {
          if (mountedRef.current) setTicketBusy(false)
        }
      }

      async function handleTicketApprove(ticket) {
        setTicketBusy(true)
        try {
          await performTicketAction('reviewTicket', { ticketId: ticket.id, decision: 'approve' })
          if (mountedRef.current) announceTicket('ticketNoticeApproved', { id: ticket.id })
        } catch (error) {
          if (mountedRef.current) {
            if (selectedGroupId) setGroupSendError(error)
            else setSendError(error)
          }
        } finally {
          if (mountedRef.current) setTicketBusy(false)
        }
      }

      function openSubmitTicket(ticket) {
        setModalError('')
        setModal({ type: 'submitTicket', ticket })
      }

      function openReturnTicket(ticket) {
        setModalError('')
        setModal({ type: 'returnTicket', ticket })
      }

      async function handleTicketSubmit(values) {
        if (!modal || !modal.ticket) return
        setModalBusy(true)
        setModalError('')
        try {
          await performTicketAction('submitTicket', { ticketId: modal.ticket.id, evidence: values.evidence })
          if (mountedRef.current) {
            announceTicket('ticketNoticeSubmitted', { id: modal.ticket.id })
            setModal(null)
          }
        } catch (error) {
          if (mountedRef.current) setModalError(errorText(error, t))
        } finally {
          if (mountedRef.current) setModalBusy(false)
        }
      }

      async function handleTicketReturn(values) {
        if (!modal || !modal.ticket) return
        setModalBusy(true)
        setModalError('')
        try {
          await performTicketAction('reviewTicket', { ticketId: modal.ticket.id, decision: 'return', feedback: values.feedback })
          if (mountedRef.current) {
            announceTicket('ticketNoticeReturned', { id: modal.ticket.id })
            setModal(null)
          }
        } catch (error) {
          if (mountedRef.current) setModalError(errorText(error, t))
        } finally {
          if (mountedRef.current) setModalBusy(false)
        }
      }

      let rosterContent
      if (workspaceSnapshot && workspaceSnapshot.phase === 'pending' && workspaceItems.length === 0) {
        rosterContent = h('p', { className: 'bs-roster-note' }, t('loadingWorkspaces'))
      } else if (!workspaceId) {
        rosterContent = h('p', { className: 'bs-roster-note' }, t('noWorkspace'))
      } else if (listStatus === 'loading' && bots.length === 0 && groups.length === 0) {
        rosterContent = h('p', { className: 'bs-roster-note' }, t('loadingBots'))
      } else if (listStatus === 'error') {
        rosterContent = h('div', { className: 'bs-roster-error', role: 'alert' },
          h('span', null, t('rosterError') + ': ' + errorText(listError, t)),
          h('button', { type: 'button', className: 'bs-button', onClick: () => setReloadNonce(value => value + 1) }, t('retry')),
        )
      } else {
        const busyAny = sending || groupSending
        const botRows = bots.length === 0
          ? h('p', { className: 'bs-roster-note' }, t('emptyRoster'))
          : h('ul', { className: 'bs-roster-list', 'aria-label': t('rosterLabel') },
              bots.map(bot => h('li', { key: bot.id },
                h('button', {
                  type: 'button', className: 'bs-bot-row', 'aria-current': selectedId === bot.id ? 'true' : undefined,
                  onClick: () => openBot(bot.id), disabled: busyAny,
                },
                h('span', { className: 'bs-avatar', 'aria-hidden': 'true' }, Array.from(bot.name || '?')[0]),
                h('span', { className: 'bs-bot-copy' },
                  h('span', { className: 'bs-bot-name' }, bot.name,
                    bot.controller === true ? h('span', { className: 'bs-badge' }, t('controllerBadge')) : null),
                  h('span', { className: 'bs-bot-model' }, bot.model),
                )),
              )),
            )
        const groupRows = groups.length === 0
          ? h('p', { className: 'bs-roster-note' }, t('noGroups'))
          : h('ul', { className: 'bs-roster-list', 'aria-label': t('groupSection') },
              groups.map(group => h('li', { key: group.id },
                h('button', {
                  type: 'button', className: 'bs-group-row', 'aria-current': selectedGroupId === group.id ? 'true' : undefined,
                  onClick: () => openGroup(group.id), disabled: busyAny,
                },
                h('span', { className: 'bs-group-icon', 'aria-hidden': 'true' }, h(Icon, { kind: 'group', size: 17 })),
                h('span', { className: 'bs-bot-copy' },
                  h('span', { className: 'bs-bot-name' }, group.name),
                  h('span', { className: 'bs-bot-model' }, (group.members || []).map(member => member.name).join(' · ')),
                )),
              )),
            )
        rosterContent = h(React.Fragment, null,
          h('section', { className: 'bs-section', 'aria-label': t('botsSection') },
            h('div', { className: 'bs-section-head' },
              h('h2', { className: 'bs-section-title' }, t('botsSection')),
              h('span', { className: 'bs-section-count' }, bots.length),
            ),
            botRows,
          ),
          h('section', { className: 'bs-section', 'aria-label': t('groupSection') },
            h('div', { className: 'bs-section-head' },
              h('h2', { className: 'bs-section-title' }, t('groupSection')),
              h('span', { className: 'bs-section-count' }, groups.length),
            ),
            groupRows,
          ),
        )
      }

      let mainContent
      if (selectedGroupId) {
        if (groupStatus === 'loading' || !groupDetail && groupStatus !== 'error') {
          mainContent = h('div', { className: 'bs-loading', role: 'status' }, t('groupLoading'))
        } else if (groupStatus === 'error') {
          mainContent = h('div', { className: 'bs-empty', role: 'alert' },
            h('div', { className: 'bs-empty-mark' }, h(Icon, { kind: 'alert', size: 24 })),
            h('h2', { className: 'bs-empty-title' }, t('groupErrorTitle')),
            h('p', { className: 'bs-empty-body' }, errorText(groupError, t)),
            h('div', { className: 'bs-empty-action' },
              h('button', { type: 'button', className: 'bs-button', onClick: () => openGroup(selectedGroupId) }, t('retry')),
            ),
          )
        } else if (!groupDetail) {
          mainContent = h('div', { className: 'bs-loading', role: 'status' }, t('groupLoading'))
        } else {
          const group = groupDetail.group
          const members = Array.isArray(group.members) ? group.members : []
          const groupMessages = Array.isArray(groupDetail.messages) ? groupDetail.messages : []
          const tickets = Array.isArray(groupDetail.tickets) ? groupDetail.tickets : []
          mainContent = h('div', { className: 'bs-group' },
            h('header', { className: 'bs-chat-head' },
              h('div', { className: 'bs-chat-identity' },
                h('h2', { className: 'bs-chat-title' }, group.name),
                h('p', { className: 'bs-chat-meta' }, t('groupSubtitle', { count: members.length })),
              ),
              h('div', { className: 'bs-chat-actions' },
                h('button', {
                  type: 'button', className: 'bs-button bs-button-danger',
                  onClick: () => {
                    setModalError('')
                    setModal({ type: 'deleteGroup', group: { id: group.id, name: group.name, messageCount: groupMessages.length } })
                  },
                  disabled: groupSending,
                }, h(Icon, { kind: 'trash', size: 15 }), t('groupDelete')),
              ),
            ),
            h('div', { className: 'bs-mentions', role: 'group', 'aria-label': t('groupMentionLabel') },
              h('span', { className: 'bs-mentions-label' }, t('groupMentionHint')),
              members.map(member => h('button', {
                key: member.id, type: 'button', className: 'bs-mention-chip',
                disabled: groupSending || member.missing === true,
                onClick: () => setGroupDraft(previous => (previous === '' || /\s$/.test(previous) ? previous : previous + ' ') + '@' + member.name + ' '),
              }, '@' + member.name,
              member.controller === true ? h('span', { className: 'bs-badge' }, t('controllerBadge')) : null)),
            ),
            h('div', { className: 'bs-group-body' },
              h('div', { className: 'bs-group-chat' },
                groupSendError ? h('div', { className: 'bs-alert', role: 'alert' },
                  h('span', null, errorText(groupSendError, t)),
                  h('button', { type: 'button', className: 'bs-button bs-button-ghost', onClick: () => setGroupSendError(null) }, t('dismiss')),
                ) : null,
                ticketNotice ? h('p', {
                  className: 'bs-inline-note', role: 'status', 'aria-live': 'polite', tabIndex: -1, ref: ticketNoticeRef,
                }, ticketNotice.text) : null,
                h('div', { className: 'bs-messages', ref: groupMessagesRef, role: 'log', 'aria-live': 'polite', 'aria-label': t('groupMessagesLabel') },
                  groupMessages.length === 0 && !groupSending ? h('div', { className: 'bs-empty' },
                    h('div', { className: 'bs-empty-mark' }, h(Icon, { kind: 'group', size: 28 })),
                    h('h2', { className: 'bs-empty-title' }, t('groupEmptyTitle')),
                    h('p', { className: 'bs-empty-body' }, t('groupEmptyBody')),
                  ) : null,
                  groupMessages.map((message, index) => h('div', {
                    key: message.id || String(index),
                    className: 'bs-message' + (message.local ? ' bs-message-pending' : ''),
                    'data-role': message.role === 'user' ? 'user' : 'assistant',
                  },
                  h('span', { className: 'bs-message-label' }, message.role === 'user' ? t('you') : (message.authorName || message.authorId || 'Bot')),
                  h('div', { className: 'bs-bubble' }, message.text),
                  )),
                  groupSending && groupPendingNames.length > 0
                    ? groupPendingNames.map((name, index) => h('div', { key: 'pending-' + name + '-' + index, className: 'bs-message', 'data-role': 'assistant' },
                        h('span', { className: 'bs-message-label' }, name),
                        h('div', { className: 'bs-bubble bs-typing', role: 'status' },
                          h('span', { className: 'bs-typing-dot' }), h('span', { className: 'bs-typing-dot' }), h('span', { className: 'bs-typing-dot' }),
                          h('span', null, t('thinking')),
                        ),
                      ))
                    : null,
                ),
                h('div', { className: 'bs-composer' },
                  h('div', { className: 'bs-composer-box' },
                    h('textarea', {
                      className: 'bs-composer-input', rows: 1, value: groupDraft,
                      onChange: event => setGroupDraft(event.target.value),
                      onKeyDown: event => {
                        if (event.key === 'Enter' && !event.shiftKey) {
                          if (event.nativeEvent && (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)) return
                          event.preventDefault()
                          handleSendGroup()
                        }
                      },
                      placeholder: t('groupPlaceholder'), 'aria-label': t('groupMessagesLabel'), disabled: groupSending,
                    }),
                    h('button', {
                      type: 'button', className: 'bs-send', onClick: handleSendGroup,
                      disabled: groupSending || groupDraft.trim() === '', 'aria-label': t('send'), title: t('send'),
                    }, h(Icon, { kind: 'send', size: 16 })),
                  ),
                  h('p', { className: 'bs-composer-hint' }, groupSending ? t('groupSending') : t('groupComposerHint')),
                ),
              ),
              h('aside', { className: 'bs-ticket-pane', 'aria-label': t('ticketsTitle') },
                h('div', { className: 'bs-ticket-pane-head' },
                  h('h2', { className: 'bs-pane-title' }, t('ticketsTitle')),
                  h('span', { className: 'bs-count' }, tickets.length),
                ),
                tickets.length === 0 ? h('div', { className: 'bs-ticket-empty' },
                  h('p', { style: { margin: 0 } }, t('ticketsEmptyGroup')),
                  h('p', { style: { margin: '4px 0 0' } }, t('ticketsEmptyGroupHint')),
                ) : h('div', { className: 'bs-ticket-list' },
                  tickets.map(ticket => h(TicketCard, {
                    key: ticket.id, t, ticket, busy: ticketBusy || groupSending, canReview: true,
                    onStart: handleTicketStart, onSubmit: openSubmitTicket, onApprove: handleTicketApprove, onReturn: openReturnTicket,
                  })),
                ),
              ),
            ),
          )
        }
      } else if (detailStatus === 'loading') {
        mainContent = h('div', { className: 'bs-loading', role: 'status' }, t('loadingChat'))
      } else if (detailStatus === 'error') {
        mainContent = h('div', { className: 'bs-empty', role: 'alert' },
          h('div', { className: 'bs-empty-mark' }, h(Icon, { kind: 'alert', size: 24 })),
          h('h2', { className: 'bs-empty-title' }, t('chatErrorTitle')),
          h('p', { className: 'bs-empty-body' }, errorText(detailError, t)),
          h('div', { className: 'bs-empty-action' },
            h('button', { type: 'button', className: 'bs-button', onClick: () => { if (selectedId) openBot(selectedId) } }, t('retry')),
          ),
        )
      } else if (!detail) {
        mainContent = h('div', { className: 'bs-empty' },
          h('div', { className: 'bs-empty-mark' }, h(Icon, { kind: 'robot', size: 28 })),
          h('h2', { className: 'bs-empty-title' }, bots.length === 0 ? t('emptyTitle') : t('selectTitle')),
          h('p', { className: 'bs-empty-body' }, bots.length === 0 ? t('emptyBody') : t('selectBody')),
        )
      } else {
        mainContent = h('div', { className: 'bs-chat' },
          h('header', { className: 'bs-chat-head' },
            h('div', { className: 'bs-chat-identity' },
              h('h2', { className: 'bs-chat-title' }, detail.bot.name,
                detail.bot.controller === true ? h('span', { className: 'bs-badge' }, t('controllerBadge')) : null),
              h('p', { className: 'bs-chat-meta' }, t('chatMeta', { model: detail.bot.model })),
            ),
            h('div', { className: 'bs-chat-actions' },
              h('label', { className: 'bs-model-switch', htmlFor: 'bs-chat-model' },
                h('span', { className: 'bs-model-switch-label' }, t('modelSwitchLabel')),
                h(ModelSelect, {
                  t, id: 'bs-chat-model', catalog,
                  value: { provider: detail.bot.provider, model: detail.bot.model },
                  disabled: sending || ticketBusy,
                  onChange: handleModelChange,
                }),
              ),
              h('button', {
                type: 'button', className: 'bs-button', onClick: handleToggleController,
                disabled: sending || ticketBusy, 'aria-pressed': detail.bot.controller === true,
                title: t('controllerHint'),
              }, detail.bot.controller === true ? t('controllerOn') : t('makeController')),
              h('button', { type: 'button', className: 'bs-button', onClick: () => { setModalError(''); setModal({ type: 'edit', bot: detail.bot }) }, disabled: sending || ticketBusy }, h(Icon, { kind: 'edit', size: 15 }), t('editPersona')),
              h('button', { type: 'button', className: 'bs-button bs-button-danger', onClick: () => { setModalError(''); setModal({ type: 'delete', bot: detail.bot }) }, disabled: sending || ticketBusy }, h(Icon, { kind: 'trash', size: 15 }), t('deleteBot')),
            ),
          ),
          Array.isArray(detail.tickets) && detail.tickets.length > 0 ? h('section', { className: 'bs-bot-tickets', 'aria-label': t('ticketsTitle') },
            h('div', { className: 'bs-bot-tickets-head' },
              h('h2', { className: 'bs-bot-tickets-title' }, detail.bot.controller === true ? t('ticketsForWorkspaceTitle') : t('ticketsForBotTitle')),
              h('span', { className: 'bs-section-count' }, detail.tickets.length),
            ),
            h('div', { className: 'bs-bot-tickets-list' },
              detail.tickets.map(ticket => h(TicketCard, {
                key: ticket.id, t, ticket, busy: ticketBusy || sending, canReview: detail.bot.controller === true,
                onStart: handleTicketStart, onSubmit: openSubmitTicket, onApprove: handleTicketApprove, onReturn: openReturnTicket,
              })),
            ),
          ) : null,
          ticketNotice ? h('p', {
            className: 'bs-inline-note', role: 'status', 'aria-live': 'polite', tabIndex: -1, ref: ticketNoticeRef,
          }, ticketNotice.text) : null,
          notice ? h('p', { className: 'bs-inline-note', role: 'status' }, notice) : null,
          sendError ? h('div', { className: 'bs-alert', role: 'alert' },
            h('span', null, errorText(sendError, t)),
            h('button', { type: 'button', className: 'bs-button bs-button-ghost', onClick: () => setSendError(null) }, t('dismiss')),
          ) : null,
          h('div', { className: 'bs-messages', ref: messagesRef, role: 'log', 'aria-live': 'polite', 'aria-label': t('messagesLabel') },
            detail.messages.length === 0 && !sending ? h('div', { className: 'bs-empty' },
              h('div', { className: 'bs-empty-mark' }, h(Icon, { kind: 'robot', size: 28 })),
              h('h2', { className: 'bs-empty-title' }, t('newChatHint', { name: detail.bot.name })),
              h('p', { className: 'bs-empty-body' }, t('newChatBody')),
            ) : null,
            detail.messages.map((message, index) => h('div', {
              key: message.id || String(index), className: 'bs-message' + (message.local ? ' bs-message-pending' : ''), 'data-role': message.role,
            },
            h('span', { className: 'bs-message-label' }, message.role === 'user' ? t('you') : detail.bot.name),
            h('div', { className: 'bs-bubble' }, message.text),
            )),
            sending ? h('div', { className: 'bs-message', 'data-role': 'assistant' },
              h('span', { className: 'bs-message-label' }, detail.bot.name),
              h('div', { className: 'bs-bubble bs-typing', role: 'status' },
                h('span', { className: 'bs-typing-dot' }), h('span', { className: 'bs-typing-dot' }), h('span', { className: 'bs-typing-dot' }),
                h('span', null, t('thinking')),
              ),
            ) : null,
          ),
          h('div', { className: 'bs-composer' },
            h('div', { className: 'bs-composer-box' },
              h('textarea', {
                className: 'bs-composer-input', rows: 1, value: draft,
                onChange: event => setDraft(event.target.value),
                onKeyDown: event => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    if (event.nativeEvent && (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)) return
                    event.preventDefault()
                    handleSend()
                  }
                },
                placeholder: t('messagePlaceholder', { name: detail.bot.name }),
                'aria-label': t('messageLabel'), disabled: sending,
              }),
              h('button', {
                type: 'button', className: 'bs-send', onClick: handleSend,
                disabled: sending || draft.trim() === '', 'aria-label': t('send'), title: t('send'),
              }, h(Icon, { kind: 'send', size: 16 })),
            ),
            h('p', { className: 'bs-composer-hint' }, sending ? t('sending') : t('composerHint')),
          ),
        )
      }

      let dialog = null
      if (modal && modal.type === 'create') {
        dialog = h(Modal, { t, title: t('createTitle'), onClose: closeModal, busy: modalBusy },
          h(CreateForm, {
            t, catalog, catalogLoading, catalogError, sessionContext, templates, templatesLoading, templatesError,
            busy: modalBusy, error: modalError,
            onCancel: closeModal, onSubmit: handleCreate,
          }))
      } else if (modal && modal.type === 'createGroup') {
        dialog = h(Modal, { t, title: t('createGroupTitle'), onClose: closeModal, busy: modalBusy },
          h(CreateGroupForm, { t, bots, busy: modalBusy, error: modalError, onCancel: closeModal, onSubmit: handleCreateGroup }))
      } else if (modal && modal.type === 'edit') {
        dialog = h(Modal, { t, title: t('editTitle'), onClose: closeModal, busy: modalBusy },
          h(EditForm, {
            t, bot: modal.bot, catalog, catalogLoading, catalogError,
            busy: modalBusy, error: modalError, onCancel: closeModal, onSubmit: handleEdit,
          }))
      } else if (modal && modal.type === 'workspacePath') {
        const picker = directoryPickerService()
        dialog = h(Modal, { t, title: t('workspacePathTitle'), onClose: closeModal, busy: modalBusy },
          h(WorkspacePathForm, {
            t, busy: modalBusy, error: modalError, onCancel: closeModal, onSubmit: handleOpenWorkspacePath,
            onPick: picker ? () => picker.pickDirectory() : undefined,
          }))
      } else if (modal && modal.type === 'delete') {
        dialog = h(Modal, { t, title: t('deleteTitle'), onClose: closeModal, busy: modalBusy, small: true },
          h(DeleteConfirm, { t, bot: modal.bot, busy: modalBusy, error: modalError, onCancel: closeModal, onConfirm: handleDelete }))
      } else if (modal && modal.type === 'deleteGroup') {
        dialog = h(Modal, { t, title: t('groupDeleteTitle'), onClose: closeModal, busy: modalBusy, small: true },
          h(DeleteGroupConfirm, {
            t, group: modal.group, busy: modalBusy, error: modalError,
            onCancel: closeModal, onConfirm: handleDeleteGroup,
          }))
      } else if (modal && modal.type === 'submitTicket') {
        dialog = h(Modal, { t, title: t('ticketSubmitTitle'), onClose: closeModal, busy: modalBusy },
          h(SubmitTicketForm, { t, ticket: modal.ticket, busy: modalBusy, error: modalError, onCancel: closeModal, onSubmit: handleTicketSubmit }))
      } else if (modal && modal.type === 'returnTicket') {
        dialog = h(Modal, { t, title: t('ticketReturnTitle'), onClose: closeModal, busy: modalBusy, small: true },
          h(ReturnTicketForm, { t, ticket: modal.ticket, busy: modalBusy, error: modalError, onCancel: closeModal, onSubmit: handleTicketReturn }))
      }

      return h('div', { className: 'bs-root', 'data-bot-studio': 'workspace' },
        h('style', { key: 'style' }, STYLE + MORE_STYLE),
        h('aside', { className: 'bs-roster', 'aria-label': t('rosterLabel') },
          h('div', { className: 'bs-roster-head' },
            h('div', null,
              h('h1', { className: 'bs-title' }, t('title')),
              h('p', { className: 'bs-subtitle' }, t('subtitle')),
            ),
            h('span', { className: 'bs-count', title: t('rosterLabel') }, bots.length + groups.length),
          ),
          h('div', null,
            h('label', { className: 'bs-field-label', htmlFor: 'bs-workspace' }, t('workspace')),
            h('select', {
              id: 'bs-workspace', className: 'bs-select', value: workspaceId || '',
              onChange: handleWorkspaceChange, disabled: sending || groupSending || modalBusy,
            },
            workspaceItems.length === 0 ? h('option', { value: '' }, t('loadingWorkspaces')) : null,
            workspaceItems.map(item => h('option', { key: item.workspaceId, value: item.workspaceId }, item.title || item.path)),
            h('option', { value: WORKSPACE_CUSTOM }, t('workspaceCustomOption')),
            ),
          ),
          h('div', { className: 'bs-create-row' },
            h('button', {
              type: 'button', className: 'bs-button bs-button-primary',
              onClick: () => { setModalError(''); setSessionContextRefresh(value => value + 1); setModal({ type: 'create' }) },
              disabled: !workspaceId || sending || groupSending,
            }, h(Icon, { kind: 'plus', size: 16 }), t('create')),
            h('button', {
              type: 'button', className: 'bs-button bs-button-primary',
              onClick: () => { setModalError(''); setModal({ type: 'createGroup' }) },
              disabled: !workspaceId || sending || groupSending || bots.length < 2,
              title: bots.length < 2 ? t('groupNeedTwo') : undefined,
            }, h(Icon, { kind: 'group', size: 16 }), t('createGroup')),
          ),
          h('div', { className: 'bs-roster-scroll' }, rosterContent),
          h('button', {
            type: 'button', className: 'bs-button bs-button-ghost', onClick: () => setReloadNonce(value => value + 1),
            disabled: !workspaceId || listStatus === 'loading' || sending || groupSending,
          }, h(Icon, { kind: 'refresh', size: 14 }), t('refresh')),
          workspaceInfo && workspaceInfo.path
            ? h('p', { className: 'bs-roster-foot' }, t('storageHint', { path: workspaceInfo.path }))
            : null,
        ),
        h('main', { className: 'bs-main' }, mainContent),
        dialog,
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        studioCtx = ctx
        ctx.effect(() => ctx.locale.register(NS, dictionaries), 'bot-studio: dictionaries')
        ctx.effect(() => {
          preferBridge = false
          return () => {}
        }, 'bot-studio: client state')
        const t = ctx.locale.bind(NS)

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'bot-studio',
          order: 30,
          label: () => t('title'),
        }, BotStudioIcon))

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'bot-studio',
          locale: NS,
        }, BotStudioPanel))
      },
    }
  },
})
