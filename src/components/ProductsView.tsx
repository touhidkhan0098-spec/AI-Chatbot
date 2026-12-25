import { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { deleteProduct, saveProduct } from '../services/localStore';
import type { Product, Workspace } from '../types';
import { SafeImage } from './SafeImage';

const EMPTY_FORM = {
  name: '',
  sku: '',
  category: 'Rings',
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
  workspace,
  products,
}: {
  workspace: Workspace;
  products: Product[];
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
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

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Piece name is required.');
      return;
    }
    saveProduct(
      {
        ...form,
        price: Math.max(0, Number(form.price) || 0),
        compareAtPrice: Math.max(0, Number(form.compareAtPrice) || 0),
        stock: Math.max(0, Math.floor(Number(form.stock) || 0)),
      },
      editingId || undefined
    );
    setModalOpen(false);
  };

  return (
    <div className="p-5 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#111211]">
            Jewellery collection
          </h1>
          <p className="text-sm text-[#525853]">
            AI Sellesman quotes exact prices, tarnish-free benefits, sizing guides, and gift box details from these pieces.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#FAF7F2] bg-[#0F3D2E] rounded-lg hover:bg-[#17523E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add piece</span>
        </button>
      </div>

      {products.length === 0 ? (
        <div className="bg-white border border-[#E5DDD0] rounded-xl p-10 text-center space-y-4">
          <p className="font-display text-xl font-bold text-[#111211]">
            No jewellery added yet
          </p>
          <p className="text-sm text-[#525853] max-w-md mx-auto">
            Add your rings, necklaces, earrings, or bangles so your AI closer can pitch every piece accurately.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 text-sm font-medium text-[#FAF7F2] bg-[#0F3D2E] rounded-lg hover:bg-[#17523E] cursor-pointer"
          >
            Add first piece
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {products.map((p) => (
            <div
              key={p.id}
              className="bg-white border border-[#E5DDD0] rounded-xl overflow-hidden flex flex-col sm:flex-row"
            >
              <div className="sm:w-44 aspect-[4/3] sm:aspect-auto shrink-0 border-b sm:border-b-0 sm:border-r border-[#E5DDD0] bg-[#F2EDE4]">
                <SafeImage
                  src={p.imageUrl}
                  alt={p.name}
                  className="w-full h-full object-cover"
                  fallbackLabel={p.name}
                />
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4 min-w-0">
                <div className="space-y-2">
                  <div className="min-w-0">
                    <p className="text-xs text-[#7A7D78]">
                      {p.category || 'Jewellery'}
                      {p.sku ? ` · ${p.sku}` : ''}
                      {' · '}
                      {p.active ? 'Active' : 'Paused'}
                    </p>
                    <h3 className="font-display text-xl font-bold text-[#111211] mt-0.5 leading-snug">
                      {p.name}
                    </h3>
                  </div>

                  <p className="text-sm text-[#525853] leading-relaxed line-clamp-2">
                    {p.shortPitch || 'No pitch written yet.'}
                  </p>
                  {p.objectionHandlers ? (
                    <p className="text-xs text-[#7A7D78] line-clamp-2">
                      Objection guide: {p.objectionHandlers}
                    </p>
                  ) : null}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#F2EDE4]">
                  <div className="tabular-nums text-sm">
                    <span className="font-semibold text-[#111211]">
                      {workspace.currency}
                      {p.price}
                    </span>
                    {p.compareAtPrice > p.price ? (
                      <span className="text-xs text-[#7A7D78] line-through ml-2">
                        {workspace.currency}
                        {p.compareAtPrice}
                      </span>
                    ) : null}
                    <span className="text-xs text-[#525853] ml-3">{p.stock} left</span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="p-1.5 text-[#525853] hover:text-[#111211] hover:bg-[#FAF7F2] rounded-lg transition-colors cursor-pointer"
                      aria-label={`Edit ${p.name}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteProduct(p.id)}
                      className="p-1.5 text-[#7A7D78] hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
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
        <div className="fixed inset-0 z-50 bg-[#111211]/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5DDD0] rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#111211]">
                {editingId ? 'Edit jewellery piece' : 'Add jewellery piece'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#7A7D78] hover:text-[#111211] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#525853]">Piece name</label>
                <input
                  required
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#525853]">Category</label>
                  <input
                    type="text"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="Rings, Necklaces, Earrings..."
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#525853]">SKU</label>
                  <input
                    type="text"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="e.g. JWL-RG-102"
                    className="w-full px-3 py-2 text-sm font-mono bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#525853]">
                    Price ({workspace.currency})
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min={0}
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#525853]">
                    Was ({workspace.currency})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={form.compareAtPrice}
                    onChange={(e) => setForm({ ...form, compareAtPrice: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#525853]">Stock</label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#525853]">Short selling pitch</label>
                <textarea
                  rows={2}
                  value={form.shortPitch}
                  onChange={(e) => setForm({ ...form, shortPitch: e.target.value })}
                  placeholder="Metal finish, sparkle, occasion..."
                  className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#525853]">Key benefits</label>
                <textarea
                  rows={2}
                  value={form.benefits}
                  onChange={(e) => setForm({ ...form, benefits: e.target.value })}
                  placeholder="Anti-tarnish, skin safe, gift box..."
                  className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#525853]">
                  How to handle buyer objections
                </label>
                <textarea
                  rows={2}
                  value={form.objectionHandlers}
                  onChange={(e) => setForm({ ...form, objectionHandlers: e.target.value })}
                  placeholder="Fade worry, ring sizing, price value..."
                  className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#525853]">Image URL (optional)</label>
                <input
                  type="text"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="https://... or /src/assets/..."
                  className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#525853] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  className="rounded border-[#E5DDD0] accent-[#0F3D2E]"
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
                  className="px-4 py-2 text-xs font-medium text-[#525853] bg-white border border-[#E5DDD0] rounded-lg hover:bg-[#FAF7F2] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#0F3D2E] rounded-lg hover:bg-[#17523E] cursor-pointer"
                >
                  Save piece
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
