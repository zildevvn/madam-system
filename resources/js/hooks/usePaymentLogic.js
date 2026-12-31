import { useState, useMemo, useCallback } from 'react';
import { usePaymentCalculation } from './payment/usePaymentCalculation';
import { usePaymentProductSearch } from './payment/usePaymentProductSearch';
import { useOrderItemMutations } from './payment/useOrderItemMutations';
import { useOrderSplit } from './payment/useOrderSplit';
import { usePaymentSubmission } from './payment/usePaymentSubmission';

/**
 * usePaymentLogic: Facade composing payment calculation, product search,
 * draft item mutations, bill splitting, and payment/print submission.
 * [WHY] Tách UI và logic — keeps PaymentModal focused on rendering while
 * keeping each sub-domain modular and maintainable.
 */
export const usePaymentLogic = ({
    selectedTable,
    currentOrder,
    onPaymentSuccess,
    draftItems,
    onUpdateDraftItems,
    discountType,
    discountValue,
    cashierNote,
    requiresVat = false,
    serviceFeeEnabled = false,
    isHistoryEdit = false,
    paymentMethod,
    setPaymentMethod,
    payments = [],
    setPayments,
    onPreparePrint
}) => {
    const dbTableId = useMemo(
        () =>
            selectedTable?.originalTableId ||
            currentOrder?.tableId ||
            currentOrder?.table_id ||
            currentOrder?.table?.id,
        [selectedTable, currentOrder]
    );

    const [isProcessing, setIsProcessing] = useState(false);

    const [targetTableId, setTargetTableId] = useState(() => {
        const tableIds = currentOrder?.reservation?.table_ids;
        if (currentOrder?.reservation?.type === 'group' && Array.isArray(tableIds) && tableIds.length > 0) {
            return Number([...tableIds].sort((a, b) => Number(a) - Number(b))[0]);
        }
        return dbTableId || selectedTable?.id;
    });

    const {
        draftTotal,
        itemDiscountsTotal,
        discountAmount,
        serviceFeeAmount,
        finalTotal
    } = usePaymentCalculation({
        draftItems,
        discountType,
        discountValue,
        serviceFeeEnabled,
        isHistoryEdit,
        currentOrder
    });

    const {
        allProducts,
        searchQuery,
        setSearchQuery,
        showProductSearch,
        setShowProductSearch,
        filteredProducts
    } = usePaymentProductSearch();

    const handleProductAdded = useCallback(() => {
        setShowProductSearch(false);
        setSearchQuery('');
    }, [setShowProductSearch, setSearchQuery]);

    const {
        handleUpdateQuantity,
        handleUpdateNote,
        handleUpdateItemDiscount,
        handleAddProduct
    } = useOrderItemMutations({
        draftItems,
        onUpdateDraftItems,
        selectedTable,
        dbTableId,
        targetTableId,
        isHistoryEdit,
        onProductAdded: handleProductAdded
    });

    const {
        isSplitMode,
        setIsSplitMode,
        selectedSplitItems,
        handleSplitOrder,
        toggleSplitItem,
        handleUpdateSplitQuantity
    } = useOrderSplit({
        currentOrder,
        draftItems,
        isProcessing,
        setIsProcessing,
        onPaymentSuccess
    });

    const {
        handlePayment,
        handleCancelTable,
        handlePrintInvoice
    } = usePaymentSubmission({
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
    });

    return {
        paymentMethod,
        setPaymentMethod,
        isProcessing,
        isSplitMode,
        setIsSplitMode,
        selectedSplitItems,
        handleSplitOrder,
        toggleSplitItem,
        handleUpdateSplitQuantity,
        handleCancelTable,
        handlePrintInvoice,
        allProducts,
        searchQuery,
        setSearchQuery,
        showProductSearch,
        setShowProductSearch,
        targetTableId,
        setTargetTableId,
        draftTotal,
        itemDiscountsTotal,
        discountAmount,
        serviceFeeAmount,
        finalTotal,
        handlePayment,
        handleUpdateQuantity,
        handleUpdateNote,
        handleUpdateItemDiscount,
        handleAddProduct,
        filteredProducts
    };
};
