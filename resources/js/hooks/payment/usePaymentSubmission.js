import { useCallback } from 'react';
import orderApi from '../../services/orderApi';
import { useAppDispatch } from '../../store/hooks';
import { markOrderAsPrinted } from '../../store/slices/tableSlice';

/**
 * usePaymentSubmission: Handles checkout + completion, history payment updates,
 * table cancellation, and invoice print snapshot preparation.
 */
export const usePaymentSubmission = ({
    currentOrder,
    selectedTable,
    draftItems,
    discountType,
    discountValue,
    cashierNote,
    requiresVat,
    serviceFeeEnabled,
    isHistoryEdit,
    paymentMethod,
    payments,
    isProcessing,
    setIsProcessing,
    onPaymentSuccess,
    onPreparePrint
}) => {
    const dispatch = useAppDispatch();

    const handlePayment = useCallback(async () => {
        if (!currentOrder || !paymentMethod || isProcessing) {
            return;
        }

        setIsProcessing(true);

        try {
            if (isHistoryEdit) {
                await orderApi.updatePayment(currentOrder.id, {
                    payment_method: paymentMethod,
                    payments: paymentMethod === 'split' ? payments : [],
                    discount_type: discountType,
                    discount_value: discountValue,
                    cashier_note: cashierNote,
                    service_fee_enabled: Boolean(serviceFeeEnabled)
                });
            } else {
                // 1. Persist changes to DB if draft items changed (skip read-only group orders)
                if (!currentOrder.isGroup) {
                    await orderApi.checkout(currentOrder.id, {
                        items: draftItems.map(i => ({
                            product_id: i.isCustom || i.product_id === null ? null : i.product_id || i.id,
                            order_item_id:
                                i.order_item_id ||
                                (typeof i.id === 'number' && i.id !== i.product_id ? i.id : null),
                            name: i.isCustom || i.product_id === null ? i.name : undefined,
                            type: i.isCustom || i.product_id === null ? i.type : undefined,
                            quantity: i.quantity,
                            price: i.price,
                            note: i.note,
                            discount: i.discount || 0,
                            discount_type: i.discountType || 'fixed',
                            table_id: i.tableId || currentOrder.tableId
                        })),
                        merged_tables: currentOrder?.mergedTables || selectedTable?.merged_tables || null
                    });
                }

                // 2. Complete payment for ALL related orders in ONE atomic call
                const relatedIds = currentOrder.relatedOrderIds || [currentOrder.id];

                await orderApi.complete(currentOrder.id, {
                    payment_method: paymentMethod,
                    payments: paymentMethod === 'split' ? payments : [],
                    discount_type: discountType,
                    discount_value: discountValue,
                    cashier_note: cashierNote,
                    requires_vat: Boolean(requiresVat),
                    service_fee_enabled: Boolean(serviceFeeEnabled),
                    sibling_order_ids: relatedIds
                });
            }

            onPaymentSuccess();
        } catch (err) {
            console.error('Payment failed:', err);
            alert('Có lỗi xảy ra khi cập nhật. Vui lòng thử lại.');
        } finally {
            setIsProcessing(false);
        }
    }, [
        currentOrder,
        paymentMethod,
        isProcessing,
        setIsProcessing,
        draftItems,
        selectedTable,
        discountType,
        discountValue,
        cashierNote,
        requiresVat,
        serviceFeeEnabled,
        payments,
        onPaymentSuccess,
        isHistoryEdit
    ]);

    const handleCancelTable = useCallback(async () => {
        if (!currentOrder || isProcessing) {
            return;
        }

        setIsProcessing(true);

        try {
            await orderApi.cancel(currentOrder.id, {
                sibling_order_ids: currentOrder.relatedOrderIds || []
            });

            onPaymentSuccess();
        } catch (err) {
            console.error('Failed to cancel table:', err);
            alert('Không thể hủy bàn. Vui lòng thử lại.');
        } finally {
            setIsProcessing(false);
        }
    }, [currentOrder, isProcessing, setIsProcessing, onPaymentSuccess]);

    const handlePrintInvoice = useCallback(async () => {
        if (!currentOrder?.id) {
            window.print();
            return;
        }

        const siblingOrderIds = currentOrder.relatedOrderIds || [];

        dispatch(
            markOrderAsPrinted({
                orderId: currentOrder.id,
                siblingOrderIds
            })
        );

        onPreparePrint({
            order: {
                ...currentOrder,
                items: draftItems.map(item => ({ ...item }))
            },
            siblingOrderIds,
            discountType,
            discountValue,
            serviceFeeEnabled,
            paymentMethod,
            payments: payments.map(payment => ({ ...payment }))
        });

        try {
            await orderApi.markPrinted(currentOrder.id, siblingOrderIds);
        } catch (err) {
            console.error('Failed to mark order as printed:', err);
        }
    }, [
        currentOrder,
        draftItems,
        discountType,
        discountValue,
        serviceFeeEnabled,
        paymentMethod,
        payments,
        dispatch,
        onPreparePrint
    ]);

    return {
        handlePayment,
        handleCancelTable,
        handlePrintInvoice
    };
};
