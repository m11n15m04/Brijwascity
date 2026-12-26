import React from 'react';
import { X, ShoppingBag, CheckCircle2, History, Bike } from 'lucide-react';
import { SHOP_ITEMS } from '../../config/gameConfig';
import { useGameStore } from '../../store/gameStore';

export const ShopModal: React.FC = () => {
  const shopOpen = useGameStore((s) => s.shopOpen);
  const setShopOpen = useGameStore((s) => s.setShopOpen);
  const wallet = useGameStore((s) => s.wallet);
  const ownedVehicles = useGameStore((s) => s.ownedVehicles);
  const ownedUpgrades = useGameStore((s) => s.ownedUpgrades);
  const transactions = useGameStore((s) => s.transactions);
  const purchaseShopItem = useGameStore((s) => s.purchaseShopItem);

  if (!shopOpen) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 pointer-events-auto">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xl border border-[#e3a849]/55 ring-1 ring-inset ring-[#e3a849]/15 bg-[#18120c] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#e3a849]/25 bg-[#221910] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#e3a849]/40 bg-[#362515] text-[#f5ca7b]">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#ffdf9e]">
                BRAJPUR BAZAAR &amp; GARAGE
              </h2>
              <p className="text-xs text-[#cbb89d]">
                Snacks, Motorcycle Upgrades &amp; Vehicles · Virtual Game Currency
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="rounded-lg border border-[#e3a849]/40 bg-[#140e09] px-3.5 py-1.5 text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#cbb89d]">
                Wallet
              </div>
              <div className="font-mono-num text-base font-bold text-[#8ce08a]">
                ₹{wallet.toLocaleString('en-IN')}
              </div>
            </div>
            <button
              type="button"
              aria-label="Close shop"
              onClick={() => setShopOpen(false)}
              className="rounded-lg border border-[#e3a849]/30 bg-[#2b2015] p-2 text-[#f5dfb6] hover:bg-[#3a2c1d]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="grid flex-1 gap-5 overflow-y-auto p-5 md:grid-cols-5">
          {/* Catalog */}
          <div className="space-y-3 md:col-span-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#e3a849]">
                Available Goods &amp; Upgrades
              </h3>
              <span className="flex items-center gap-1.5 text-xs text-[#cbb89d]">
                <Bike className="h-3.5 w-3.5 text-[#f5ca7b]" />
                Owned Bikes: {ownedVehicles.length > 0 ? ownedVehicles.length : 'Test Ride Only'}
              </span>
            </div>

            {SHOP_ITEMS.map((item) => {
              const isOwned =
                (item.category === 'vehicle' && ownedVehicles.includes(item.id)) ||
                (item.category === 'upgrade' && ownedUpgrades.includes(item.id));
              const canAfford = wallet >= item.price;

              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#e3a849]/25 bg-[#221a12] p-3.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#f7efe2]">{item.name}</span>
                      <span className="rounded bg-[#33271a] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#e3a849]">
                        {item.category}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#b8a58b]">{item.description}</p>
                  </div>

                  {isOwned ? (
                    <span className="flex shrink-0 items-center gap-1 rounded-lg border border-[#84d987]/40 bg-[#1e3d23] px-3 py-1.5 text-xs font-bold text-[#9ff0a2]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Owned
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => purchaseShopItem(item)}
                      className={`shrink-0 rounded-lg px-3.5 py-2 font-mono-num text-xs font-extrabold transition ${
                        canAfford
                          ? 'bg-[#e3a849] text-[#1a120b] hover:bg-[#f2bd66]'
                          : 'cursor-not-allowed border border-[#e3a849]/20 bg-[#261d14] text-[#8a7965]'
                      }`}
                    >
                      Buy · ₹{item.price.toLocaleString('en-IN')}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Transaction History */}
          <div className="flex flex-col rounded-lg border border-[#e3a849]/20 bg-[#130e09] p-3.5 md:col-span-2">
            <div className="mb-3 flex items-center gap-2 border-b border-[#e3a849]/15 pb-2">
              <History className="h-4 w-4 text-[#e3a849]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#e3a849]">
                Passbook History
              </h3>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto pr-1 max-h-[340px]">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-2 rounded border border-[#e3a849]/10 bg-[#1c150e] px-2.5 py-2 text-xs"
                >
                  <div>
                    <div className="font-medium text-[#f2e6d0]">{tx.title}</div>
                    <div className="text-[10px] text-[#9c8b75]">{tx.timestamp}</div>
                  </div>
                  <div className="text-right font-mono-num">
                    <div className={tx.amount >= 0 ? 'font-bold text-[#8ce08a]' : 'font-bold text-[#f2856d]'}>
                      {tx.amount >= 0 ? `+₹${tx.amount}` : `-₹${Math.abs(tx.amount)}`}
                    </div>
                    <div className="text-[10px] text-[#8f7e68]">
                      Bal ₹{tx.balanceAfter.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
