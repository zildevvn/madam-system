import { useCallback, useEffect, useRef } from 'react';
import orderApi from '../../services/orderApi';
import toast from 'react-hot-toast';

/**
 * Normalizes both object-style item context and positional arguments
 * into a consistent { productId, tableId, value, origNote, price } shape.
 */
const normalizeItemContext = (itemContextOrProductId, tableId, value, originalNote = '', price = 0) => {
    if (itemContextOrProductId && typeof itemContextOrProductId === 'object') {
        return {
            productId: itemContextOrProductId.productId,
            tId: itemContextOrProductId.tableId,
            value: tableId,
            origNote: itemContextOrProductId.note || '',
            price: itemContextOrProductId.price || 0
        };
    }

    return {
        productId: itemContextOrProductId,
        tId: tableId,
        value,
        origNote: originalNote || '',
        price: price || 0
    };
};

const isMatchingDraftItem = (item, { productId, tId, origNote, price }, fallbackTableId) => {
    return (
        (item.product_id || item.id) === productId &&
        (item.tableId || fallbackTableId) === tId &&
        (item.note || '') === origNote &&
        Number(item.price || 0) === Number(price)
    );
};

/**
 * useOrderItemMutations: Handles draft item quantity, note, discount (with debounced API sync),
 * and adding new products to the target table inside PaymentModal.
 */
export const useOrderItemMutations = ({
    draftItems,
    onUpdateDraftItems,
    selectedTable,
    dbTableId,
    targetTableId,
    isHistoryEdit,
    onProductAdded
}) => {
    const itemDiscountDebounceTimers = useRef({});

    useEffect(() => {
        const timers = itemDiscountDebounceTimers.current;
        return () => {
            Object.values(timers).forEach(clearTimeout);
        };
    }, []);

    const handleUpdateQuantity = useCallback(
        (itemContextOrProductId, tableId, quantity, originalNote = '', price = 0) => {
            const ctx = normalizeItemContext(itemContextOrProductId, tableId, quantity, originalNote, price);
            const qty = ctx.value;
            const fallbackTId = dbTableId || selectedTable?.id;

            let newItems = [...draftItems];
            const matchingIndices = [];
            let currentTotal = 0;

            draftItems.forEach((i, idx) => {
                if (isMatchingDraftItem(i, ctx, fallbackTId)) {
                    matchingIndices.push(idx);
                    currentTotal += i.quantity;
                }
            });

            if (matchingIndices.length === 0) return;

            const diff = qty - currentTotal;
            if (diff === 0) return;

            if (qty < 1) {
                newItems = draftItems.filter((_, idx) => !matchingIndices.includes(idx));
            } else if (diff > 0) {
                const firstIdx = matchingIndices[0];
                newItems[firstIdx] = {
                    ...newItems[firstIdx],
                    quantity: newItems[firstIdx].quantity + diff
                };
            } else {
                let remainingDiff = -diff;
                for (let i = matchingIndices.length - 1; i >= 0; i--) {
                    const idx = matchingIndices[i];
                    if (newItems[idx].quantity > remainingDiff) {
                        newItems[idx] = {
                            ...newItems[idx],
                            quantity: newItems[idx].quantity - remainingDiff
                        };
                        break;
                    }
                    remainingDiff -= newItems[idx].quantity;
                    newItems[idx] = null;
                    if (remainingDiff === 0) break;
                }
                newItems = newItems.filter(Boolean);
            }

            onUpdateDraftItems(newItems);
        },
        [draftItems, selectedTable, dbTableId, onUpdateDraftItems]
    );

    const handleUpdateNote = useCallback(
        (itemContextOrProductId, tableId, note, originalNote = '', price = 0) => {
            const ctx = normalizeItemContext(itemContextOrProductId, tableId, note, originalNote, price);
            const fallbackTId = dbTableId || selectedTable?.id;

            const newItems = draftItems.map(i =>
                isMatchingDraftItem(i, ctx, fallbackTId) ? { ...i, note: ctx.value } : i
            );

            onUpdateDraftItems(newItems);
        },
        [draftItems, selectedTable, dbTableId, onUpdateDraftItems]
    );

    const handleUpdateItemDiscount = useCallback(
        (itemContextOrProductId, tableId, updates, originalNote = '', price = 0) => {
            const ctx = normalizeItemContext(itemContextOrProductId, tableId, updates, originalNote, price);
            const fallbackTId = dbTableId || selectedTable?.id;
            let matchedItem = null;

            const newItems = draftItems.map(i => {
                if (isMatchingDraftItem(i, ctx, fallbackTId)) {
                    matchedItem = { ...i, ...ctx.value };
                    return matchedItem;
                }
                return i;
            });

            onUpdateDraftItems(newItems);

            // [WHY] Fire debounced API call to persist item discount while local state updates instantly
            if (
                matchedItem &&
                !isHistoryEdit &&
                (matchedItem.order_item_id ||
                    (typeof matchedItem.id === 'number' && matchedItem.id !== matchedItem.product_id))
            ) {
                const dbItemId = matchedItem.order_item_id || matchedItem.id;

                if (itemDiscountDebounceTimers.current[dbItemId]) {
                    clearTimeout(itemDiscountDebounceTimers.current[dbItemId]);
                }

                itemDiscountDebounceTimers.current[dbItemId] = setTimeout(async () => {
                    try {
                        await orderApi.updateItemDiscount(dbItemId, {
                            discount_type: matchedItem.discountType || matchedItem.discount_type || 'fixed',
                            discount: Number(matchedItem.discount) || 0
                        });
                    } catch (err) {
                        console.error('Failed to update item discount', err);
                        toast.error('Lỗi khi lưu giảm giá món!');
                    }
                }, 500);
            }
        },
        [draftItems, selectedTable, dbTableId, onUpdateDraftItems, isHistoryEdit]
    );

    const handleAddProduct = useCallback(
        product => {
            const activeTId = targetTableId || dbTableId || selectedTable?.id;

            const existing = draftItems.find(
                i => (i.product_id || i.id) === product.id && (i.tableId || activeTId) === activeTId
            );

            const newItems = existing
                ? draftItems.map(i => (i === existing ? { ...i, quantity: i.quantity + 1 } : i))
                : [
                      ...draftItems,
                      {
                          id: product.id,
                          product_id: product.id,
                          name: product.name,
                          price: product.price,
                          quantity: 1,
                          note: '',
                          discount: 0,
                          discountType: 'fixed',
                          tableId: activeTId
                      }
                  ];

            onUpdateDraftItems(newItems);
            onProductAdded?.();
        },
        [draftItems, targetTableId, selectedTable?.id, onUpdateDraftItems, dbTableId, onProductAdded]
    );

    return {
        handleUpdateQuantity,
        handleUpdateNote,
        handleUpdateItemDiscount,
        handleAddProduct
    };
};
