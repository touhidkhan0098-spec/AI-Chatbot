import { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { deleteProduct, saveProduct } from '../services/firestoreService';
import type { Product, Workspace } from '../types';
import { SafeImage } from './SafeImage';

const EMPTY_FORM = {
  name: '',
  sku: '',
  category: '',
  price: 0,
  compareAtPrice: 0,
  stock: 10,
  shortPitch: '',
  benefits: '',
  objectionHandlers: '',
  imageUrl: '',
  active: true,
};

export function ProductsView({
  uid,
  workspace,
  products,
  onLoadDemo,
  seedingDemo,
}: {
  uid: string;
  workspace: Workspace;
  products: Product[];
  onLoadDemo: () => void;
  seedingDemo: boolean;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      sku: p.sku,
      category: p.category,
      price: p.price,
      compareAtPrice: p.compareAtPrice,
      stock: p.stock,
      shortPitch: p.shortPitch,
      benefits: p.benefits,
      objectionHandlers: p.objectionHandlers,
      imageUrl: p.imageUrl,
      active: p.active,
    });
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Product name is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await saveProduct(
        uid,
        {
          ...form,
          price: Math.max(0, Number(form.price) || 0),
          compareAtPrice: Math.max(0, Number(form.compareAtPrice) || 0),
          stock: Math.max(0, Math.floor(Number(form.stock) || 0)),
        },
        editingId || undefined
      );
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Product catalog
          </h1>
          <p className="text-sm text-slate-600">
            Your AI salesperson quotes exact pricing, benefits, stock counts, and objection responses from these items.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add product</span>
        </button>
      </div>

      {products.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
          <p className="font-display text-base font-semibold text-slate-900">
            No products added yet
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Add the items you sell so the AI knows how to pitch them accurately across WhatsApp, Messenger, and Instagram.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={openCreate}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 cursor-pointer"
            >
              Add first product
            </button>
            {!workspace.seededDemo ? (
              <button
                type="button"
                onClick={onLoadDemo}
                disabled={seedingDemo}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                {seedingDemo ? 'Loading...' : 'Load sample catalog'}
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-2 gap-6">
          {products.map((p) => (
            <div
              key={p.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col sm:flex-row"
            >
              <div className="sm:w-44 aspect-[4/3] sm:aspect-auto shrink-0 border-b sm:border-b-0 sm:border-r border-slate-200 bg-slate-100">
                <SafeImage
                  src={p.imageUrl}
                  alt={p.name}
                  className="w-full h-full object-cover"
                  fallbackLabel={p.name}
                />
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4 min-w-0">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">
                        {p.category || 'General'}
                        {p.sku ? ` · ${p.sku}` : ''}
                        {' · '}
                        {p.active ? 'Active' : 'Paused'}
                      </p>
                      <h3 className="font-display text-base font-semibold text-slate-900 mt-0.5 truncate">
                        {p.name}
                      </h3>
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
                    {p.shortPitch || 'No pitch written yet.'}
                  </p>
                  {p.objectionHandlers ? (
                    <p className="text-xs text-slate-500 line-clamp-2">
                      Objection guide: {p.objectionHandlers}
                    </p>
                  ) : null}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <div className="tabular-nums text-sm">
                    <span className="font-semibold text-slate-900">
                      {workspace.currency}
                      {p.price}
                    </span>
                    {p.compareAtPrice > p.price ? (
                      <span className="text-xs text-slate-400 line-through ml-2">
                        {workspace.currency}
                        {p.compareAtPrice}
                      </span>
                    ) : null}
                    <span className="text-xs text-slate-500 ml-3">{p.stock} in stock</span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                      aria-label={`Edit ${p.name}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteProduct(p.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen ? (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-900">
                {editingId ? 'Edit product' : 'Add product'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Product name</label>
                <input
                  required
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">Category</label>
                  <input
                    type="text"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="e.g. Wearables"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">SKU</label>
                  <input
                    type="text"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="e.g. WTCH-01"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Price ({workspace.currency})
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min={0}
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Was ({workspace.currency})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={form.compareAtPrice}
                    onChange={(e) => setForm({ ...form, compareAtPrice: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">Stock</label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Short selling pitch</label>
                <textarea
                  rows={2}
                  value={form.shortPitch}
                  onChange={(e) => setForm({ ...form, shortPitch: e.target.value })}
                  placeholder="One punchy sentence on why buyers love this item..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Key benefits</label>
                <textarea
                  rows={2}
                  value={form.benefits}
                  onChange={(e) => setForm({ ...form, benefits: e.target.value })}
                  placeholder="Materials, battery life, fit, warranty..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">
                  How to handle buyer objections
                </label>
                <textarea
                  rows={2}
                  value={form.objectionHandlers}
                  onChange={(e) => setForm({ ...form, objectionHandlers: e.target.value })}
                  placeholder="Price, sizing, quality, trust answers..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Image URL (optional)</label>
                <input
                  type="text"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="https://... or /src/assets/..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>Include in AI sales replies</span>
              </label>

              {error ? (
                <p className="text-xs text-rose-700" role="alert">
                  {error}
                </p>
              ) : null}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
