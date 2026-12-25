import { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { createOrder, updateOrderStatus } from '../services/localStore';
import type { Channel, OrderStatus, Product, SalesOrder, Workspace } from '../types';
import { CHANNEL_META, ChannelIcon } from './ChannelIcon';

const STATUS_LABEL: Record<OrderStatus, string> = {
  new: 'New',
  confirmed: 'Confirmed',
  shipped: 'Shipped',
  cancelled: 'Cancelled',
};

const STATUS_STYLE: Record<OrderStatus, string> = {
  new: 'text-[#8C6D2E] font-medium',
  confirmed: 'text-[#0F3D2E] font-semibold',
  shipped: 'text-[#111211] font-semibold',
  cancelled: 'text-rose-700',
};

export function OrdersView({
  workspace,
  orders,
  products,
}: {
  workspace: Workspace;
  orders: SalesOrder[];
  products: Product[];
}) {
  const [filter, setFilter] = useState<'all' | OrderStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [channel, setChannel] = useState<Channel>('whatsapp');
  const [productName, setProductName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const visibleOrders = useMemo(() => {
    if (filter === 'all') return orders;
    return orders.filter((o) => o.status === filter);
  }, [orders, filter]);

  const metrics = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    const revenue = activeOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
    const awaiting = orders.filter((o) => o.status === 'new').length;
    const shipped = orders.filter((o) => o.status === 'shipped').length;
    return { total: orders.length, revenue, awaiting, shipped };
  }, [orders]);

  const handleCreateManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !productName.trim() || saving) return;
    const matched = products.find(
      (p) => p.name.toLowerCase() === productName.trim().toLowerCase()
    );
    setSaving(true);
    try {
      createOrder({
        conversationId: '',
        customerName: customerName.trim(),
        customerContact: customerContact.trim(),
        channel,
        productName: productName.trim(),
        quantity,
        unitPrice: matched?.price ?? 0,
        deliveryAddress: deliveryAddress.trim(),
        notes: notes.trim(),
      });
      setModalOpen(false);
      setCustomerName('');
      setCustomerContact('');
      setProductName('');
      setQuantity(1);
      setDeliveryAddress('');
      setNotes('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#111211]">
            Orders &amp; reservations
          </h1>
          <p className="text-sm text-[#525853]">
            Track every jewellery order closed across WhatsApp, Messenger, and Instagram.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setProductName(products[0]?.name || '');
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#FAF7F2] bg-[#0F3D2E] rounded-lg hover:bg-[#17523E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add order</span>
        </button>
      </div>

      {/* Horizontal KPI summary strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E5DDD0] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#E5DDD0]">
        <div className="p-5">
          <p className="text-xs text-[#7A7D78]">Booked revenue</p>
          <p className="font-display text-3xl font-semibold text-[#111211] tabular-nums mt-1">
            {workspace.currency}
            {metrics.revenue.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#7A7D78]">Total orders</p>
          <p className="font-display text-3xl font-semibold text-[#111211] tabular-nums mt-1">
            {metrics.total}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#7A7D78]">Awaiting confirmation</p>
          <p className="font-display text-3xl font-semibold text-[#0F3D2E] tabular-nums mt-1">
            {metrics.awaiting}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#7A7D78]">Dispatched</p>
          <p className="font-display text-3xl font-semibold text-[#111211] tabular-nums mt-1">
            {metrics.shipped}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 bg-[#F2EDE4] border border-[#E5DDD0] rounded-lg w-fit overflow-x-auto max-w-full">
        {(['all', 'new', 'confirmed', 'shipped', 'cancelled'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              filter === st
                ? 'bg-[#111211] text-[#FAF7F2]'
                : 'text-[#525853] hover:text-[#111211]'
            }`}
          >
            {st === 'all' ? 'All orders' : STATUS_LABEL[st]}
          </button>
        ))}
      </div>

      <div className="bg-white border border-[#E5DDD0] rounded-xl overflow-x-auto">
        {visibleOrders.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="font-display text-xl font-semibold text-[#111211]">
              No orders in this view yet
            </p>
            <p className="text-sm text-[#525853]">
              Orders appear here automatically when you confirm a buyer from the Inbox or record one manually.
            </p>
          </div>
        ) : (
          <table className="w-full text-sm border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-[#E5DDD0] text-left text-xs font-medium text-[#7A7D78] bg-[#FAF7F2]">
                <th className="py-3 px-4">Buyer</th>
                <th className="py-3 px-4">Channel</th>
                <th className="py-3 px-4">Piece</th>
                <th className="py-3 px-4 text-right">Qty</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EDE4]">
              {visibleOrders.map((o) => {
                const locked = o.status === 'shipped' || o.status === 'cancelled';
                return (
                  <tr key={o.id} className="hover:bg-[#FAF7F2]/80 transition-colors">
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#111211]">{o.customerName}</p>
                      <p className="text-xs text-[#7A7D78]">{o.customerContact || 'No contact'}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#525853]">
                        <ChannelIcon channel={o.channel} className="w-3.5 h-3.5" />
                        {CHANNEL_META[o.channel].label}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-[#111211] font-medium">{o.productName}</p>
                      {o.deliveryAddress || o.notes ? (
                        <p className="text-xs text-[#7A7D78] truncate max-w-[260px]">
                          {[o.deliveryAddress, o.notes].filter(Boolean).join(' · ')}
                        </p>
                      ) : null}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-[#525853]">
                      {o.quantity}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums font-semibold text-[#111211]">
                      {workspace.currency}
                      {o.totalAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`text-xs ${STATUS_STYLE[o.status]}`}>
                        {STATUS_LABEL[o.status]}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {locked ? (
                        <span className="text-xs text-[#7A7D78]">Finalized</span>
                      ) : (
                        <select
                          aria-label={`Update status for ${o.customerName}`}
                          value={o.status}
                          onChange={(e) =>
                            updateOrderStatus(o.id, e.target.value as OrderStatus)
                          }
                          className="text-xs border border-[#E5DDD0] rounded-md px-2 py-1 bg-white text-[#111211] focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E] cursor-pointer"
                        >
                          <option value="new">New</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="shipped">Shipped</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {modalOpen ? (
        <div className="fixed inset-0 z-50 bg-[#111211]/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5DDD0] rounded-xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[#111211]">Add order</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#7A7D78] hover:text-[#111211] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateManual} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#525853]">Buyer name</label>
                  <input
                    required
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E5DDD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#525853]">Channel</label>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as Channel)}
                    className="w-full px-3 py-2 text-sm border border-[#E5DDD0] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                  >
                    <option value="whatsapp">WhatsApp</option>
                    <option value="messenger">Messenger</option>
                    <option value="instagram">Instagram</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#525853]">Phone / Handle</label>
                <input
                  type="text"
                  value={customerContact}
                  onChange={(e) => setCustomerContact(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E5DDD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2 space-y-1">
                  <label className="block text-xs font-medium text-[#525853]">Piece</label>
                  <input
                    required
                    list="manual-product-list"
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E5DDD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                  />
                  <datalist id="manual-product-list">
                    {products.map((p) => (
                      <option key={p.id} value={p.name} />
                    ))}
                  </datalist>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#525853]">Qty</label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={999}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 text-sm tabular-nums border border-[#E5DDD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#525853]">Delivery address</label>
                <input
                  type="text"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E5DDD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#525853]">
                  Gift note / sizing
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ring size, velvet gift card message, chain length..."
                  className="w-full px-3 py-2 text-sm border border-[#E5DDD0] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                />
              </div>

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
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#0F3D2E] rounded-lg hover:bg-[#17523E] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
