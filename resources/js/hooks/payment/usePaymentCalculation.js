import { useMemo } from 'react';
import { calculateTotals, SERVICE_FEE_RATE } from '../../shared/utils/priceCalculations';

/**
 * usePaymentCalculation: Computes gross total, item discounts, global discount,
 * 3% service fee, and final total for both active checkout and History Edit mode.
 */
export const usePaymentCalculation = ({
    draftItems,
    discountType,
    discountValue,
    serviceFeeEnabled = false,
    isHistoryEdit = false,
    currentOrder
}) => {
    return useMemo(() => {
        if (isHistoryEdit && currentOrder) {
            // [BUGFIX] For historical orders, DO NOT recalculate totals based on draftItems.
            // draftItems may only contain a partial list of items (e.g. for merged tables),
            // which causes the recalculated global discount and final total to be incorrect.
            // Always use the exact values saved by the backend.
            const calculatedItemDiscounts = draftItems.reduce((sum, item) => {
                const type = item.discountType || item.discount_type || 'fixed';
                const val = Number(item.discount || 0);

                if (type === 'percent') {
                    return sum + (item.price * item.quantity * val) / 100;
                }

                return sum + val * item.quantity;
            }, 0);

            const savedServiceFeeEnabled = Boolean(currentOrder.service_fee_enabled);
            if (Boolean(serviceFeeEnabled) === savedServiceFeeEnabled) {
                return {
                    draftTotal: Number(currentOrder.subtotal) + calculatedItemDiscounts,
                    itemDiscountsTotal: calculatedItemDiscounts,
                    discountAmount: Number(currentOrder.discount_amount || 0),
                    serviceFeeAmount: Number(currentOrder.service_fee_amount || 0),
                    finalTotal: Number(currentOrder.total_price || 0)
                };
            }

            const baseAfterDiscount = Math.max(
                0,
                Number(currentOrder.subtotal ?? currentOrder.total_price) -
                    Number(currentOrder.discount_amount || 0)
            );
            const recalculatedServiceFee = serviceFeeEnabled
                ? Math.round(baseAfterDiscount * SERVICE_FEE_RATE)
                : 0;

            return {
                draftTotal: Number(currentOrder.subtotal) + calculatedItemDiscounts,
                itemDiscountsTotal: calculatedItemDiscounts,
                discountAmount: Number(currentOrder.discount_amount || 0),
                serviceFeeAmount: recalculatedServiceFee,
                finalTotal: baseAfterDiscount + recalculatedServiceFee
            };
        }

        const totals = calculateTotals(
            draftItems,
            {
                type: discountType,
                value: discountValue
            },
            serviceFeeEnabled
        );

        return {
            draftTotal: totals.grossTotal,
            itemDiscountsTotal: totals.itemDiscountsTotal,
            discountAmount: totals.globalDiscountAmount,
            serviceFeeAmount: totals.serviceFeeAmount,
            finalTotal: totals.finalTotal
        };
    }, [
        draftItems,
        discountType,
        discountValue,
        serviceFeeEnabled,
        isHistoryEdit,
        currentOrder
    ]);
};
