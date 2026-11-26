import { Check, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { ShoppingCategory, ShoppingListItem } from '../types';
import { categorizeIngredient } from '../utils/recipeMath';

const CATEGORIES: ShoppingCategory[] = [
  'Vegetables',
  'Fruits',
  'Dairy',
  'Meat and seafood',
  'Spices',
  'Grains',
  'Other',
];

interface ShoppingListDrawerProps {
  open: boolean;
  items: ShoppingListItem[];
  onClose: () => void;
  onAddItem: (item: { name: string; quantity: string; unit: string; category: ShoppingCategory }) => Promise<void>;
  onToggleItem: (id: number, purchased: boolean) => Promise<void>;
  onDeleteItem: (id: number) => Promise<void>;
  onClearCompleted: () => Promise<void>;
}

export function ShoppingListDrawer({
  open,
  items,
  onClose,
  onAddItem,
  onToggleItem,
  onDeleteItem,
  onClearCompleted,
}: ShoppingListDrawerProps) {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [category, setCategory] = useState<ShoppingCategory>('Other');

  if (!open) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const resolvedCategory = category === 'Other' ? categorizeIngredient(name) : category;
    await onAddItem({
      name: name.trim(),
      quantity: quantity.trim(),
      unit: '',
      category: resolvedCategory,
    });
    setName('');
    setQuantity('');
    setCategory('Other');
  };

  const completedCount = items.filter((i) => i.purchased).length;

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex justify-end" role="dialog" aria-modal="true" aria-label="Smart Shopping List">
      <div className="w-full max-w-md h-full bg-[#FFFDF8] dark:bg-[#1A231E] border-l border-[#E3DDD0] dark:border-[#2C3A32] flex flex-col shadow-2xl">
        <div className="px-6 py-4 border-b border-[#E3DDD0] dark:border-[#2C3A32] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#254735] dark:text-[#D9AC56]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
                Smart Shopping List
              </h2>
              <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] font-mono-tabular">
                {items.length - completedCount} remaining · {completedCount} purchased
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping list"
            className="p-2 rounded-lg text-[#5A625B] hover:bg-[#EFE9DC] dark:hover:bg-[#222D27] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Add item form */}
        <form onSubmit={handleAdd} className="p-4 border-b border-[#E3DDD0] dark:border-[#2C3A32] space-y-2.5 bg-[#F7F3EA] dark:bg-[#121915]">
          <div className="flex gap-2">
            <input
              type="text"
              aria-label="New shopping item"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Add ingredient (e.g. Shallots)"
              className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E]"
            />
            <input
              type="text"
              aria-label="Quantity"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Qty"
              className="w-20 px-2.5 py-2 text-sm rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E]"
            />
          </div>
          <div className="flex gap-2">
            <select
              aria-label="Item category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ShoppingCategory)}
              className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E]"
            >
              <option value="Other">Auto-detect category</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-4 py-1.5 rounded-lg bg-[#254735] text-[#FFFDF8] text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add
            </button>
          </div>
        </form>

        {/* Categorized Items */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {items.length === 0 ? (
            <div className="text-center py-14 space-y-2">
              <p className="font-display text-lg font-semibold text-[#183426] dark:text-[#F4EFE4]">
                Your kitchen list is clear
              </p>
              <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] max-w-xs mx-auto">
                Add items manually above or import ingredients directly from any recipe or AI recommendation.
              </p>
            </div>
          ) : (
            CATEGORIES.map((cat) => {
              const catItems = items.filter((i) => i.category === cat);
              if (catItems.length === 0) return null;
              return (
                <div key={cat} className="space-y-2">
                  <h3 className="text-xs font-semibold text-[#C47752] dark:text-[#D48763]">{cat}</h3>
                  <ul className="space-y-1.5">
                    {catItems.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915]"
                      >
                        <button
                          type="button"
                          onClick={() => onToggleItem(item.id, !item.purchased)}
                          className="flex items-center gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                        >
                          <span
                            className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              item.purchased
                                ? 'bg-[#254735] border-[#254735] text-white'
                                : 'border-[#5A625B]/50'
                            }`}
                          >
                            {item.purchased && <Check className="w-3 h-3" aria-hidden="true" />}
                          </span>
                          <span
                            className={`text-sm truncate ${
                              item.purchased ? 'line-through text-[#5A625B]' : ''
                            }`}
                          >
                            {item.name}
                          </span>
                          {(item.quantity || item.unit) && (
                            <span className="text-xs text-[#5A625B] font-mono-tabular shrink-0">
                              {[item.quantity, item.unit].filter(Boolean).join(' ')}
                            </span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          aria-label={`Remove ${item.name}`}
                          className="p-1 text-[#5A625B] hover:text-[#C47752] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })
          )}
        </div>

        {completedCount > 0 && (
          <div className="p-4 border-t border-[#E3DDD0] dark:border-[#2C3A32] flex justify-end">
            <button
              type="button"
              onClick={onClearCompleted}
              className="text-xs font-semibold text-[#C47752] hover:underline cursor-pointer"
            >
              Clear Completed Items ({completedCount})
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
