import {
  type hookOrder,
  type hooks,
} from './hooks.consts.js';

export type Hooks = typeof hooks[number];

export type HookOrder = typeof hookOrder[number];
