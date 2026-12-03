import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import { useCart } from "../context/useCart.js";
import PageHeader, { HeaderButton } from "../components/PageHeader";
import { ShoppingBag as HeaderIcon } from "lucide-react";
import ProductImage from "../components/medical/ProductImage";
import { useDeliveryCharges } from "../components/medical/useDeliveryCharges";
import { CartSwap } from "../components/medical/CartSwaps";
import { useCartSwaps } from "../components/medical/useCartSwaps";

const Cart = () => {
  const {
    items,
    itemCount,
    subtotal,
    setQuantity,
    removeItem,
    clearCart,
    replaceItems,
    storageError,
  } = useCart();
  const swaps = useCartSwaps(items);
  const charges = useDeliveryCharges();
  const deliveryFee = charges.feeFor(subtotal);
  const amountForFreeDelivery = deliveryFee && charges.freeAbove > 0 ? charges.freeAbove - subtotal : 0;

  return (
    <>
      <Navbar />
      <main className="min-h-[65vh] bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <PageHeader
            icon={HeaderIcon}
            tone="emerald"
            eyebrow="Your basket"
            title="Shopping cart"
            subtitle={`${itemCount} ${itemCount === 1 ? "item" : "items"} · saved in this browser`}
            actions={items.length > 0 && (
              <HeaderButton onClick={clearCart} className="text-red-700">
                <Trash2 size={16} /> Clear cart
              </HeaderButton>
            )}
          />

          {storageError && (
            <p
              role="status"
              className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
            >
              {storageError}
            </p>
          )}

          {items.length === 0 ? (
            <section className="mt-8 rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-800">
                <ShoppingBag size={28} />
              </span>
              <h2 className="mt-5 text-xl font-bold text-slate-950">
                Your cart is empty
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
                Browse medicines from pharmacies near you and add what you
                need. One order comes from one pharmacy.
              </p>
              <Link
                to="/medicines"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-800"
              >
                Browse medicines <ArrowRight size={17} />
              </Link>
            </section>
          ) : (
            <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
              <section
                aria-label="Cart items"
                className="space-y-4"
              >
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
                  <span className="font-semibold">Pharmacy:</span>{" "}
                  {items[0].storeName}. Each order is packed and delivered by one pharmacy.
                </div>

                {items.map((item) => (
                  <article
                    key={item.id}
                    className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[112px_minmax(0,1fr)_auto] sm:items-center sm:p-5"
                  >
                    <Link
                      to={`/medicines/${item.id}`}
                      aria-label={`View ${item.name} details`}
                      className="flex h-28 items-center justify-center overflow-hidden rounded-xl bg-slate-50"
                    >
                      <ProductImage src={item.image} alt={item.name} className="h-full w-full" iconSize={32} />
                    </Link>

                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                        {item.category}
                      </p>
                      <Link
                        to={`/medicines/${item.id}`}
                        className="mt-1 inline-block text-lg font-bold text-slate-950 hover:text-blue-800"
                      >
                        {item.name}
                      </Link>
                      <p className="mt-1 text-sm text-slate-600">
                        {item.brand} · {item.packSize}
                      </p>
                      {item.prescriptionRequired && (
                        <p className="mt-2 inline-flex rounded-full bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-800">
                          Prescription required
                        </p>
                      )}
                      <p className="mt-2 text-xs text-slate-500">
                        Sold by {item.storeName}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                      <p className="text-lg font-bold text-slate-950">
                        ₹{item.price * item.quantity}
                        <span className="mt-0.5 block text-right text-xs font-normal text-slate-500">
                          ₹{item.price} each
                        </span>
                      </p>
                      <div className="flex items-center gap-3">
                        <div
                          className="inline-flex items-center rounded-lg border border-slate-300"
                          aria-label={`Quantity for ${item.name}`}
                        >
                          <button
                            type="button"
                            aria-label={`Decrease ${item.name} quantity`}
                            onClick={() =>
                              setQuantity(item.id, item.quantity - 1)
                            }
                            className="flex h-9 w-9 items-center justify-center text-slate-700 hover:bg-slate-50"
                          >
                            <Minus size={15} />
                          </button>
                          <span className="min-w-8 text-center text-sm font-semibold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase ${item.name} quantity`}
                            onClick={() =>
                              setQuantity(item.id, item.quantity + 1)
                            }
                            className="flex h-9 w-9 items-center justify-center text-slate-700 hover:bg-slate-50"
                          >
                            <Plus size={15} />
                          </button>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${item.name}`}
                          onClick={() => removeItem(item.id)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-red-700 transition hover:bg-red-50"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </div>
                    <CartSwap item={item} swap={swaps[item.id]} items={items} replaceItems={replaceItems} />
                  </article>
                ))}

                <Link
                  to="/medicines"
                  className="inline-flex items-center gap-2 px-1 py-2 text-sm font-semibold text-blue-800 hover:text-blue-950"
                >
                  <ArrowRight className="rotate-180" size={16} />
                  Continue shopping
                </Link>
              </section>

              <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-24">
                <h2 className="text-lg font-bold text-slate-950">
                  Order summary
                </h2>
                <div className="mt-5 space-y-3 text-sm">
                  <div className="flex justify-between gap-3 text-slate-600">
                    <span>Items ({itemCount})</span>
                    <span>₹{subtotal}</span>
                  </div>
                  <div className="flex justify-between gap-3 text-slate-600">
                    <span>Delivery</span>
                    <span>{deliveryFee === null ? "—" : deliveryFee ? `₹${deliveryFee}` : "Free"}</span>
                  </div>
                  {amountForFreeDelivery > 0 && (
                    <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                      Add ₹{amountForFreeDelivery} more for free delivery.
                    </p>
                  )}
                  <div className="border-t border-slate-200 pt-3">
                    <div className="flex justify-between text-base font-bold text-slate-950">
                      <span>Total</span>
                      <span>₹{subtotal + (deliveryFee ?? 0)}</span>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-slate-500">
                      Pay online or in cash on delivery.
                    </p>
                  </div>
                </div>
                <Link
                  to="/checkout"
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-800"
                >
                  Proceed to checkout <ArrowRight size={17} />
                </Link>
                <p className="mt-3 text-center text-xs leading-5 text-slate-500">
                  Checkout asks for delivery details and any required
                  prescription file.
                </p>
              </aside>
            </div>
          )}
        </div>
      </main>
    </>
  );
};

export default Cart;
