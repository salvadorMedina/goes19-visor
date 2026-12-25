export type ProductId = 'Per' | 'NPe' | 'CPe' | 'SPe' | 'Sud' | 'Fdk';

export interface Product {
  id: ProductId;
  name: string;
  folder: string;
  prefix: string;
}

export const PRODUCTS: readonly Product[] = [
  { id: 'Per', name: 'Perú', folder: 'Per', prefix: 'PerC13CP' },
  { id: 'NPe', name: 'Perú Norte', folder: 'NPe', prefix: 'NPeC13CP' },
  { id: 'CPe', name: 'Perú Centro', folder: 'CPe', prefix: 'CPeC13CP' },
  { id: 'SPe', name: 'Perú Sur', folder: 'SPe', prefix: 'SPeC13CP' },
  { id: 'Sud', name: 'Sudamérica', folder: 'Sud', prefix: 'SudC13CP' },
  { id: 'Fdk', name: 'Planeta', folder: 'Fdk', prefix: 'FdkC13CP' },
];

export const DEFAULT_PRODUCT_ID: ProductId = 'Per';

export function isProductId(value: unknown): value is ProductId {
  return typeof value === 'string' && PRODUCTS.some((p) => p.id === value);
}

export function getProduct(id: ProductId): Product {
  const product = PRODUCTS.find((p) => p.id === id);
  if (!product) throw new RangeError(`Producto desconocido: ${id}`);
  return product;
}
