# Luồng Payment Logic (`usePaymentLogic`)

## 1. Kiến trúc tổng thể
```text
Cashier.jsx
  └─ CheckoutManager.jsx (quản lý checkoutReducer cho từng bàn / history order + Receipt portal)
       └─ PaymentModal.jsx (UI modal thanh toán)
            └─ usePaymentLogic.js (Facade ~150 dòng)
                 ├─ payment/usePaymentCalculation.js    → Tính gross, item discount, global discount, 3% service fee, finalTotal
                 ├─ payment/usePaymentProductSearch.js  → Lấy danh mục món từ Redux (fallback productService) + lọc tìm kiếm
                 ├─ payment/useOrderItemMutations.js    → Sửa số lượng, ghi chú, giảm giá món (debounce 500ms), thêm món
                 ├─ payment/useOrderSplit.js            → Chọn món tách bill & phân bổ số lượng về DB order_item_id
                 └─ payment/usePaymentSubmission.js     → Checkout/Complete, Update History, Hủy bàn, In hóa đơn
```

## 2. Luồng dữ liệu chính

### A. Tính tiền (`usePaymentCalculation`)
1. **Đơn đang mở (`!isHistoryEdit`)**:
   - Gọi `calculateTotals(draftItems, { type: discountType, value: discountValue }, serviceFeeEnabled)` trong `priceCalculations.js`.
   - Công thức: `grossTotal` → trừ `itemDiscountsTotal` → `subtotalAfterItems` → trừ `globalDiscountAmount` → `totalAfterDiscount` → cộng `serviceFeeAmount` (`Math.round(totalAfterDiscount * 0.03)` nếu `serviceFeeEnabled`) → `finalTotal`.
2. **Chế độ sửa lịch sử (`isHistoryEdit`)**:
   - **Không** tính lại từ `draftItems` (tránh sai lệch với đơn ghép bàn), luôn dùng `subtotal`, `discount_amount`, `service_fee_amount`, `total_price` đã lưu từ backend.
   - Nếu thu ngân đổi checkbox `serviceFeeEnabled` trong History Edit, tính lại `serviceFeeAmount` trên `subtotal - discount_amount`.

### B. Sửa món & Giảm giá món (`useOrderItemMutations`)
- Dùng `normalizeItemContext` và `isMatchingDraftItem` để khớp item theo `(product_id || id, tableId, note, price)`.
- Cập nhật `draftItems` ngay lập tức trên UI (`onUpdateDraftItems`).
- Riêng giảm giá món (`handleUpdateItemDiscount`): nếu không phải History Edit và item đã tồn tại trong DB, debounce **500ms** gọi `PATCH /api/order-items/{id}/discount` (có `clearTimeout` khi unmount).

### C. Tách hóa đơn (`useOrderSplit`)
- Khi bấm **Xác nhận tách**, ánh xạ từng món được chọn trên UI về các `order_item_id` gốc trong `draftItems` (phân bổ số lượng tuần tự nếu nhiều dòng gộp lại), sau đó gọi `POST /api/orders/{id}/split` và chuyển sang đơn tách mới (`onPaymentSuccess(new_order)`).

### D. Thanh toán, Hủy bàn & In hóa đơn (`usePaymentSubmission`)
1. **Thanh toán mới (`!isHistoryEdit`)**:
   - Nếu không phải đơn đoàn read-only (`!currentOrder.isGroup`): gọi `POST /api/orders/{id}/checkout` để lưu `draftItems` xuống DB.
   - Sau đó gọi `POST /api/orders/{id}/complete` kèm `payment_method`, `payments`, `discount_type`, `discount_value`, `cashier_note`, `requires_vat`, `service_fee_enabled`, `sibling_order_ids`.
2. **Cập nhật lịch sử (`isHistoryEdit`)**:
   - Gọi `PATCH /api/orders/{id}/payment` để cập nhật phương thức thanh toán, giảm giá, ghi chú, phí phục vụ.
3. **In hóa đơn (`handlePrintInvoice`)**:
   - Đánh dấu `markOrderAsPrinted` trong Redux, tạo snapshot bất biến gửi `onPreparePrint` cho `CheckoutManager` render `<Receipt />` portal, đồng thời gọi `POST /api/orders/{id}/mark-printed`.
