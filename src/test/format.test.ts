import { describe, it, expect } from 'vitest';
import { formatCurrency, getIngredientStock, ROLE_LABELS, ORDER_STATUS_META } from '@/lib/format';
import { getDefaultRouteForRole } from '@/components/auth/ProtectedRoute';

describe('format utilities', () => {
  it('formats COP currency without decimals', () => {
    const out = formatCurrency(15000, 'COP');
    expect(out).toContain('15.000');
  });

  it('extracts ingredient stock from object or array inventory relation', () => {
    expect(getIngredientStock({ inventory: { quantity: 250 } })).toBe(250);
    expect(getIngredientStock({ inventory: [{ quantity: 42.5 }] })).toBe(42.5);
    expect(getIngredientStock({})).toBe(0);
  });

  it('defines labels for all 5 roles and order statuses', () => {
    expect(Object.keys(ROLE_LABELS)).toEqual(['superadmin', 'business_admin', 'cashier', 'waiter', 'kitchen']);
    expect(ORDER_STATUS_META.ready.label).toBe('Listo');
  });
});

describe('RBAC default routing', () => {
  it('routes each role to its dedicated landing module', () => {
    expect(getDefaultRouteForRole('superadmin')).toBe('/superadmin');
    expect(getDefaultRouteForRole('business_admin')).toBe('/dashboard');
    expect(getDefaultRouteForRole('cashier')).toBe('/pos');
    expect(getDefaultRouteForRole('waiter')).toBe('/tables');
    expect(getDefaultRouteForRole('kitchen')).toBe('/kitchen');
  });
});
