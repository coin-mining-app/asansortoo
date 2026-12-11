/* فهرست کامل قطعات کاتالوگ، دسته‌بندی‌شده مثل بازار قطعات آسانسور ایران */
import { MOTOR_PRODUCTS } from './motor.js';
import { SHEAVE_PRODUCTS } from './sheave.js';
import { DOOR_PRODUCTS } from './door.js';
import { PANEL_PRODUCTS } from './panel.js';
import { RAIL_PRODUCTS } from './rail.js';
import { SAFETY_PRODUCTS } from './safety.js';
import { CABIN_PRODUCTS } from './cabin.js';
import { EXTRA_PRODUCTS } from './extra.js';

export const SEED_PRODUCTS = [
  ...MOTOR_PRODUCTS,
  ...SHEAVE_PRODUCTS,
  ...DOOR_PRODUCTS,
  ...PANEL_PRODUCTS,
  ...RAIL_PRODUCTS,
  ...SAFETY_PRODUCTS,
  ...CABIN_PRODUCTS,
  ...EXTRA_PRODUCTS,
];
