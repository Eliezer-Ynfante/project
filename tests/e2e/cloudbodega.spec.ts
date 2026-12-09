import { expect, test } from '@playwright/test'

const OWNER_EMAIL = process.env.E2E_OWNER_EMAIL
const OWNER_PASSWORD = process.env.E2E_OWNER_PASSWORD
const CUSTOMER_EMAIL = process.env.E2E_CUSTOMER_EMAIL
const CUSTOMER_PASSWORD = process.env.E2E_CUSTOMER_PASSWORD

test.describe('Flujo completo CloudBodega E2E', () => {
  test.skip(
    !OWNER_EMAIL || !OWNER_PASSWORD,
    'Define E2E_OWNER_EMAIL y E2E_OWNER_PASSWORD en entorno de pruebas para ejecutar E2E.',
  )

  test('1-9: Propietario gestiona producto, inventario, pedido y consulta reporte', async ({
    page,
  }) => {
    const sku = `E2E-${Date.now()}`
    const productName = `Producto Prueba ${sku}`

    // 1. Iniciar sesión
    await page.goto('/login')
    await page.getByLabel('Correo electrónico').fill(OWNER_EMAIL!)
    await page.getByLabel('Contraseña').fill(OWNER_PASSWORD!)
    await page.getByRole('button', { name: /Iniciar sesión/i }).click()
    await expect(page).toHaveURL(/\/dashboard/)

    // 2. Crear un producto
    await page.goto('/dashboard/products')
    await page.getByRole('button', { name: /Nuevo producto/i }).click()
    await page.getByLabel('Nombre').fill(productName)
    await page.getByLabel('SKU').fill(sku)
    await page.getByLabel(/Precio de venta/i).fill('12.50')
    await page.getByLabel(/Stock mínimo/i).fill('2')
    await page.getByRole('button', { name: /Guardar producto/i }).click()
    await expect(page.getByText(productName)).toBeVisible()

    // 3. Consultar el producto
    await page.getByLabel('Buscar producto').fill(sku)
    await expect(page.getByText(productName)).toBeVisible()

    // 4. Editar el producto
    await page.getByRole('button', { name: /Editar/i }).first().click()
    await page.getByLabel(/Precio de venta/i).fill('15.00')
    await page.getByRole('button', { name: /Actualizar producto/i }).click()
    await expect(page.getByText('S/ 15.00')).toBeVisible()

    // 5. Registrar una entrada de inventario
    await page.goto('/dashboard/inventory')
    const row = page.locator('tr', { hasText: sku })
    await row.getByRole('button', { name: /Registrar movimiento/i }).click()
    await page.getByLabel('Cantidad').fill('10')
    await page.getByRole('button', { name: /Confirmar movimiento/i }).click()
    await expect(row.getByText('10')).toBeVisible()

    // 6. Crear un pedido
    await page.goto('/dashboard/orders')
    await page.getByRole('button', { name: /Nuevo pedido/i }).click()
    await page.getByLabel('Nombre del cliente').fill('Cliente E2E')
    await page.getByLabel('Teléfono').fill('999111222')
    const optionValue = await page
      .locator('select option', { hasText: productName })
      .first()
      .getAttribute('value')
    if (optionValue) {
      await page.locator('select').first().selectOption(optionValue)
    }
    await page.locator('input[type="number"]').first().fill('3')
    await page.getByRole('button', { name: /Crear pedido/i }).click()
    await expect(page.getByText('Cliente E2E')).toBeVisible()

    // 7. Cambiar su estado (Preparar -> descuenta stock)
    await page.getByRole('button', { name: /^Preparar$/i }).first().click()
    await expect(page.getByText('Preparado').first()).toBeVisible()

    // 8. Comprobar que el stock se descontó correctamente (10 - 3 = 7)
    await page.goto('/dashboard/inventory')
    await expect(page.locator('tr', { hasText: sku }).getByText('7')).toBeVisible()

    // 9. Consultar un reporte
    await page.goto('/dashboard/reports')
    await expect(page.getByText('Productos más vendidos en el rango')).toBeVisible()
  })

  test('10: Verificar que un cliente no pueda acceder al dashboard administrativo', async ({
    page,
  }) => {
    test.skip(
      !CUSTOMER_EMAIL || !CUSTOMER_PASSWORD,
      'Define E2E_CUSTOMER_EMAIL y E2E_CUSTOMER_PASSWORD para validar aislamiento de cliente.',
    )

    await page.goto('/login')
    await page.getByLabel('Correo electrónico').fill(CUSTOMER_EMAIL!)
    await page.getByLabel('Contraseña').fill(CUSTOMER_PASSWORD!)
    await page.getByRole('button', { name: /Iniciar sesión/i }).click()

    await page.goto('/dashboard')
    await expect(page).not.toHaveURL(/\/dashboard$/)
  })
})
