import { useState, useCallback } from 'react';
import orderApi from '../../services/orderApi';

/**
 * useOrderSplit: Manages split-bill selection state and distributes
 * consolidated quantities back to underlying DB order items on split.
 */
export const useOrderSplit = ({
    currentOrder,
    draftItems,
    isProcessing,
    setIsProcessing,
    onPaymentSuccess
}) => {
    const [isSplitMode, setIsSplitMode] = useState(false);
    const [selectedSplitItems, setSelectedSplitItems] = useState([]);

    const handleSplitOrder = useCallback(async () => {
        if (!currentOrder || selectedSplitItems.length === 0 || isProcessing) {
            return;
        }

        setIsProcessing(true);

        try {
            const distributedSplitItems = [];

            selectedSplitItems.forEach(splitItem => {
                const splitItemId = splitItem.order_item_id || splitItem.id;
                const repItem = draftItems.find(
                    it => String(it.order_item_id || it.id) === String(splitItemId)
                );

                if (!repItem) return;

                const matchingItems = draftItems.filter(it => {
                    const sameBase = repItem.product_id
                        ? it.product_id === repItem.product_id
                        : it.name === repItem.name;

                    return (
                        sameBase &&
                        (it.note || '') === (repItem.note || '') &&
                        Number(it.price) === Number(repItem.price) &&
                        Number(it.discount || 0) === Number(repItem.discount || 0) &&
                        (it.discount_type || it.discountType || '') ===
                            (repItem.discount_type || repItem.discountType || '')
                    );
                });

                let remainingToSplit = splitItem.quantity;

                for (const it of matchingItems) {
                    if (remainingToSplit <= 0) break;

                    const actualId = it.order_item_id || it.id;
                    if (!actualId) continue;

                    const splitQty = Math.min(it.quantity, remainingToSplit);
                    distributedSplitItems.push({
                        order_item_id: actualId,
                        quantity: splitQty
                    });
                    remainingToSplit -= splitQty;
                }
            });

            if (distributedSplitItems.length === 0) {
                setIsProcessing(false);
                return;
            }

            const response = await orderApi.split(currentOrder.id, distributedSplitItems);

            setIsSplitMode(false);
            setSelectedSplitItems([]);

            onPaymentSuccess(response.data.new_order);

            return response.data;
        } catch (err) {
            console.error('Split failed:', err);
            alert('Có lỗi xảy ra khi tách đơn. Vui lòng thử lại.');
        } finally {
            setIsProcessing(false);
        }
    }, [currentOrder, selectedSplitItems, draftItems, isProcessing, setIsProcessing, onPaymentSuccess]);

    const toggleSplitItem = useCallback(item => {
        setSelectedSplitItems(prev => {
            const itemId = item.order_item_id || item.id;
            const existing = prev.find(i => String(i.order_item_id || i.id) === String(itemId));

            if (existing) {
                return prev.filter(i => String(i.order_item_id || i.id) !== String(itemId));
            }

            return [
                ...prev,
                {
                    order_item_id: itemId,
                    quantity: 1
                }
            ];
        });
    }, []);

    const handleUpdateSplitQuantity = useCallback((itemId, quantity) => {
        setSelectedSplitItems(prev =>
            prev.map(i =>
                String(i.order_item_id || i.id) === String(itemId) ? { ...i, quantity } : i
            )
        );
    }, []);

    return {
        isSplitMode,
        setIsSplitMode,
        selectedSplitItems,
        handleSplitOrder,
        toggleSplitItem,
        handleUpdateSplitQuantity
    };
};
