import { PRODUCTS, type ProductId } from '../domain/products';

interface ProductPickerProps {
  value: ProductId;
  onChange: (id: ProductId) => void;
}

export function ProductPicker({ value, onChange }: ProductPickerProps) {
  return (
    <div className="product-picker" role="group" aria-label="Producto y región">
      {PRODUCTS.map((product) => (
        <button
          key={product.id}
          type="button"
          className="product-chip"
          aria-pressed={product.id === value}
          onClick={() => {
            if (product.id !== value) onChange(product.id);
          }}
        >
          {product.name}
        </button>
      ))}
    </div>
  );
}
