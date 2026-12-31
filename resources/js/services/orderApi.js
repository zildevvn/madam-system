import axios from 'axios';

/**
 * orderApi
 * [WHY] Centralized API service for Order resource.
 * [RULE] Follows a consistent Action-based REST contract.
 */
const orderApi = {
    // --- QUERIES ---
    fetchActiveOrder: async (tableId) => {
        const response = await axios.get(`/api/tables/${tableId}/active-order`);
        return response.data;
    },
    fetchHistory: async (limit = 20, config = {}) => {
        const response = await axios.get(`/api/orders/history?limit=${limit}`, config);
        return response.data;
    },

    // --- LIFECYCLE ---
    create: async (data) => {
        const response = await axios.post('/api/orders', data);
        return response.data;
    },
    cancel: async (orderId, data = {}) => {
        const response = await axios.delete(`/api/orders/${orderId}`, { data });
        return response.data;
    },

    // --- WORKFLOW ACTIONS ---
    checkout: async (orderId, payload) => {
        const response = await axios.post(`/api/orders/${orderId}/checkout`, payload);
        return response.data;
    },
    complete: async (orderId, payload) => {
        const response = await axios.post(`/api/orders/${orderId}/complete`, payload);
        return response.data;
    },
    reopen: async (orderId) => {
        const response = await axios.post(`/api/orders/${orderId}/reopen`);
        return response.data;
    },
    split: async (orderId, items) => {
        const response = await axios.post(`/api/orders/${orderId}/split`, { items });
        return response.data;
    },

    mergeBack: async (orderId) => {
        const response = await axios.post(`/api/orders/${orderId}/merge-back`);
        return response.data;
    },

    // --- FIELD UPDATES ---
    updateTable: async (orderId, tableId) => {
        const response = await axios.put(`/api/orders/${orderId}/table`, { table_id: tableId });
        return response.data;
    },
    updateNote: async (orderId, note) => {
        const response = await axios.patch(`/api/orders/${orderId}/note`, { order_note: note });
        return response.data;
    },
    updateGuestCount: async (orderId, count) => {
        const response = await axios.patch(`/api/orders/${orderId}/guest-count`, { guest_count: count });
        return response.data;
    },
    updatePayment: async (orderId, data) => {
        const response = await axios.patch(`/api/orders/${orderId}/payment`, data);
        return response.data;
    },
    updateOrderDiscount: async (orderId, payload) => {
        const response = await axios.patch(`/api/orders/${orderId}/discount`, payload);
        return response.data;
    },
    updateServiceFee: async (orderId, serviceFeeEnabled) => {
        const response = await axios.patch(`/api/orders/${orderId}/service-fee`, {
            service_fee_enabled: Boolean(serviceFeeEnabled)
        });
        return response.data;
    },
    updateItemDiscount: async (itemId, payload) => {
        const response = await axios.patch(`/api/order-items/${itemId}/discount`, payload);
        return response.data;
    },

    // --- SUB-RESOURCES ---
    updateItemStatus: async (itemId, status, quantity = null) => {
        const response = await axios.put(`/api/order-items/${itemId}/status`, { status, quantity });
        return response.data;
    },

    // --- SYSTEM ---
    print: async (orderId, title) => {
        const response = await axios.post(`/api/orders/${orderId}/print-drinks`, { title });
        return response.data;
    },
    markPrinted: async (orderId, siblingOrderIds = []) => {
        const response = await axios.post(`/api/orders/${orderId}/mark-printed`, { sibling_order_ids: siblingOrderIds });
        return response.data;
    }
};

export default orderApi;
