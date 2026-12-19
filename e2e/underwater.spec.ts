import { test, expect } from '@playwright/test';

test.describe('UNDERWATER Smoke & Route Protection', () => {
  test('renders UNDERWATER login screen and protects admin routes', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: 'UNDERWATER' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Iniciar sesión' })).toBeVisible();
  });

  test('validates login form inputs before submit', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page.getByText('Ingresa un correo electrónico válido')).toBeVisible();
  });
});
