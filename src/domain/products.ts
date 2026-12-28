export type ProductId = 'Per';

export interface Product {
  id: ProductId;
  name: string;
  prefix: string;
}

export const PRODUCTS: readonly Product[] = [{ id: 'Per', name: 'Perú', prefix: 'PerC13CP' }];

export const DEFAULT_PRODUCT_ID: ProductId = 'Per';

export function isProductId(value: unknown): value is ProductId {
  return value === 'Per';
}

export function getProduct(id: ProductId): Product {
  if (id !== 'Per') throw new RangeError(`Producto desconocido: ${id}`);
  return PRODUCTS[0];
}
